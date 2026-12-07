
const express = require("express");
const router = express.Router();

const {
  getStudentAttendanceSummary
} = require("../controllers/studentAttendanceController");

const {
  authenticateToken,
  authorizeRole
} = require("../middleware/authMiddleware");

router.get(
  "/summary",
  authenticateToken,
  authorizeRole("student"),
  getStudentAttendanceSummary
);

module.exports = router;
