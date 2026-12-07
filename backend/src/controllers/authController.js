const db = require("../config/db");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

// STUDENT LOGIN

const studentLogin = async (req, res) => {
    try {
        const { enrollment_no, password } = req.body;

        if (!enrollment_no || !password) {
            return res.status(400).json({
                success: false,
                message: "Enrollment number and password are required."
            });
        }

        const [students] = await db.execute(
            `SELECT student_id, name, enrollment_no,
                    password_hash, is_active
             FROM students
             WHERE enrollment_no = ?`,
            [enrollment_no.trim()]
        );

        if (students.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid enrollment number or password."
            });
        }

        const student = students[0];

        if (!student.is_active) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive."
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            student.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid enrollment number or password."
            });
        }

        // Generate a cryptographically secure 6-digit OTP.
        const otp = crypto.randomInt(100000, 1000000).toString();

        // Hash the OTP before storing it.
        const otpHash = crypto
            .createHmac(
                "sha256",
                process.env.OTP_SECRET || process.env.JWT_SECRET
            )
            .update(otp)
            .digest("hex");

        // Invalidate previous OTP challenges.
        await db.execute(
            `UPDATE student_otp
             SET is_verified = TRUE
             WHERE student_id = ?
               AND is_verified = FALSE`,
            [student.student_id]
        );

        // Store the new OTP with a 2-minute expiry.
        await db.execute(
            `INSERT INTO student_otp
             (student_id, otp_hash, expires_at, attempts, is_verified)
             VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 2 MINUTE), 0, FALSE)`,
            [student.student_id, otpHash]
        );

        const response = {
            success: true,
            otp_required: true,
            message: "Password verified. Please complete OTP verification."
        };

        // Only expose OTP in explicit development/demo mode.
        if (
            process.env.NODE_ENV !== "production" &&
            process.env.OTP_DEMO_MODE === "true"
        ) {
            response.demo_otp = otp;
        }

        return res.status(200).json(response);

    } catch (error) {
        console.error("Student login error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to initiate student login."
        });
    }
};


const verifyStudentOtp = async (req, res) => {
    try {
        const { enrollment_no, otp } = req.body;

        if (
            !enrollment_no ||
            !otp ||
            !/^\d{6}$/.test(String(otp))
        ) {
            return res.status(400).json({
                success: false,
                message: "Enter a valid 6-digit OTP."
            });
        }

        const [students] = await db.execute(
            `SELECT student_id, name, enrollment_no, is_active
             FROM students
             WHERE enrollment_no = ?`,
            [enrollment_no.trim()]
        );

        if (
            students.length === 0 ||
            !students[0].is_active
        ) {
            return res.status(401).json({
                success: false,
                message: "Invalid OTP verification request."
            });
        }

        const student = students[0];

        const [records] = await db.execute(
            `SELECT otp_id, otp_hash, expires_at,
                    attempts, is_verified
             FROM student_otp
             WHERE student_id = ?
             ORDER BY otp_id DESC
             LIMIT 1`,
            [student.student_id]
        );

        if (records.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please request a new OTP."
            });
        }

        const record = records[0];

        if (record.is_verified) {
            return res.status(400).json({
                success: false,
                message: "OTP already used. Please log in again."
            });
        }

        if (Number(record.attempts) >= 5) {
            return res.status(429).json({
                success: false,
                message: "Maximum OTP attempts exceeded. Please log in again."
            });
        }

        // Check expiration using the database clock.
        const [timeRows] = await db.execute(
            `SELECT expires_at > NOW() AS is_valid
            FROM student_otp
            WHERE otp_id = ?`,
            [record.otp_id]
        );

        if (!timeRows[0].is_valid) {
            return res.status(400).json({
                success: false,
                message: "OTP has expired. Please log in again."
            });
        }

        const submittedHash = crypto
            .createHmac(
                "sha256",
                process.env.OTP_SECRET || process.env.JWT_SECRET
            )
            .update(String(otp))
            .digest("hex");

        const valid =
            crypto.timingSafeEqual(
                Buffer.from(record.otp_hash, "hex"),
                Buffer.from(submittedHash, "hex")
            );

        if (!valid) {
            await db.execute(
                `UPDATE student_otp
                 SET attempts = attempts + 1
                 WHERE otp_id = ?`,
                [record.otp_id]
            );

            return res.status(401).json({
                success: false,
                message: "Incorrect OTP."
            });
        }

        // Mark OTP as used.
        const [updateResult] = await db.execute(
            `UPDATE student_otp
             SET is_verified = TRUE
             WHERE otp_id = ?
               AND is_verified = FALSE
               AND attempts < 5`,
            [record.otp_id]
        );

        if (updateResult.affectedRows === 0) {
            return res.status(400).json({
                success: false,
                message: "OTP is no longer valid. Please log in again."
            });
        }

        // Issue JWT only after successful OTP verification.
        const token = jwt.sign(
            {
                id: student.student_id,
                role: "student"
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Student login successful!",
            token,
            user: {
                id: student.student_id,
                name: student.name,
                enrollment_no: student.enrollment_no,
                role: "student"
            }
        });

    } catch (error) {
        console.error("OTP verification error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to verify OTP."
        });
    }
};


// TEACHER LOGIN
const teacherLogin = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        const [teachers] = await db.execute(
            `SELECT teacher_id, name, email,
                    password_hash, is_active
             FROM teachers
             WHERE email = ?`,
            [email]
        );

        if (teachers.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const teacher = teachers[0];

        if (!teacher.is_active) {
            return res.status(403).json({
                success: false,
                message: "Your account is inactive"
            });
        }

        const passwordMatch = await bcrypt.compare(
            password,
            teacher.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        const token = jwt.sign(
            {
                id: teacher.teacher_id,
                role: "teacher"
            },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        return res.status(200).json({
            success: true,
            message: "Teacher login successful",
            token,
            user: {
                id: teacher.teacher_id,
                name: teacher.name,
                email: teacher.email,
                role: "teacher"
            }
        });

    } catch (error) {
        console.error("Teacher login error:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = {
    studentLogin,
    verifyStudentOtp,
    teacherLogin
};