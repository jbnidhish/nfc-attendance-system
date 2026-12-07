

const express = require("express");
const router = express.Router();

const {
    getDashboard,
    getSessionAttendance,
    getLowAttendanceStudents,
    getMissedClassAnalysis
} = require("../controllers/teacherController");

const {
    authenticateToken,
    authorizeRole
} = require("../middleware/authMiddleware");

// Teacher dashboard
router.get(
    "/dashboard",
    authenticateToken,
    authorizeRole("teacher"),
    getDashboard
);

// View attendance for a particular class session
router.get(
    "/sessions/:sessionId/attendance",
    authenticateToken,
    authorizeRole("teacher"),
    getSessionAttendance
);

// Identify students with attendance below 85%
router.get(
    "/low-attendance",
    authenticateToken,
    authorizeRole("teacher"),
    getLowAttendanceStudents
);

// Missed-class timing pattern analysis
router.get(
    "/missed-class-analysis",
    authenticateToken,
    authorizeRole("teacher"),
    getMissedClassAnalysis
);

module.exports = router;

