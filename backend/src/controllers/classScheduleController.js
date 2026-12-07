
const db = require("../config/db");

exports.createSchedule = async (req, res) => {
  const {
    course_id,
    classroom_id,
    session_date,
    start_time,
    end_time,
    attendance_open,
    attendance_close,
    repeat_weekly,
    effective_until
  } = req.body;

  const teacherId = req.user.id;

  // Basic input validation
  if (
    !course_id ||
    !classroom_id ||
    !session_date ||
    !start_time ||
    !end_time ||
    !attendance_open ||
    !attendance_close
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide all scheduling details."
    });
  }

  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(session_date);
  const validTime = value =>
    /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);

  
if (
  !validDate ||
  !validTime(start_time) ||
  !validTime(end_time) ||
  !validTime(attendance_open) ||
  !validTime(attendance_close)
) {
  return res.status(400).json({
    success: false,
    message: "Invalid date or time format."
  });
}

const isWeekly =
  repeat_weekly === true ||
  repeat_weekly === 1 ||
  repeat_weekly === "1";

if (isWeekly) {
  if (
    !effective_until ||
    !/^\d{4}-\d{2}-\d{2}$/.test(effective_until)
  ) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid recurrence end date."
    });
  }

  const isRealDate = value => {
    const date = new Date(`${value}T00:00:00Z`);

    return !Number.isNaN(date.getTime()) &&
      date.toISOString().slice(0, 10) === value;
  };

  if (
    !isRealDate(session_date) ||
    !isRealDate(effective_until) ||
    effective_until < session_date
  ) {
    return res.status(400).json({
      success: false,
      message: "The recurrence end date must be on or after the first class date."
    });
  }
}

  const normalizeTime = value =>
    value.length === 5 ? `${value}:00` : value;

  const start = normalizeTime(start_time);
  const end = normalizeTime(end_time);
  const open = normalizeTime(attendance_open);
  const close = normalizeTime(attendance_close);

  if (
    start >= end ||
    open >= close ||
    open < start ||
    close > end
  ) {
    return res.status(400).json({
      success: false,
      message: "Attendance window must be within the class time."
    });
  }

  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    // Verify that the course belongs to this teacher.
    const [courses] = await connection.query(
      `SELECT course_id
       FROM courses
       WHERE course_id = ?
         AND teacher_id = ?
         AND is_active = 1`,
      [course_id, teacherId]
    );

    if (courses.length === 0) {
      await connection.rollback();

      return res.status(403).json({
        success: false,
        message: "Course not found or not assigned to you."
      });
    }

    // Verify the classroom.
    const [classrooms] = await connection.query(
      `SELECT classroom_id
       FROM classrooms
       WHERE classroom_id = ?
         AND is_active = 1`,
      [classroom_id]
    );

    if (classrooms.length === 0) {
      await connection.rollback();

      return res.status(404).json({
        success: false,
        message: "Classroom not found or inactive."
      });
    }

    // MySQL DAYOFWEEK: Sunday = 1, Monday = 2, ... Saturday = 7.
    const [dateInfo] = await connection.query(
      `SELECT DAYOFWEEK(?) AS weekday`,
      [session_date]
    );

    const weekday = dateInfo[0].weekday;

    // Create schedule.
    const [scheduleResult] = await connection.query(
      `INSERT INTO class_schedules
       (
         course_id,
         classroom_id,
         weekday,
         start_time,
         end_time,
         attendance_open,
         attendance_close,
         repeat_weekly,
         effective_from,
         effective_until,
         is_active
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [
        course_id,
        classroom_id,
        weekday,
        start,
        end,
        open,
        close,
        repeat_weekly ? 1 : 0,
        session_date,
        isWeekly ? effective_until : session_date
      ]
    );

    const scheduleId = scheduleResult.insertId;

    
// Generate class sessions.
const sessionIds = [];

const lastDate = isWeekly ? effective_until : session_date;

const currentDate = new Date(`${session_date}T00:00:00Z`);
const endDate = new Date(`${lastDate}T00:00:00Z`);

while (currentDate <= endDate) {
  const dateString = currentDate.toISOString().slice(0, 10);

  const [sessionResult] = await connection.query(
    `INSERT INTO class_sessions
     (
       schedule_id,
       session_date,
       start_datetime,
       end_datetime,
       attendance_open,
       attendance_close,
       status
     )
     VALUES (
       ?,
       ?,
       STR_TO_DATE(CONCAT(?, ' ', ?), '%Y-%m-%d %H:%i:%s'),
       STR_TO_DATE(CONCAT(?, ' ', ?), '%Y-%m-%d %H:%i:%s'),
       STR_TO_DATE(CONCAT(?, ' ', ?), '%Y-%m-%d %H:%i:%s'),
       STR_TO_DATE(CONCAT(?, ' ', ?), '%Y-%m-%d %H:%i:%s'),
       'SCHEDULED'
     )`,
    [
      scheduleId,
      dateString,
      dateString, start,
      dateString, end,
      dateString, open,
      dateString, close
    ]
  );

  sessionIds.push(sessionResult.insertId);

  // Move to the next week.
  if (!isWeekly) break;

  currentDate.setUTCDate(currentDate.getUTCDate() + 7);
}


    await connection.commit();

    return res.status(201).json({
      success: true,
      message: "Class schedule created successfully!",
      schedule_id: scheduleId,
      session_id: sessionIds[0],
  session_ids: sessionIds,
  sessions_created: sessionIds.length,
  session_date,
  effective_until: lastDate,
  repeat_weekly: isWeekly,
  weekday
});

  } catch (error) {
    await connection.rollback();

    console.error("Schedule creation error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to create class schedule."
    });

  } finally {
    connection.release();
  }
};

exports.getSchedulingOptions = async (req, res) => {
  try {
    const teacherId = req.user.id;

    const [courses] = await db.query(
      `SELECT course_id, course_code, course_name
       FROM courses
       WHERE teacher_id = ? AND is_active = 1
       ORDER BY course_name`,
      [teacherId]
    );

    const [classrooms] = await db.query(
      `SELECT classroom_id, classroom_name, nfc_identifier
       FROM classrooms
       WHERE is_active = 1
       ORDER BY classroom_name`
    );

    res.json({
      success: true,
      courses,
      classrooms
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to load scheduling options."
    });
  }
};

exports.getSchedules = async (req, res) => {
  try {
    const teacherId = req.user.id;

    const [schedules] = await db.query(
      `SELECT
          sch.schedule_id,
          sch.weekday,
          sch.start_time,
          sch.end_time,
          sch.attendance_open,
          sch.attendance_close,
          sch.repeat_weekly,
          sch.effective_from,
          sch.effective_until,
          sch.is_active,
          c.course_code,
          c.course_name,
          cl.classroom_name,
          cl.nfc_identifier,
          cs.session_id,
          cs.session_date,
          cs.status AS session_status
       FROM class_schedules sch
       JOIN courses c ON sch.course_id = c.course_id
       JOIN classrooms cl ON sch.classroom_id = cl.classroom_id
       LEFT JOIN class_sessions cs
          ON cs.schedule_id = sch.schedule_id
       WHERE c.teacher_id = ?
       ORDER BY cs.session_date DESC, sch.schedule_id DESC`,
      [teacherId]
    );

    res.json({
      success: true,
      schedules
    });

  } catch (error) {
    console.error(error);

    res.status(500).json({
      success: false,
      message: "Unable to load class schedules."
    });
  }
};
