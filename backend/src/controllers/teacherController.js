
const db = require("../config/db");

const getDashboard = async (req, res) => {
    try {
        const teacherId = req.user.id;

        // Total courses assigned to teacher
        const [courseRows] = await db.execute(
            `SELECT COUNT(*) AS totalCourses
             FROM courses
             WHERE teacher_id = ? AND is_active = TRUE`,
            [teacherId]
        );

        // Total distinct enrolled students
        const [studentRows] = await db.execute(
            `SELECT COUNT(DISTINCT e.student_id) AS totalStudents
             FROM enrollments e
             JOIN courses c ON e.course_id = c.course_id
             WHERE c.teacher_id = ? AND c.is_active = TRUE`,
            [teacherId]
        );

        // Today's scheduled classes
        const [sessionRows] = await db.execute(
            `SELECT COUNT(*) AS todayClasses
             FROM class_sessions cs
             JOIN class_schedules s
                ON cs.schedule_id = s.schedule_id
             JOIN courses c
                ON s.course_id = c.course_id
             WHERE c.teacher_id = ?
               AND cs.session_date = CURDATE()
               AND cs.status = 'SCHEDULED'`,
            [teacherId]
        );

        // Attendance overview
        const [attendanceRows] = await db.execute(
            `SELECT
                COUNT(
                    CASE
                        WHEN COALESCE(a.status, 'ABSENT') != 'EXCUSED'
                        THEN 1
                    END
                ) AS totalRecords,

                SUM(
                    CASE
                        WHEN a.status IN ('PRESENT', 'LATE')
                        THEN 1
                        ELSE 0
                    END
                ) AS attendedRecords

             FROM class_sessions cs

             JOIN class_schedules s
                ON cs.schedule_id = s.schedule_id

             JOIN courses c
                ON s.course_id = c.course_id

             JOIN enrollments e
                ON e.course_id = c.course_id

             LEFT JOIN attendance a
                ON a.session_id = cs.session_id
               AND a.student_id = e.student_id

             WHERE c.teacher_id = ?
               AND cs.session_date <= CURDATE()
               AND (
                    cs.session_date < CURDATE()
                    OR cs.attendance_close < NOW()
               )`,
            [teacherId]
        );

        const total = Number(attendanceRows[0].totalRecords || 0);
        const attended = Number(attendanceRows[0].attendedRecords || 0);

        const attendancePercentage = total > 0
            ? Number(((attended / total) * 100).toFixed(1))
            : 0;

        res.json({
            success: true,
            dashboard: {
                totalCourses: courseRows[0].totalCourses,
                totalStudents: studentRows[0].totalStudents,
                todayClasses: sessionRows[0].todayClasses,
                attendancePercentage
            }
        });

    } catch (error) {
        console.error("Dashboard error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to load dashboard"
        });
    }
};


const getSessionAttendance = async (req, res) => {
  try {
    const teacherId = req.user.id;
    const sessionId = req.params.sessionId;

    // Verify that this session belongs to this teacher.
    const [sessions] = await db.query(
      `SELECT
          cs.session_id,
          cs.session_date,
          cs.start_datetime,
          cs.end_datetime,
          cs.attendance_open,
          cs.attendance_close,
          cs.status AS session_status,
          c.course_id,
          c.course_code,
          c.course_name,
          cl.classroom_name
       FROM class_sessions cs
       JOIN class_schedules sch
          ON cs.schedule_id = sch.schedule_id
       JOIN courses c
          ON sch.course_id = c.course_id
       JOIN classrooms cl
          ON sch.classroom_id = cl.classroom_id
       WHERE cs.session_id = ?
         AND c.teacher_id = ?
       LIMIT 1`,
      [sessionId, teacherId]
    );

    if (sessions.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Class session not found."
      });
    }

    const session = sessions[0];

    // Automatically create ABSENT records after the
    // attendance window closes.
    await db.query(
      `INSERT INTO attendance
       (student_id, session_id, status, marked_at, marked_by)
       SELECT
          e.student_id,
          ?,
          'ABSENT',
          NOW(),
          'SYSTEM'
       FROM enrollments e
       JOIN students s
          ON e.student_id = s.student_id
       LEFT JOIN attendance a
          ON a.student_id = e.student_id
         AND a.session_id = ?
       WHERE e.course_id = ?
         AND s.is_active = 1
         AND a.attendance_id IS NULL
         AND NOW() > ?`,
      [
        sessionId,
        sessionId,
        session.course_id,
        session.attendance_close
      ]
    );

    // Retrieve all enrolled students and their attendance.
    const [students] = await db.query(
      `SELECT
          s.student_id,
          s.name,
          s.enrollment_no,
          a.attendance_id,
          a.status,
          a.status AS attendance_status,
          a.marked_at,
          CASE
            WHEN a.attendance_id IS NOT NULL
              THEN a.status
            WHEN NOW() > ?
              THEN 'ABSENT'
            ELSE 'NOT_MARKED'
          END AS display_status
       FROM enrollments e
       JOIN students s
          ON e.student_id = s.student_id
       LEFT JOIN attendance a
          ON a.student_id = s.student_id
         AND a.session_id = ?
       WHERE e.course_id = ?
         AND s.is_active = 1
       ORDER BY s.name`,
      [
        session.attendance_close,
        sessionId,
        session.course_id
      ]
    );

    // Calculate attendance summary.
    const totalStudents = students.length;

    const present = students.filter(
      student => student.attendance_status === "PRESENT"
    ).length;

    const late = students.filter(
      student => student.attendance_status === "LATE"
    ).length;

    const absent = students.filter(
      student => student.display_status === "ABSENT"
    ).length;

    const excused = students.filter(
      student => student.attendance_status === "EXCUSED"
    ).length;

    const notMarked = totalStudents - present - late - absent - excused;

    return res.json({
      success: true,
      session,
      summary: {
        total_students: totalStudents,
        present,
        late,
        absent,
        not_marked: notMarked,
        attendance_percentage: totalStudents > 0
          ? Number(
              (((present + late) / totalStudents) * 100).toFixed(2)
            )
          : 0
      },
      students
    });

  } catch (error) {
    console.error("Session attendance error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve session attendance."
    });
  }
};

const getLowAttendanceStudents = async (req, res) => {
  try {
    const teacherId = req.user.id;

    const [students] = await db.query(
      `SELECT
          c.course_id,
          c.course_code,
          c.course_name,
          s.student_id,
          s.name,
          s.enrollment_no,

          COUNT(
            CASE
              WHEN a.status IS NULL OR a.status != 'EXCUSED'
              THEN cs.session_id
            END
          ) AS total_classes,

          COUNT(
            CASE
              WHEN a.status IN ('PRESENT', 'LATE')
              THEN cs.session_id
            END
          ) AS attended_classes,

          ROUND(
            100.0 * COUNT(
              CASE
                WHEN a.status IN ('PRESENT', 'LATE')
                THEN cs.session_id
              END
            ) /
            NULLIF(
              COUNT(
                CASE
                  WHEN a.status IS NULL OR a.status != 'EXCUSED'
                  THEN cs.session_id
                END
              ),
              0
            ),
            2
          ) AS attendance_percentage

       FROM enrollments e

       JOIN students s
         ON e.student_id = s.student_id

       JOIN courses c
         ON e.course_id = c.course_id

       JOIN class_schedules sch
         ON sch.course_id = c.course_id

       JOIN class_sessions cs
         ON cs.schedule_id = sch.schedule_id
        AND cs.attendance_close < NOW()

       LEFT JOIN attendance a
         ON a.student_id = s.student_id
        AND a.session_id = cs.session_id

       WHERE c.teacher_id = ?
         AND c.is_active = 1
         AND s.is_active = 1

       GROUP BY
         c.course_id,
         c.course_code,
         c.course_name,
         s.student_id,
         s.name,
         s.enrollment_no

       HAVING total_classes > 0
          AND attendance_percentage < 85

       ORDER BY attendance_percentage ASC, s.name ASC`,
      [teacherId]
    );

    res.status(200).json({
      success: true,
      threshold: 85,
      total_low_attendance_students: students.length,
      students
    });

  } catch (error) {
    console.error("Low attendance error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve low-attendance students."
    });
  }
};


const getMissedClassAnalysis = async (req, res) => {
  try {
    const teacherId = req.user.id;

    // Get weekday-wise absence statistics
    const [weekdayStats] = await db.query(
      `SELECT
          DAYNAME(cs.session_date) AS weekday,
          COUNT(*) AS total_absences
       FROM attendance a
       JOIN class_sessions cs
          ON a.session_id = cs.session_id
       JOIN class_schedules sch
          ON cs.schedule_id = sch.schedule_id
       JOIN courses c
          ON sch.course_id = c.course_id
       WHERE c.teacher_id = ?
         AND cs.attendance_close < NOW()
         AND a.status = 'ABSENT'
       GROUP BY DAYOFWEEK(cs.session_date), DAYNAME(cs.session_date)
       ORDER BY DAYOFWEEK(cs.session_date)`,
      [teacherId]
    );

    // Get students with the most absences
    const [studentStats] = await db.query(
      `SELECT
          s.student_id,
          s.name,
          s.enrollment_no,
          c.course_code,
          COUNT(*) AS total_absences
       FROM attendance a
       JOIN students s
          ON a.student_id = s.student_id
       JOIN class_sessions cs
          ON a.session_id = cs.session_id
       JOIN class_schedules sch
          ON cs.schedule_id = sch.schedule_id
       JOIN courses c
          ON sch.course_id = c.course_id
       WHERE c.teacher_id = ?
         AND cs.attendance_close < NOW()
         AND a.status = 'ABSENT'
       GROUP BY
          s.student_id,
          s.name,
          s.enrollment_no,
          c.course_id,
          c.course_code
       ORDER BY total_absences DESC, s.name`,
      [teacherId]
    );

    // Get time-slot-wise absence statistics
    const [timeStats] = await db.query(
      `SELECT
          CASE
            WHEN HOUR(cs.start_datetime) < 12
              THEN 'Morning'
            WHEN HOUR(cs.start_datetime) < 17
              THEN 'Afternoon'
            ELSE 'Evening'
          END AS time_slot,
          COUNT(*) AS total_absences
       FROM attendance a
       JOIN class_sessions cs
          ON a.session_id = cs.session_id
       JOIN class_schedules sch
          ON cs.schedule_id = sch.schedule_id
       JOIN courses c
          ON sch.course_id = c.course_id
       WHERE c.teacher_id = ?
         AND cs.attendance_close < NOW()
         AND a.status = 'ABSENT'
       GROUP BY time_slot
       ORDER BY total_absences DESC`,
      [teacherId]
    );

    res.status(200).json({
      success: true,
      analysis: {
        weekday_stats: weekdayStats,
        student_stats: studentStats,
        time_slot_stats: timeStats
      }
    });

  } catch (error) {
    console.error("Missed class analysis error:", error);

    res.status(500).json({
      success: false,
      message: "Unable to retrieve missed-class analysis."
    });
  }
};

module.exports = { 
    getDashboard,
    getSessionAttendance,
    getLowAttendanceStudents,
    getMissedClassAnalysis
 };