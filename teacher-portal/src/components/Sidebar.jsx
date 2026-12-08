
import {
    LayoutDashboard,
    BookOpen,
    CalendarDays,
    Users,
    ClipboardCheck,
    BarChart3,
    FileSpreadsheet,
    LogOut,
    Activity,
    AlertTriangle
} from "lucide-react";

import { NavLink, useNavigate } from "react-router-dom";

function Sidebar() {
    const navigate = useNavigate();

    const handleLogout = () => {
        sessionStorage.removeItem("teacherToken");
        sessionStorage.removeItem("teacherUser");
        navigate("/");
    };

    const menu = [
        {
            name: "Dashboard",
            icon: LayoutDashboard,
            path: "/dashboard"
        },
        {
            name: "Class Scheduling",
            icon: CalendarDays,
            path: "/schedule"
        },
        {
            name: "Live Attendance",
            icon: Activity,
            path: "/monitoring"
        },
        {
            name: "Missed-Class Analysis",
            icon: AlertTriangle,
            path: "/missed-analysis"
        },
        {
            name: "Low Attendance",
            icon: AlertTriangle,
            path: "/low-attendance"
        },
        {
            name: "Analytics",
            icon: BarChart3,
            path: "/analytics"
        },
        {
            name: "Reports",
            icon: FileSpreadsheet,
            path: "/reports"
        }
    ];

    return (
        <aside className="sidebar">

            <div className="sidebar-brand">
                <div className="sidebar-logo">
                    <ClipboardCheck size={25} />
                </div>

                <div>
                    <h2>Smart Attend</h2>
                    <span>TEACHER PORTAL</span>
                </div>
            </div>

            <div className="sidebar-section-label">
                MAIN MENU
            </div>

            <nav className="sidebar-menu">
                {menu.map((item) => {
                    const Icon = item.icon;

                    return (
                        <NavLink
                            key={item.name}
                            to={item.path}
                            className={({ isActive }) =>
                                isActive
                                    ? "menu-item active"
                                    : "menu-item"
                            }
                        >
                            <Icon size={19} />
                            <span>{item.name}</span>
                        </NavLink>
                    );
                })}
            </nav>

            <div className="sidebar-bottom">
                <div className="sidebar-user">
                    <div className="sidebar-avatar">T</div>
                    <div>
                        <strong>Teacher</strong>
                        <span>Faculty Account</span>
                    </div>
                </div>

                <button
                    className="logout-button"
                    onClick={handleLogout}
                >
                    <LogOut size={19} />
                    <span>Logout</span>
                </button>
            </div>

        </aside>
    );
}

export default Sidebar;
