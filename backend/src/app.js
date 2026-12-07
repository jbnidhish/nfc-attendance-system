require("dotenv").config();

const express = require("express");
const cors = require("cors");

const db = require("./config/db");
const authRoutes = require("./routes/authRoutes");

const app = express();

app.use(cors());

app.use(express.json());

app.use(express.urlencoded({ extended: true }));

const teacherRoutes = require("./routes/teacherRoutes");

const attendanceRoutes = require("./routes/attendanceRoutes");

const classScheduleRoutes =
  require("./routes/classScheduleRoutes");

const studentAttendanceRoutes =
  require("./routes/studentAttendanceRoutes");

app.use(
  "/api/v1/teachers/schedules",
  classScheduleRoutes
);

app.use(cors({
    origin: [
        "http://localhost:5173"
    ]
}));

app.use("/api/v1/attendance", attendanceRoutes);

// Health check
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "NFC Attendance Backend is running!"
    });
});

// Database connection check
app.get("/api/v1/health/db", async (req, res) => {
    try {
        const [rows] = await db.query("SELECT 1 AS connected");

        res.json({
            success: true,
            database: "Connected"
        });

    } catch (error) {
        console.error(error);

        res.status(500).json({
            success: false,
            database: "Connection failed"
        });
    }
});

// Authentication routes
app.use("/api/v1/auth", authRoutes);

// Start server
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

app.use("/api/v1/teachers", teacherRoutes);

app.use(
  "/api/v1/students/attendance",
  studentAttendanceRoutes
);