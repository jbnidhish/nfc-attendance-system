

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  Users,
  Target,
  TrendingDown
} from "lucide-react";
import api from "../services/api";
import "./LowAttendance.css";

function LowAttendance() {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadStudents();
  }, []);

  const loadStudents = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await api.get("/teachers/low-attendance");
      setStudents(response.data.students || []);
    } catch (err) {
      setError(
        err.response?.data?.message ||
        "Unable to load low-attendance students."
      );
    } finally {
      setLoading(false);
    }
  };

  const getPercentage = (student) =>
    Number(
      student.attendance_percentage ??
      student.attendancePercentage ??
      0
    );

  return (
    <div className="low-attendance-page">

      <div className="low-attendance-header">
        <div>
          <div className="low-attendance-eyebrow">
            STUDENT PERFORMANCE
          </div>
          <h1>Low Attendance</h1>
          <p>
            Monitor students who are falling below the required
            attendance percentage.
          </p>
        </div>

        <div className="attendance-warning-icon">
          <AlertTriangle size={27} />
        </div>
      </div>

      {error && <div className="attendance-error">{error}</div>}

      {loading ? (
        <div className="attendance-loading">
          Loading attendance records...
        </div>
      ) : (
        <>
          <div className="attendance-summary-grid">

            <div className="attendance-summary-card">
              <div className="summary-icon red">
                <Users size={22} />
              </div>
              <div>
                <span>Students at Risk</span>
                <h2>{students.length}</h2>
                <small>Below 85% attendance</small>
              </div>
            </div>

            <div className="attendance-summary-card">
              <div className="summary-icon blue">
                <Target size={22} />
              </div>
              <div>
                <span>Required Attendance</span>
                <h2>85%</h2>
                <small>Minimum attendance target</small>
              </div>
            </div>

            <div className="attendance-summary-card">
              <div className="summary-icon orange">
                <TrendingDown size={22} />
              </div>
              <div>
                <span>Average Attendance</span>
                <h2>
                  {students.length
                    ? (
                        students.reduce(
                          (sum, student) =>
                            sum + getPercentage(student),
                          0
                        ) / students.length
                      ).toFixed(1) + "%"
                    : "—"}
                </h2>
                <small>Among listed students</small>
              </div>
            </div>

          </div>

          <div className="attendance-table-card">

            <div className="attendance-table-header">
              <div>
                <h2>Students Requiring Attention</h2>
                <p>
                  Students with attendance below the 85% threshold
                </p>
              </div>

              <span className="student-count">
                {students.length} Students
              </span>
            </div>

            {students.length === 0 ? (
              <div className="attendance-empty">
                <Users size={38} />
                <h3>All students are on track!</h3>
                <p>
                  No students currently have attendance below 85%.
                </p>
              </div>
            ) : (
              <div className="attendance-table-wrapper">
                <table className="low-attendance-table">
                  <thead>
                    <tr>
                      <th>STUDENT</th>
                      <th>ENROLLMENT NO.</th>
                      <th>COURSE</th>
                      <th>ATTENDED</th>
                      <th>TOTAL CLASSES</th>
                      <th>ATTENDANCE</th>
                    </tr>
                  </thead>

                  <tbody>
                    {students.map((student, index) => {
                      const percentage = getPercentage(student);
                      const attended =
                        student.classes_attended ??
                        student.attended_classes ??
                        student.classesAttended ??
                        "—";

                      return (
                        <tr key={`${student.student_id || student.enrollment_no || index}-${index}`}>
                          <td>
                            <div className="student-name-cell">
                              <div className="student-avatar">
                                {(student.student_name || student.name || student.full_name || "S")
                                  .charAt(0)
                                  .toUpperCase()}
                              </div>
                              <strong>
                                {student.student_name ||
                                  student.name ||
                                  student.full_name ||
                                  "Student"}
                              </strong>
                            </div>
                          </td>

                          <td>
                            {student.enrollment_no || "—"}
                          </td>

                          <td>
                            {student.course_name || "—"}
                          </td>

                          <td>{attended}</td>

                          <td>
                            {student.total_classes ?? "—"}
                          </td>

                          <td>
                            <div className="attendance-percentage-cell">
                              <strong>{percentage.toFixed(1)}%</strong>
                              <div className="attendance-progress">
                                <div
                                  className="attendance-progress-fill"
                                  style={{
                                    width: `${Math.min(Math.max(percentage, 0), 100)}%`
                                  }}
                                />
                              </div>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        </>
      )}
    </div>
  );
}

export default LowAttendance;
