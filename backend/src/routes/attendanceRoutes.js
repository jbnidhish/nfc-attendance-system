
const express = require("express");
const router = express.Router();

const {
  markAttendance,
  updateAttendance,
  createManualAttendance
} = require("../controllers/attendanceController");

const {
  authenticateToken,
  authorizeRole
} = require("../middleware/authMiddleware");

// Student NFC attendance
router.post(
  "/scan",
  authenticateToken,
  authorizeRole("student"),
  markAttendance
);

// Teacher manual attendance correction
router.put(
  "/:attendance_id",
  authenticateToken,
  authorizeRole("teacher"),
  updateAttendance
);

router.post(
  "/manual",
  authenticateToken,
  authorizeRole("teacher"),
  createManualAttendance
);

module.exports = router;
