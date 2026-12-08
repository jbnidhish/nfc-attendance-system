
require("dotenv").config();

const db = require("./src/config/db");
const bcrypt = require("bcryptjs");

async function seedUsers() {
    try {
        const students = [
            {
                name: "Demo Student",
                enrollment_no: "STU001",
                phone: "9876543210",
                email: "student@example.com",
                password: "student123"
            },
            {
                name: "Nidhish",
                enrollment_no: "BY24CS112",
                phone: "9876543212",
                email: "nidhish@example.com",
                password: "student1"
            },
            {
                name: "Adi",
                enrollment_no: "TD24CS014",
                phone: "9876543213",
                email: "adi@example.com",
                password: "student2"
            },
            {
                name: "Nirmitha",
                enrollment_no: "BY24CS183",
                phone: "9876543214",
                email: "nirmitha@example.com",
                password: "student3"
            },
            {
                name: "Soumya",
                enrollment_no: "BY24CS281",
                phone: "9876543215",
                email: "soumya@example.com",
                password: "student4"
            }
        ];

        // Insert demo students
        for (const student of students) {
            const passwordHash = await bcrypt.hash(
                student.password,
                10
            );

            await db.execute(
                `INSERT INTO students
                (name, enrollment_no, phone, email, password_hash)
                VALUES (?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                name = VALUES(name),
                password_hash = VALUES(password_hash)`,
                [
                    student.name,
                    student.enrollment_no,
                    student.phone,
                    student.email,
                    passwordHash
                ]
            );
        }

        const teacherPassword = await bcrypt.hash(
            "teacher123",
            10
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
