
const db = require("../config/db");

exports.markAttendance = async (req, res) => {
  try {
    const studentId = req.user.id;
    const { classroom_id } = req.body;

    if (!classroom_id) {
      return res.status(400).json({
        success: false,
        message: "Classroom ID is required"
      });
    }

    // Find an active class session for this classroom
    // in which this student is enrolled.
    const [sessions] = await db.query(
      `SELECT
          cs.session_id,
          cs.start_datetime,
          cs.attendance_open,
          cs.attendance_close,
          cl.classroom_name,
          cl.nfc_identifier,
          c.course_name
       FROM class_sessions cs
       JOIN class_schedules sch
          ON cs.schedule_id = sch.schedule_id
       JOIN classrooms cl
          ON sch.classroom_id = cl.classroom_id
       JOIN courses c
          ON sch.course_id = c.course_id
       JOIN enrollments e
          ON e.course_id = c.course_id
       WHERE e.student_id = ?
         AND cl.nfc_identifier = ?
         AND cl.is_active = 1
         AND cs.status = 'SCHEDULED'
         AND NOW() BETWEEN cs.attendance_open
                       AND cs.attendance_close
       LIMIT 1`,
      [studentId, classroom_id]
    );

    if (sessions.length === 0) {
      return res.status(400).json({
        success: false,
        message:
          "No valid class session found for this classroom or attendance window is closed."
      });
    }

    const session = sessions[0];

    // Prevent duplicate attendance.
    const [existing] = await db.query(
      `SELECT attendance_id
       FROM attendance
       WHERE student_id = ?
         AND session_id = ?`,
      [studentId, session.session_id]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Attendance has already been marked."
      });
    }

    // Students arriving more than 10 minutes after
    // the scheduled start are marked LATE.
    const [result] = await db.query(
      `INSERT INTO attendance
       (student_id, session_id, status, marked_at, marked_by)
       VALUES (
         ?,
         ?,
         CASE
           WHEN NOW() <= DATE_ADD(?, INTERVAL 10 MINUTE)
           THEN 'PRESENT'
           ELSE 'LATE'
         END,
         NOW(),
         'NFC'
       )`,
      [
        studentId,
        session.session_id,
        session.start_datetime
      ]
    );

    const [attendance] = await db.query(
      `SELECT attendance_id, status, marked_at
       FROM attendance
       WHERE attendance_id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: "Attendance marked successfully!",
      attendance: {
        ...attendance[0],
        classroom: session.classroom_name,
        classroom_id: session.nfc_identifier,
        course: session.course_name
      }
    });

  } catch (error) {
    console.error("Attendance error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "Attendance has already been marked."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to mark attendance."
    });
  }
};

exports.updateAttendance = async (req, res) => {
  try {
    const teacherId = req.user.id;
    const { attendance_id } = req.params;
    const { status } = req.body;

    const allowedStatuses = ["PRESENT", "ABSENT", "LATE"];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attendance status."
      });
    }

    // Verify that this attendance record belongs
    // to a session conducted by this teacher.
    const [records] = await db.query(
      `SELECT a.attendance_id
       FROM attendance a
       JOIN class_sessions cs
         ON a.session_id = cs.session_id
       JOIN class_schedules sch
         ON cs.schedule_id = sch.schedule_id
       JOIN courses c
         ON sch.course_id = c.course_id
       WHERE a.attendance_id = ?
         AND c.teacher_id = ?`,
      [attendance_id, teacherId]
    );

    if (records.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Attendance record not found."
      });
    }

    await db.query(
      `UPDATE attendance
       SET status = ?,
           marked_by = 'TEACHER'
       WHERE attendance_id = ?`,
      [status, attendance_id]
    );

    return res.status(200).json({
      success: true,
      message: "Attendance updated successfully."
    });

  } catch (error) {
    console.error("Update attendance error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update attendance."
    });
  }
};


exports.createManualAttendance = async (req, res) => {
  try {
    const teacherId = req.user.id;
    const { session_id, student_id, status } = req.body;

    const allowedStatuses = ["PRESENT", "ABSENT", "LATE"];

    if (!session_id || !student_id || !status) {
      return res.status(400).json({
        success: false,
        message: "Session ID, student ID and status are required."
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid attendance status."
      });
    }

    // Verify that the session belongs to this teacher
    // and that the student is enrolled in its course.
    const [sessions] = await db.query(
      `SELECT cs.session_id
       FROM class_sessions cs
       JOIN class_schedules sch
         ON cs.schedule_id = sch.schedule_id
       JOIN courses c
         ON sch.course_id = c.course_id
       JOIN enrollments e
         ON e.course_id = c.course_id
       WHERE cs.session_id = ?
         AND c.teacher_id = ?
         AND e.student_id = ?
       LIMIT 1`,
      [session_id, teacherId, student_id]
    );

    if (sessions.length === 0) {
      return res.status(403).json({
        success: false,
        message: "You cannot mark attendance for this student or session."
      });
    }

    // Prevent duplicate attendance records.
    const [existing] = await db.query(
      `SELECT attendance_id
       FROM attendance
       WHERE student_id = ?
         AND session_id = ?`,
      [student_id, session_id]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Attendance record already exists. Please edit it instead."
      });
    }

    // Create a new attendance record manually.
    const [result] = await db.query(
      `INSERT INTO attendance
       (student_id, session_id, status, marked_at, marked_by)
       VALUES (?, ?, ?, NOW(), 'TEACHER')`,
      [student_id, session_id, status]
    );

    return res.status(201).json({
      success: true,
      message: "Manual attendance marked successfully!",
      attendance_id: result.insertId,
      status
    });

  } catch (error) {
    console.error("Create manual attendance error:", error);

    if (error.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "Attendance record already exists."
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to create manual attendance."
    });
  }
};
