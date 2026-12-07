const express = require("express");

const router = express.Router();

const {
    studentLogin,
    verifyStudentOtp,
    teacherLogin
} = require("../controllers/authController");

const {
    authenticateToken
} = require("../middleware/authMiddleware");

router.post("/student-login", studentLogin);

router.post("/verify-otp", verifyStudentOtp);

router.post("/teacher-login", teacherLogin);

// Verify the currently logged-in user
router.get("/me", authenticateToken, (req, res) => {
    res.json({
        success: true,
        user: req.user
    });
});

module.exports = router;