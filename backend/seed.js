require("dotenv").config();

const db = require("./src/config/db");
const bcrypt = require("bcryptjs");

async function seedUsers() {
    try {
        const studentPassword = await bcrypt.hash(
            "student123",
            10
        );

        const teacherPassword = await bcrypt.hash(
            "teacher123",
            10
        );

        // Create demo student
        await db.execute(
            `INSERT INTO students
            (name, enrollment_no, phone, email, password_hash)
            VALUES (?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            password_hash = VALUES(password_hash)`,
            [
                "Demo Student",
                "STU001",
                "9876543210",
                "student@example.com",
                studentPassword
            ]
        );

        // Create demo teacher
        await db.execute(
            `INSERT INTO teachers
            (name, email, phone, password_hash)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
            name = VALUES(name),
            password_hash = VALUES(password_hash)`,
            [
                "Demo Teacher",
                "teacher@example.com",
                "9876543211",
                teacherPassword
            ]
        );

        console.log("Demo accounts created successfully!");

    } catch (error) {
        console.error("Seeding error:", error);

    } finally {
        await db.end();
    }
}

seedUsers();