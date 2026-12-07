const express = require("express");
const router = express.Router();

const {
  createSchedule,
  getSchedulingOptions,
  getSchedules
} = require("../controllers/classScheduleController");

const {
  authenticateToken,
  authorizeRole
} = require("../middleware/authMiddleware");

router.use(authenticateToken);
router.use(authorizeRole("teacher"));

router.get("/options", getSchedulingOptions);
router.get("/", getSchedules);
router.post("/", createSchedule);

module.exports = router;
