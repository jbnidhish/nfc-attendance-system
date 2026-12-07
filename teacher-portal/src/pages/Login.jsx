
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../services/api";
import { GraduationCap, Lock, Mail } from "lucide-react";

function Login() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        setError("");
        setLoading(true);

        try {
            const response = await api.post(
                "/auth/teacher-login",
                { email, password }
            );

            sessionStorage.setItem(
                "teacherToken",
                response.data.token
            );

            sessionStorage.setItem(
                "teacherUser",
                JSON.stringify(response.data.user)
            );

            navigate("/dashboard");

        } catch (err) {
            setError(
                err.response?.data?.message ||
                "Unable to connect to server"
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-page">
            <div className="login-card">

                <div className="login-logo">
                    <GraduationCap size={38} />
                </div>

                <h1>Teacher Portal</h1>

                <p className="login-subtitle">
                    NFC Smart Attendance System
                </p>

                <form onSubmit={handleLogin}>

                    <label>Email Address</label>

                    <div className="input-box">
                        <Mail size={18} />
                        <input
                            type="email"
                            placeholder="Enter your email"
                            value={email}
                            onChange={(e) =>
                                setEmail(e.target.value)
                            }
                            required
                        />
                    </div>

                    <label>Password</label>

                    <div className="input-box">
                        <Lock size={18} />
                        <input
                            type="password"
                            placeholder="Enter your password"
                            value={password}
                            onChange={(e) =>
                                setPassword(e.target.value)
                            }
                            required
                        />
                    </div>

                    {error && (
                        <div className="error-message">
                            {error}
                        </div>
                    )}

                    <button
                        className="login-button"
                        type="submit"
                        disabled={loading}
                    >
                        {loading ? "Signing in..." : "Sign In"}
                    </button>

                </form>

                <p className="login-footer">
                    Secure Teacher Authentication
                </p>

            </div>
        </div>
    );
}

export default Login;
