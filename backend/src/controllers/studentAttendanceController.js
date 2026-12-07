
const db = require("../config/db");

exports.getStudentAttendanceSummary = async (req, res) => {
  try {
    const studentId = req.user.id;

    // Get attendance statistics for every enrolled course.
    const [courses] = await db.query(
      `SELECT
          c.course_id,
          c.course_code,
          c.course_name,

          (
            SELECT COUNT(*)
            FROM class_schedules sch
            JOIN class_sessions cs
              ON cs.schedule_id = sch.schedule_id
            WHERE sch.course_id = c.course_id
              AND cs.attendance_close <= NOW()
              AND cs.status <> 'CANCELLED'
          ) AS total_classes,

          (
            SELECT COUNT(*)
            FROM attendance a
            JOIN class_sessions cs
              ON cs.session_id = a.session_id
            JOIN class_schedules sch
              ON sch.schedule_id = cs.schedule_id
            WHERE a.student_id = ?
              AND sch.course_id = c.course_id
              AND cs.attendance_close <= NOW()
              AND cs.status <> 'CANCELLED'
              AND a.status IN ('PRESENT', 'LATE')
          ) AS attended_classes

       FROM enrollments e
       JOIN courses c
         ON c.course_id = e.course_id
       WHERE e.student_id = ?
         AND c.is_active = 1
       ORDER BY c.course_name`,
      [studentId, studentId]
    );

    const target = 85;

    const courseStats = courses.map(course => {
      const total = Number(course.total_classes);
      const attended = Number(course.attended_classes);
      const absent = Math.max(0, total - attended);

      const percentage = total > 0
        ? Number((attended / total * 100).toFixed(2))
        : 0;

      // Calculate the number of consecutive future classes
      // the student must attend to reach 85%.
      const requiredClasses = percentage >= target
        ? 0
        : Math.ceil(
            Math.max(0, (target * total - 100 * attended) /
              (100 - target))
          );

      return {
        course_id: course.course_id,
        course_code: course.course_code,
        course_name: course.course_name,
        total_classes: total,
        attended_classes: attended,
        absent_classes: absent,
        attendance_percentage: percentage,
        target_percentage: target,
        classes_to_attend: requiredClasses,
        meets_target: percentage >= target
      };
    });

    // Find the time periods in which the student misses classes.
    const [missedTimings] = await db.query(
      `SELECT
          c.course_id,
          c.course_name,
          HOUR(cs.start_datetime) AS class_hour,
          COUNT(*) AS missed_classes
       FROM enrollments e
       JOIN courses c
         ON c.course_id = e.course_id
       JOIN class_schedules sch
         ON sch.course_id = c.course_id
       JOIN class_sessions cs
         ON cs.schedule_id = sch.schedule_id
       LEFT JOIN attendance a
         ON a.session_id = cs.session_id
        AND a.student_id = e.student_id
       WHERE e.student_id = ?
         AND cs.attendance_close <= NOW()
         AND cs.status <> 'CANCELLED'
         AND (a.attendance_id IS NULL OR a.status NOT IN ('PRESENT', 'LATE'))
       GROUP BY
          c.course_id,
          c.course_name,
          HOUR(cs.start_datetime)
       ORDER BY missed_classes DESC`,
      [studentId]
    );

    const totalClasses = courseStats.reduce(
      (sum, course) => sum + course.total_classes,
      0
    );

    const totalAttended = courseStats.reduce(
      (sum, course) => sum + course.attended_classes,
      0
    );

    const overallPercentage = totalClasses > 0
      ? Number((totalAttended / totalClasses * 100).toFixed(2))
      : 0;

    return res.json({
      success: true,
      overall: {
        total_classes: totalClasses,
        attended_classes: totalAttended,
        absent_classes: totalClasses - totalAttended,
        attendance_percentage: overallPercentage,
        target_percentage: target
      },
      courses: courseStats,
      missed_timings: missedTimings
    });

  } catch (error) {
    console.error("Student attendance analytics error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve attendance analytics."
    });
  }
};
