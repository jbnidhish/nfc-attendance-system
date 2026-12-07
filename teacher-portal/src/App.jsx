import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Schedule from "./pages/Schedule";
import Monitoring from "./pages/Monitoring";
import MissedClassAnalysis from "./pages/MissedClassAnalysis";
import LowAttendance from "./pages/LowAttendance";

function ProtectedRoute({ children }) {
    const token = sessionStorage.getItem("teacherToken");

    return token
        ? children
        : <Navigate to="/" replace />;
}

function App() {
    return (
        <BrowserRouter>
            <Routes>

                <Route path="/" element={<Login />} />

                <Route
                    path="/dashboard"
                    element={
                        <ProtectedRoute>
                            <Dashboard />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/schedule"
                    element={
                        <ProtectedRoute>
                            <Schedule />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/monitoring"
                    element={
                        <ProtectedRoute>
                            <Monitoring />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/missed-analysis"
                    element={
                        <ProtectedRoute>
                            <MissedClassAnalysis />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="/low-attendance"
                    element={
                        <ProtectedRoute>
                            <LowAttendance />
                        </ProtectedRoute>
                    }
                />

                <Route
                    path="*"
                    element={<Navigate to="/dashboard" replace />}
                />

            </Routes>
        </BrowserRouter>
    );
}

export default App;
