
import { useCallback, useEffect, useState } from "react";
import api from "../services/api";

export default function Monitoring() {
  const [schedules, setSchedules] = useState([]);
  const [selectedSession, setSelectedSession] = useState("");
  const [attendance, setAttendance] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const [editMessage, setEditMessage] = useState("");

  const loadSchedules = async () => {
    try {
      const response = await api.get("/teachers/schedules");
      const available = (response.data.schedules || [])
        .filter(item => item.session_id);

      setSchedules(available);

      if (!selectedSession && available.length > 0) {
        setSelectedSession(String(available[0].session_id));
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load scheduled classes."
      );
    }
  };

  const loadAttendance = useCallback(async () => {
    if (!selectedSession) return;

    try {
      setLoading(true);
      setError("");

      const response = await api.get(
        `/teachers/sessions/${selectedSession}/attendance`
      );

      setAttendance(response.data);
      setLastUpdated(new Date());
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load attendance."
      );
    } finally {
      setLoading(false);
    }
  }, [selectedSession]);

  useEffect(() => {
    loadSchedules();
  }, []);

  useEffect(() => {
    if (!selectedSession) return;

    loadAttendance();

    const interval = setInterval(() => {
      loadAttendance();
    }, 10000);

    return () => clearInterval(interval);
  }, [selectedSession, loadAttendance]);


  const updateAttendance = async (student, newStatus) => {
    if (!newStatus) return;

    try {
      setSavingId(student.student_id);
      setEditMessage("");
      setError("");

      if (student.attendance_id) {
        // Update an existing attendance record.
        await api.put(
          `/attendance/${student.attendance_id}`,
          { status: newStatus }
        );

        setEditMessage(
          `Attendance updated for ${student.name}.`
        );
      } else {
        // Create a new manual attendance record.
        await api.post("/attendance/manual", {
          session_id: selectedSession,
          student_id: student.student_id,
          status: newStatus
        });

        setEditMessage(
          `Manual attendance marked for ${student.name}.`
        );
      }

      await loadAttendance();

    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to save attendance."
      );
    } finally {
      setSavingId(null);
    }
  };

const exportCSV = () => {
  if (!attendance || !attendance.students) return;

  const headers = [
    "Student Name",
    "Enrollment Number",
    "Attendance Status",
    "Marked At"
  ];

  const rows = attendance.students.map(student => [
    student.name,
    student.enrollment_no,
    student.display_status.replace("_", " "),
    student.marked_at
      ? new Date(student.marked_at).toLocaleString()
      : "Not Marked"
  ]);

  const escapeCSV = value =>
    `"${String(value ?? "").replace(/"/g, '""')}"`;

  const csvContent = [
    headers.map(escapeCSV).join(","),
    ...rows.map(row => row.map(escapeCSV).join(","))
  ].join("\n");

  const blob = new Blob(
    ["\uFEFF" + csvContent],
    { type: "text/csv;charset=utf-8;" }
  );

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = `attendance_session_${selectedSession}.csv`;

  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  URL.revokeObjectURL(url);
};

  const summary = attendance?.summary;

  return (
    <div className="monitor-page">

      <div className="monitor-heading">
        <div>
          <h1>Live Attendance Monitoring</h1>
          <p>Monitor student attendance for your classes.</p>
        </div>

        <button
          className="monitor-refresh"
          onClick={loadAttendance}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      <section className="monitor-card">
        <label>Select Class Session</label>

        <select
          value={selectedSession}
          onChange={e => {
            setSelectedSession(e.target.value);
            setAttendance(null);
            setEditMessage("");
          }}
        >
          <option value="">Choose a class session</option>

          {schedules.map(item => (
            <option
              key={`${item.schedule_id}-${item.session_id}`}
              value={item.session_id}
            >
              {item.course_code} - {item.classroom_name} - {
                String(item.session_date).slice(0, 10)
              }
            </option>
          ))}
        </select>
      </section>

      {error && (
        <div className="schedule-error">{error}</div>
      )}

      {editMessage && (
        <div className="schedule-success">{editMessage}</div>
      )}

      {attendance && (
        <>
          <section className="monitor-session">
            <h2>{attendance.session.course_name}</h2>

            <p>
              Classroom: {attendance.session.classroom_name}
            </p>

            <p>
              Session ID: {attendance.session.session_id}
            </p>
          </section>

          <div className="monitor-stats">

            <div className="monitor-stat">
              <span>Total Students</span>
              <strong>{summary.total_students}</strong>
            </div>

            <div className="monitor-stat">
              <span>Present</span>
              <strong>{summary.present}</strong>
            </div>

            <div className="monitor-stat">
              <span>Late</span>
              <strong>{summary.late}</strong>
            </div>

            <div className="monitor-stat">
              <span>Absent</span>
              <strong>{summary.absent}</strong>
            </div>

            <div className="monitor-stat">
              <span>Not Marked</span>
              <strong>{summary.not_marked}</strong>
            </div>

            <div className="monitor-stat">
              <span>Attendance</span>
              <strong>{summary.attendance_percentage}%</strong>
            </div>

          </div>

          <section className="monitor-card">
            <div className="monitor-table-heading">
  <h2>Student Attendance</h2>

  <div>
    <span>
      {lastUpdated
        ? `Updated ${lastUpdated.toLocaleTimeString()}`
        : ""}
    </span>

    <button
      className="monitor-refresh"
      onClick={exportCSV}
      disabled={!attendance || attendance.students.length === 0}
    >
      Download CSV
    </button>
  </div>
</div>

            <div className="monitor-table-wrapper">
              <table className="monitor-table">
                <thead>
                  <tr>
                    <th>Student</th>
                    <th>Enrollment No.</th>
                    <th>Attendance</th>
                    <th>Marked At</th>
                    <th>Edit Attendance</th>
                  </tr>
                </thead>

                <tbody>
                  {attendance.students.map(student => (
                    <tr key={student.student_id}>
                      <td>{student.name}</td>
                      <td>{student.enrollment_no}</td>

                      <td>
                        <span className={
                          `attendance-badge ${student.display_status.toLowerCase()}`
                        }>
                          {student.display_status.replace("_", " ")}
                        </span>
                      </td>

                      <td>
                        {student.marked_at
                          ? new Date(student.marked_at).toLocaleTimeString()
                          : "-"}
                      </td>

                      
<td>
  <select
    value={student.attendance_id
      ? (student.status || student.display_status)
      : ""}
    disabled={savingId === student.student_id}
    onChange={e =>
      updateAttendance(student, e.target.value)
    }
  >
    {!student.attendance_id && (
      <option value="" disabled>
        Select status
      </option>
    )}

    <option value="PRESENT">Present</option>
    <option value="ABSENT">Absent</option>
    <option value="LATE">Late</option>
  </select>

  {!student.attendance_id && (
    <small> No record – select to mark</small>
  )}

  {savingId === student.student_id && (
    <small> Saving...</small>
  )}
</td>

                    </tr>
                  ))}

                  {attendance.students.length === 0 && (
                    <tr>
                      <td colSpan="5">
                        No enrolled students found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {!attendance && !loading && !error && !selectedSession && (
        <div className="monitor-card">
          No class sessions available. Create a class schedule first.
        </div>
      )}

    </div>
  );
}
