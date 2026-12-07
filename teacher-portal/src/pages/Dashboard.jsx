import { useEffect, useState } from "react";
import api from "../services/api";

import Sidebar from "../components/Sidebar";

import {
    Users,
    BookOpen,
    CalendarDays,
    ClipboardCheck,
    RefreshCw
} from "lucide-react";

function Dashboard() {

    const [data, setData] = useState({
        totalStudents: 0,
        totalCourses: 0,
        todayClasses: 0,
        attendancePercentage: 0
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const fetchDashboard = async () => {
            try {
                const response = await api.get(
                    "/teachers/dashboard"
                );

                setData(response.data.dashboard);

            } catch (err) {
                setError(
                    err.response?.data?.message ||
                    "Unable to load dashboard"
                );
            } finally {
                setLoading(false);
            }
        };

        fetchDashboard();
    }, []);

    const teacher = JSON.parse(
        sessionStorage.getItem("teacherUser") || "{}"
    );

    const cards = [
        {
            title: "Total Students",
            value: data.totalStudents,
            icon: Users,
            color: "blue"
        },
        {
            title: "My Courses",
            value: data.totalCourses,
            icon: BookOpen,
            color: "purple"
        },
        {
            title: "Today's Classes",
            value: data.todayClasses,
            icon: CalendarDays,
            color: "orange"
        },
        {
            title: "Attendance Rate",
            value: `${data.attendancePercentage}%`,
            icon: ClipboardCheck,
            color: "green"
        }
    ];

    return (
        <div className="dashboard-layout">

            <Sidebar />

            <main className="dashboard-main">

                <header className="topbar">
                    <div>
                        <h2>Dashboard</h2>
                        <p>Welcome back, {teacher.name || "Teacher"}!</p>
                    </div>

                    <div className="teacher-avatar">
                        {teacher.name?.charAt(0) || "T"}
                    </div>
                </header>

                <section className="dashboard-content">

                    <div className="welcome-banner">
                        <div>
                            <h1>Welcome to your dashboard!</h1>
                            <p>
                                Manage your classes and monitor
                                student attendance in one place.
                            </p>
                        </div>

                        <BookOpen size={55} />
                    </div>

                    <h2 className="section-heading">
                        Overview
                    </h2>

                    {loading ? (
                        <p>Loading dashboard...</p>
                    ) : error ? (
                        <p className="error-message">{error}</p>
                    ) : (
                        <div className="stats-grid">

                            {cards.map((card) => {
                                const Icon = card.icon;

                                return (
                                    <div className="stat-card" key={card.title}>
                                        <div className={`stat-icon ${card.color}`}>
                                            <Icon size={24} />
                                        </div>

                                        <p>{card.title}</p>

                                        <h2>{card.value}</h2>
                                    </div>
                                );
                            })}

                        </div>
                    )}

                    <section className="quick-info">
                        <div>
                            <h3>Attendance Management</h3>
                            <p>
                                Track classroom attendance using
                                NFC-based student verification.
                            </p>
                        </div>

                        <ClipboardCheck size={42} />
                    </section>

                    <button
                        className="refresh-button"
                        onClick={() => window.location.reload()}
                    >
                        <RefreshCw size={16} />
                        Refresh Dashboard
                    </button>

                </section>

            </main>
        </div>
    );
}

export default Dashboard;