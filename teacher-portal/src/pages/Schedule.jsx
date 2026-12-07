
import { useEffect, useState } from "react";
import api from "../services/api";

export default function Schedule() {
  const [courses, setCourses] = useState([]);
  const [classrooms, setClassrooms] = useState([]);
  const [schedules, setSchedules] = useState([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    course_id: "",
    classroom_id: "",
    session_date: "",
    start_time: "",
    end_time: "",
    attendance_open: "",
    attendance_close: "",
    repeat_weekly: false,
    effective_until:""
  });

  const loadData = async () => {
    try {
      setLoading(true);
      setError("");

      const [optionsResponse, schedulesResponse] =
        await Promise.all([
          api.get("/teachers/schedules/options"),
          api.get("/teachers/schedules")
        ]);

      setCourses(optionsResponse.data.courses || []);
      setClassrooms(optionsResponse.data.classrooms || []);
      setSchedules(schedulesResponse.data.schedules || []);

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load scheduling information."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const updateField = (e) => {
    const { name, value, type, checked } = e.target;

    setForm((previous) => ({
      ...previous,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");

    try {
      setSaving(true);

      const response = await api.post(
        "/teachers/schedules",
        {
          ...form,
          course_id: Number(form.course_id),
          classroom_id: Number(form.classroom_id)
        }
      );

      setMessage(response.data.message);

      setForm({
        course_id: "",
        classroom_id: "",
        session_date: "",
        start_time: "",
        end_time: "",
        attendance_open: "",
        attendance_close: "",
        repeat_weekly: false,
        effective_until:""
      });

      await loadData();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to create class schedule."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="schedule-page">Loading schedules...</div>;
  }

  return (
    <div className="schedule-page">

      <div className="schedule-heading">
        <div>
          <h1>Class Scheduling</h1>
          <p>Create and manage your classroom sessions.</p>
        </div>

        <button onClick={loadData} className="refresh-button">
          Refresh
        </button>
      </div>

      {message && (
        <div className="schedule-success">{message}</div>
      )}

      {error && (
        <div className="schedule-error">{error}</div>
      )}

      <div className="schedule-layout">

        <section className="schedule-card">
          <h2>Create New Class</h2>

          <form onSubmit={handleSubmit}>

            <label>Course</label>
            <select
              name="course_id"
              value={form.course_id}
              onChange={updateField}
              required
            >
              <option value="">Select course</option>

              {courses.map((course) => (
                <option
                  key={course.course_id}
                  value={course.course_id}
                >
                  {course.course_code} - {course.course_name}
                </option>
              ))}
            </select>

            <label>Classroom</label>
            <select
              name="classroom_id"
              value={form.classroom_id}
              onChange={updateField}
              required
            >
              <option value="">Select classroom</option>

              {classrooms.map((room) => (
                <option
                  key={room.classroom_id}
                  value={room.classroom_id}
                >
                  {room.classroom_name} ({room.nfc_identifier})
                </option>
              ))}
            </select>

            <label>Class Date</label>
            <input
              type="date"
              name="session_date"
              value={form.session_date}
              onChange={updateField}
              required
            />

            <div className="schedule-time-grid">
              <div>
                <label>Start Time</label>
                <input
                  type="time"
                  name="start_time"
                  value={form.start_time}
                  onChange={updateField}
                  required
                />
              </div>

              <div>
                <label>End Time</label>
                <input
                  type="time"
                  name="end_time"
                  value={form.end_time}
                  onChange={updateField}
                  required
                />
              </div>

              <div>
                <label>Attendance Opens</label>
                <input
                  type="time"
                  name="attendance_open"
                  value={form.attendance_open}
                  onChange={updateField}
                  required
                />
              </div>

              <div>
                <label>Attendance Closes</label>
                <input
                  type="time"
                  name="attendance_close"
                  value={form.attendance_close}
                  onChange={updateField}
                  required
                />
              </div>
            </div>

            <label className="repeat-option">
  <input
    type="checkbox"
    name="repeat_weekly"
    checked={form.repeat_weekly}
    onChange={updateField}
  />
  Repeat this class weekly
</label>

{form.repeat_weekly && (
  <div className="recurrence-field">
    <label>Repeat Until</label>

    <input
      type="date"
      name="effective_until"
      value={form.effective_until}
      min={form.session_date || undefined}
      onChange={updateField}
      required={form.repeat_weekly}
    />

    <small>
      Weekly sessions will be generated until this date.
    </small>
  </div>
)}

            <button
              type="submit"
              disabled={saving}
              className="create-button"
            >
              {saving ? "Creating..." : "Create Class Schedule"}
            </button>

          </form>
        </section>

        <section className="schedule-card">
          <h2>Scheduled Classes</h2>

          {schedules.length === 0 ? (
            <p>No schedules created yet.</p>
          ) : (
            <div className="schedule-list">

              {schedules.map((item) => (
                <div
                  className="schedule-item"
                  key={`${item.schedule_id}-${item.session_id}`}
                >
                  <h3>
                    {item.course_code} - {item.course_name}
                  </h3>

                  <p>Classroom: {item.classroom_name}</p>
                  <p>Date: {item.session_date
                    ? String(item.session_date).slice(0, 10)
                    : "Not generated"}</p>

                  <p>
                    Time: {String(item.start_time).slice(0, 5)}
                    {" - "}
                    {String(item.end_time).slice(0, 5)}
                  </p>

                  <p>
                    Attendance: {String(item.attendance_open).slice(0, 5)}
                    {" - "}
                    {String(item.attendance_close).slice(0, 5)}
                  </p>

                  <span className="schedule-status">
                    {item.session_status || "Scheduled"}
                  </span>
                </div>
              ))}

            </div>
          )}
        </section>

      </div>
    </div>
  );
}
