
import { useEffect, useState } from "react";
import api from "../services/api";

export default function MissedClassAnalysis() {
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadAnalysis = async () => {
      try {
        const response = await api.get(
          "/teachers/missed-class-analysis"
        );

        setAnalysis(response.data.analysis);
      } catch (err) {
        setError(
          err.response?.data?.message ||
          "Unable to load missed-class analysis."
        );
      } finally {
        setLoading(false);
      }
    };

    loadAnalysis();
  }, []);

  if (loading) return <p>Loading analysis...</p>;

  if (error) return <div className="schedule-error">{error}</div>;

  if (!analysis) return <p>No analysis available.</p>;

  const weekdayStats = analysis.weekday_stats || [];
  const studentStats = analysis.student_stats || [];
  const timeStats = analysis.time_slot_stats || [];

  return (
    <div className="monitor-page">
      <div className="monitor-heading">
        <div>
          <h1>Missed-Class Analysis</h1>
          <p>
            Identify absence patterns across weekdays,
            students and class timings.
          </p>
        </div>
      </div>

      <section className="monitor-card">
        <h2>Absences by Weekday</h2>

        {weekdayStats.length === 0 ? (
          <p>No absence data available.</p>
        ) : (
          <div className="monitor-table-wrapper">
            <table className="monitor-table">
              <thead>
                <tr>
                  <th>Weekday</th>
                  <th>Total Absences</th>
                </tr>
              </thead>

              <tbody>
                {weekdayStats.map((item, index) => (
                  <tr key={index}>
                    <td>{item.weekday}</td>
                    <td>{item.total_absences}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="monitor-card">
        <h2>Students with Most Absences</h2>

        {studentStats.length === 0 ? (
          <p>No student absence records available.</p>
        ) : (
          <div className="monitor-table-wrapper">
            <table className="monitor-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Enrollment No.</th>
                  <th>Course</th>
                  <th>Absences</th>
                </tr>
              </thead>

              <tbody>
                {studentStats.map((student, index) => (
                  <tr key={`${student.student_id}-${student.course_code}-${index}`}>
                    <td>{student.name}</td>
                    <td>{student.enrollment_no}</td>
                    <td>{student.course_code}</td>
                    <td>{student.total_absences}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="monitor-card">
        <h2>Absences by Class Time</h2>

        {timeStats.length === 0 ? (
          <p>No time-slot absence data available.</p>
        ) : (
          <div className="monitor-table-wrapper">
            <table className="monitor-table">
              <thead>
                <tr>
                  <th>Time Slot</th>
                  <th>Total Absences</th>
                </tr>
              </thead>

              <tbody>
                {timeStats.map((item, index) => (
                  <tr key={index}>
                    <td>{item.time_slot}</td>
                    <td>{item.total_absences}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
