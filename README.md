# NFC-Based Smart Attendance System

An NFC-based attendance management system with separate **Student** and
**Teacher** portals. Students authenticate, verify their identity using
the device's biometric authentication, and scan the NFC tag assigned to
a classroom. The backend validates the classroom identifier and the
active class session before recording attendance. Teachers manage
courses, class schedules, sessions, and attendance through a web portal.

> **Project status:** The project has been developed as a working
> academic/minor-project application. This README documents the
> architecture and implementation details established in the project
> conversations. Where deployment-specific values or exact
> implementation details were not provided, they are marked as
> placeholders rather than guessed.

------------------------------------------------------------------------

## Table of Contents

-   [Features](#features)
-   [System Architecture](#system-architecture)
-   [Technology Stack](#technology-stack)
-   [How Attendance Works](#how-attendance-works)
-   [User Roles and Portals](#user-roles-and-portals)
-   [Database Design](#database-design)
-   [API Overview](#api-overview)
-   [Project Structure](#project-structure)
-   [Configuration](#configuration)
-   [Installation and Running](#installation-and-running)
-   [Demo Data](#demo-data)
-   [NFC Classroom Setup](#nfc-classroom-setup)
-   [Attendance Rules](#attendance-rules)
-   [Testing Checklist](#testing-checklist)
-   [Security Notes](#security-notes)
-   [Troubleshooting](#troubleshooting)
-   [Future Improvements](#future-improvements)

------------------------------------------------------------------------

## Features

### Student application (Android)

-   Student login using enrollment number and password.
-   OTP verification after password validation.
-   Biometric identity verification using Android device biometrics.
-   NFC reader mode for scanning classroom tags.
-   Sends the scanned classroom identifier to the backend.
-   Displays the attendance result and status.
-   Displays overall and course-wise attendance analytics.
-   Shows total classes, attended classes, absences, attendance
    percentage, and the configured attendance target.
-   Verification expires after 90 seconds in the current Android
    implementation.
-   Locks the attendance flow when the app goes into the background.

### Teacher portal (React)

-   Teacher login and teacher-specific dashboard.
-   Dashboard overview including:
    -   Total students enrolled in the teacher's active courses.
    -   Number of active courses.
    -   Today's scheduled classes.
    -   Attendance rate.
-   Course and student management.
-   Class scheduling and session management.
-   Attendance monitoring and manual attendance management.
-   Ability to update an attendance record to `PRESENT`, `ABSENT`, or
    `LATE`.
-   NFC-based attendance is validated by the backend, not by a hardcoded
    classroom list in the Android application.

### Backend

-   REST API for student and teacher functionality.
-   Password hashing with `bcryptjs`.
-   Token-based authorization for protected endpoints.
-   Student OTP verification flow.
-   Server-side validation of classroom NFC identifiers.
-   Enrollment and class-session validation before marking attendance.
-   Duplicate attendance prevention.
-   Attendance status calculation (`PRESENT` or `LATE`) based on the
    class start time.
-   Manual teacher attendance operations.

------------------------------------------------------------------------

## System Architecture

``` text
+--------------------------+           +--------------------------+
| Android Student App      |           | React Teacher Portal     |
| Kotlin + Jetpack Compose |           | React                    |
|                          |           |                          |
| - Student login          |           | - Teacher dashboard      |
| - OTP verification       |           | - Courses/students       |
| - Device biometrics      |           | - Class schedules        |
| - NFC tag reader         |           | - Attendance management  |
| - Attendance analytics   |           |                          |
+------------+-------------+           +-------------+------------+
             |                                       |
             | HTTPS/HTTP REST API                   | REST API
             +-------------------+-------------------+
                                 |
                    +------------v-------------+
                    | Node.js / Express API    |
                    |                          |
                    | - Authentication         |
                    | - OTP verification       |
                    | - NFC validation         |
                    | - Session validation     |
                    | - Attendance processing  |
                    | - Teacher operations     |
                    +------------+-------------+
                                 |
                    +------------v-------------+
                    | MySQL Database           |
                    |                          |
                    | students / teachers      |
                    | courses / enrollments    |
                    | classrooms               |
                    | class_schedules          |
                    | class_sessions           |
                    | attendance               |
                    +--------------------------+
```

The Android app reads the NFC tag and passes its text identifier to the
backend. The backend compares that identifier with
`classrooms.nfc_identifier` and validates the student's enrollment and
the class session. The Android application should not contain a
hardcoded allow-list of classroom identifiers.

------------------------------------------------------------------------

## Technology Stack

  -----------------------------------------------------------------------
  Layer                               Technology
  ----------------------------------- -----------------------------------
  Student application                 Android, Kotlin

  Android UI                          Jetpack Compose, Material 3

  NFC                                 Android NFC APIs, NDEF text
                                      records, `NfcAdapter` reader mode

  Biometric authentication            Android device biometric
                                      authentication

  Android networking                  Retrofit, Gson converter

  Teacher portal                      React

  Teacher portal icons                Lucide React

  Frontend HTTP client                Axios-based API service

  Backend runtime                     Node.js

  Backend framework                   Express

  Database                            MySQL

  Password hashing                    `bcryptjs`

  API style                           REST

  Authentication                      Token-based authorization; bearer
                                      token sent by clients

  Development tooling                 Android Studio, Node.js/npm, MySQL
                                      Workbench, Git
  -----------------------------------------------------------------------

> Confirm exact dependency versions and build-tool versions from the
> project's Gradle files and `package.json` before publishing a release.

------------------------------------------------------------------------

## How Attendance Works

1.  A student signs in using their enrollment number and password.
2.  The backend validates the credentials and initiates the OTP
    verification flow.
3.  The student submits the OTP and receives an authenticated
    session/token.
4.  The student opens the attendance section and completes biometric
    verification on the Android device.
5.  After successful biometric verification, the NFC reader is enabled.
6.  The student scans the NFC tag attached to the classroom.
7.  The Android NFC reader extracts the NDEF Text record and passes the
    text value to the attendance API as `classroom_id`.
8.  The backend looks for a matching active classroom and an eligible
    class session:
    -   The student must be enrolled in the course.
    -   The schedule must belong to the scanned classroom.
    -   The classroom must be active.
    -   The session must be scheduled and the attendance window must
        currently be open.
9.  The backend checks whether attendance has already been recorded for
    that student and session.
10. If eligible, the backend inserts the attendance record:
    -   `PRESENT` when the student scans within 10 minutes of the
        session start.
    -   `LATE` when the student scans more than 10 minutes after the
        session start.
11. The Android app displays the result.

### NFC identifier format

The database stores a unique identifier in `classrooms.nfc_identifier`.
The NFC tag should contain that exact value as an NDEF Text record.

Example:

  Field                 Example
  --------------------- ---------------------
  Classroom name        `Classroom EAB 203`
  NFC identifier        `Classroom_EAB203`
  NFC tag text record   `Classroom_EAB203`

The classroom name is a human-readable label. The NFC identifier is the
value matched by the backend. They do not need to be identical.

------------------------------------------------------------------------

## User Roles and Portals

### Student

-   Logs in with enrollment number and password.
-   Completes OTP verification.
-   Uses device biometrics before scanning.
-   Scans the classroom NFC tag.
-   Views personal attendance analytics.

### Teacher

-   Logs into the teacher web portal.
-   Views dashboard statistics for their courses.
-   Manages courses, students, schedules, and sessions.
-   Views attendance records.
-   Can create or update attendance manually, subject to backend
    authorization and enrollment checks.

------------------------------------------------------------------------

## Database Design

The application uses MySQL. The following tables and relationships are
established by the project code discussed so far. Use the actual schema
in the repository as the source of truth for any additional columns,
indexes, and constraints.

### Main tables

  -----------------------------------------------------------------------
  Table                   Purpose                 Important fields
                                                  referenced by the
                                                  application
  ----------------------- ----------------------- -----------------------
  `students`              Student accounts        `student_id`, `name`,
                                                  `enrollment_no`,
                                                  `phone`, `email`,
                                                  `password_hash`

  `teachers`              Teacher accounts        `teacher_id`, `name`,
                                                  `email`, `phone`,
                                                  `password_hash`

  `courses`               Courses assigned to     `course_id`,
                          teachers                `teacher_id`,
                                                  `course_code`,
                                                  `course_name`,
                                                  `is_active`

  `enrollments`           Maps students to        `student_id`,
                          courses                 `course_id`

  `classrooms`            Classroom and NFC tag   `classroom_id`,
                          registry                `classroom_name`,
                                                  `nfc_identifier`,
                                                  `is_active`

  `class_schedules`       Maps a course schedule  `schedule_id`,
                          to a classroom          `course_id`,
                                                  `classroom_id`

  `class_sessions`        Individual scheduled    `session_id`,
                          class sessions          `schedule_id`,
                                                  `session_date`,
                                                  `start_datetime`,
                                                  `attendance_open`,
                                                  `attendance_close`,
                                                  `status`

  `attendance`            Student attendance for  `attendance_id`,
                          a session               `student_id`,
                                                  `session_id`, `status`,
                                                  `marked_at`,
                                                  `marked_by`
  -----------------------------------------------------------------------

### Relationships

``` text
teachers 1 ----- many courses
students many -- many courses (through enrollments)
courses 1 ------ many class_schedules
classrooms 1 --- many class_schedules
class_schedules 1 --- many class_sessions
class_sessions 1 --- many attendance records
students 1 ----- many attendance records
```

### Attendance status values

The backend code uses:

-   `PRESENT`
-   `LATE`
-   `ABSENT`
-   `EXCUSED`

The teacher update endpoint accepts `PRESENT`, `ABSENT`, and `LATE`. The
NFC marking endpoint creates `PRESENT` or `LATE`. The project also uses
absent-by-default logic in attendance reporting where a student has no
attendance row for a completed/eligible session; verify the current
reporting query in the repository before relying on this for production
reporting.

### Example classroom record

``` sql
INSERT INTO classrooms
    (classroom_name, nfc_identifier, is_active)
VALUES
    ('Classroom EAB 203', 'Classroom_EAB203', 1);
```

`classroom_id` is an auto-increment primary key, and `nfc_identifier` is
unique in the schema shared during development.

### Example courses used for the demo

  Course code   Course name
  ------------- ---------------------------------------------
  `CS503`       Theory of Computation
  `CS502`       Computer Networks
  ---           Software Engineering (existing demo course)

The exact course code for Software Engineering was not established in
the available project details. Use the actual value in the database when
writing SQL or configuring schedules.

### Demo student-course mapping

The demo enrollment plan discussed for the project was:

  ---------------------------------------------------------------------------
  Student              Software            Theory of       Computer Networks
                      Engineering         Computation          (`CS502`)
                                           (`CS503`)      
  --------------- ------------------- ------------------- -------------------
  Nidhish                 Yes                 Yes                 Yes
  (`BY24CS112`)                                           

  Adi                     Yes                 Yes                 Yes
  (`TD24CS014`)                                           

  Soumya                  Yes                 Yes                 No
  (`BY24CS281`)                                           

  Nirmitha                Yes                 No                  Yes
  (`BY24CS183`)                                           
  ---------------------------------------------------------------------------

The `enrollments` table stores these student-to-course relationships.

------------------------------------------------------------------------

## API Overview

The following endpoints are explicitly referenced in the Android client
or backend controller code shared during development. Other
teacher/course/schedule endpoints may exist in the repository; add them
here after checking the Express route files.

### Student endpoints

  ---------------------------------------------------------------------------------------
  Method                  Endpoint                                Purpose
  ----------------------- --------------------------------------- -----------------------
  `POST`                  `/api/v1/auth/student-login`            Validate student
                                                                  credentials and
                                                                  initiate OTP
                                                                  verification

  `POST`                  `/api/v1/auth/verify-otp`               Verify OTP and return
                                                                  the authenticated
                                                                  student/token

  `POST`                  `/api/v1/attendance/scan`               Validate NFC classroom
                                                                  and mark student
                                                                  attendance

  `GET`                   `/api/v1/students/attendance/summary`   Return overall and
                                                                  course-wise attendance
                                                                  analytics
  ---------------------------------------------------------------------------------------

### Teacher endpoint

  ------------------------------------------------------------------------------
  Method                  Endpoint                       Purpose
  ----------------------- ------------------------------ -----------------------
  `GET`                   `/api/v1/teachers/dashboard`   Return teacher
                                                         dashboard statistics

  ------------------------------------------------------------------------------

The teacher attendance controller also implements operations for
updating an attendance record and creating manual attendance. Their
exact route paths depend on the Express router configuration.

### NFC attendance request

The Android client sends:

``` json
{
  "classroom_id": "Classroom_EAB203"
}
```

The request includes an authorization header:

``` http
Authorization: Bearer <token>
```

### Successful attendance response (shape)

The backend returns a success flag, message, and attendance object
containing the attendance record and associated classroom/course
details:

``` json
{
  "success": true,
  "message": "Attendance marked successfully!",
  "attendance": {
    "attendance_id": 1,
    "status": "PRESENT",
    "marked_at": "YYYY-MM-DD HH:MM:SS",
    "classroom": "Classroom EAB 203",
    "classroom_id": "Classroom_EAB203",
    "course": "Software Engineering"
  }
}
```

The values above are illustrative response data, not a live record.

### Important attendance validation rules

The NFC endpoint checks:

-   A `classroom_id` value is present in the request.
-   The student's authenticated ID is used; it is not accepted from the
    request body.
-   The scanned identifier matches `classrooms.nfc_identifier`.
-   The classroom is active (`is_active = 1`).
-   The student is enrolled in the scheduled course.
-   The session status is `SCHEDULED`.
-   The current time is between `attendance_open` and
    `attendance_close`.
-   A student cannot mark attendance twice for the same session.

If no eligible session is found, the backend returns HTTP `400`. A
duplicate attendance attempt returns HTTP `409`. Unauthorized requests
return the applicable authentication/authorization error.

### Teacher attendance operations

The shared controller implements:

-   Updating an existing attendance record. Allowed statuses: `PRESENT`,
    `ABSENT`, `LATE`. The controller verifies that the session's course
    belongs to the authenticated teacher.
-   Creating manual attendance. The controller verifies that the session
    belongs to the teacher and the student is enrolled in the course. It
    prevents duplicate records.

------------------------------------------------------------------------

## Project Structure

The repository's exact folder tree was not provided in full. The
following is a logical overview based on the files and paths shared
during development; use the actual repository tree for exact filenames.

``` text
project-root/
├── backend/
│   ├── seed.js
│   └── src/
│       ├── config/
│       │   └── db.js
│       ├── controllers/
│       │   ├── attendanceController.js
│       │   └── teacherController.js
│       ├── routes/
│       ├── middleware/
│       └── ...
│
├── teacher-portal/
│   └── src/
│       ├── components/
│       │   └── Sidebar.jsx
│       ├── services/
│       │   └── api.js
│       └── ...
│
└── student-android/
    └── app/src/main/
        └── java/com/attendance/student/
            ├── MainActivity.kt
            ├── NfcReader.kt
            ├── BiometricAuthenticator.kt
            └── data/
                └── ApiService.kt
```

The directory names above are descriptive placeholders; the actual
repository may use different names or keep the frontend/backend in
different folders.

------------------------------------------------------------------------

## Configuration

### Backend environment

Create a `.env` file in the backend directory. The exact variable names
must match `src/config/db.js` and the backend configuration in your
repository.

A typical configuration may look like:

``` env
PORT=5000
DB_HOST=localhost
DB_USER=your_mysql_username
DB_PASSWORD=your_mysql_password
DB_NAME=your_database_name
JWT_SECRET=replace_with_a_long_random_secret
```

Do not commit `.env` files or production credentials.

### Android API base URL

The Retrofit client shared during development uses:

``` kotlin
const val BASE_URL = "http://127.0.0.1:5000/api/v1/"
```

`127.0.0.1` refers to the Android device itself when the app runs on a
physical phone. It will not automatically refer to the development
computer.

For a physical-device test, configure the base URL to a host address
reachable from the phone, or use the ADB reverse-port setup used during
development. The project previously used:

``` bash
adb reverse tcp:5000 tcp:5000
```

With ADB reverse configured, the phone can reach the development
computer's port through the forwarded local port. Ensure the backend is
running and Android network-security settings permit the chosen
development transport. For production, use HTTPS and a properly
configured host.

### Teacher portal API base URL

The React portal imports an Axios API client from:

``` text
src/services/api.js
```

Configure its base URL to the backend API host and ensure the
authentication token is attached to protected requests. The exact
environment-variable name depends on the current `api.js`
implementation.

------------------------------------------------------------------------

## Installation and Running

The commands below are a general development workflow. Run them from the
relevant application directories and adjust paths to match the
repository.

### 1. Database

1.  Install and start MySQL.
2.  Create the project database.
3.  Execute the database schema SQL files from the repository.
4.  Configure backend database credentials in `.env`.
5.  Confirm that all required tables and relationships exist.

### 2. Backend

``` bash
cd backend
npm install
```

Configure `.env`, then start the server using the script defined in
`package.json`, for example:

``` bash
npm run dev
```

or:

``` bash
npm start
```

The API port used during development was `5000`, with the API prefix
`/api/v1/`.

### 3. Seed demo accounts

The project uses a `seed.js` script to create demo accounts. Run it from
the backend directory:

``` bash
node seed.js
```

The seed script hashes passwords with `bcryptjs` and uses
`INSERT ... ON DUPLICATE KEY UPDATE` for existing unique accounts.
Review the script before rerunning it because its upsert logic updates
selected fields for matching records.

### 4. Teacher portal

``` bash
cd teacher-portal
npm install
npm run dev
```

Use the URL printed by the frontend development server. Configure the
API base URL in `src/services/api.js`.

### 5. Android student application

1.  Open the Android project in Android Studio.
2.  Allow Gradle sync to complete.
3.  Set the API base URL in the Retrofit configuration.
4.  Connect an NFC-capable Android device.
5.  Enable NFC in Android settings.
6.  Run the student application on the device.

Biometric authentication should be tested on a device or emulator
configured with supported biometric hardware/enrollment. NFC scanning
requires a compatible physical device and a correctly formatted NFC tag.

------------------------------------------------------------------------

## Demo Data

The following demo student accounts were created in the seed data
discussed during development:

  Student        Enrollment number   Demo password
  -------------- ------------------- ---------------
  Demo Student   `STU001`            `student123`
  Nidhish        `BY24CS112`         `student1`
  Adi            `TD24CS014`         `student2`
  Nirmitha       `BY24CS183`         `student3`
  Soumya         `BY24CS281`         `student4`

Demo teacher:

  Login                   Demo password
  ----------------------- ---------------
  `teacher@example.com`   `teacher123`

The seed script also creates the demo teacher. OTP behavior may be
configured for development/demo use; check the authentication controller
and environment configuration for the current OTP delivery mechanism.

> **Security warning:** These are predictable development/demo
> credentials. Do not use them for real users or deploy them publicly.
> Change or remove demo credentials before production, and do not expose
> demo OTP values in production responses.

------------------------------------------------------------------------

## NFC Classroom Setup

1.  Insert a classroom into the `classrooms` table with a unique
    `nfc_identifier`.
2.  Write that exact identifier to the NFC tag as an NDEF Text record.
3.  Attach the tag to the corresponding classroom.
4.  Create a class schedule linking the course and classroom.
5.  Ensure a class session exists with a valid attendance window.
6.  Ensure the student is enrolled in the scheduled course.
7.  Scan the tag using the student Android app after biometric
    verification.

Example SQL:

``` sql
INSERT INTO classrooms
    (classroom_name, nfc_identifier, is_active)
VALUES
    ('Classroom EAB 203', 'Classroom_EAB203', 1);
```

Do not write only the classroom display name unless that is also the
value stored in `nfc_identifier`. The backend matches the NFC text
against the `nfc_identifier` column.

------------------------------------------------------------------------

## Attendance Rules

### NFC attendance

-   Attendance is recorded against a student and a class session.
-   One attendance record is allowed per student per session.
-   A scan must match the classroom configured for the session.
-   The classroom must be active.
-   The student must be enrolled in the session's course.
-   The attendance window must be open.
-   Scanning within 10 minutes of `start_datetime` results in `PRESENT`.
-   Scanning later than 10 minutes after `start_datetime` results in
    `LATE`.

### Manual attendance

Teachers can mark a student as `PRESENT`, `ABSENT`, or `LATE` for a
session when the session belongs to one of their courses and the student
is enrolled in that course. Duplicate records are rejected; existing
records should be updated instead.

### Attendance analytics

The student analytics API returns overall and course-wise attendance
data, including total classes, attended classes, absent classes,
percentage, target percentage, and the number of consecutive classes
needed to reach the target.

The teacher dashboard calculates a teacher-level attendance rate. Ensure
the reporting query uses the intended session-completion and absence
rules consistently. In particular, if absent students do not have an
explicit attendance row, the reporting query must derive their absence
from the enrolled-student/session relationship rather than counting only
rows in `attendance`.

------------------------------------------------------------------------

## Testing Checklist

### Authentication

-   [ ] Student can log in with a valid enrollment number and password.
-   [ ] Invalid credentials are rejected.
-   [ ] OTP is required and can be verified.
-   [ ] Expired or incorrect OTP is rejected.
-   [ ] Teacher can log in to the teacher portal.
-   [ ] Protected API requests reject missing/invalid tokens.

### NFC attendance

-   [ ] Android device supports NFC and NFC is enabled.
-   [ ] NFC tag contains an NDEF Text record.
-   [ ] The text matches `classrooms.nfc_identifier` exactly.
-   [ ] Unknown NFC identifiers are rejected by the backend.
-   [ ] Inactive classrooms are rejected.
-   [ ] A student not enrolled in the scheduled course is rejected.
-   [ ] A scan outside the attendance window is rejected.
-   [ ] A valid scan creates a `PRESENT` or `LATE` record as
    appropriate.
-   [ ] A second scan for the same session is rejected as a duplicate.

### Teacher portal

-   [ ] Dashboard loads teacher-specific course and student totals.
-   [ ] Today's class count is correct.
-   [ ] Attendance rate is calculated from the intended eligible
    sessions and enrolled students.
-   [ ] Teacher sees the correct students for each course.
-   [ ] Teacher can update an attendance record.
-   [ ] Teacher cannot modify attendance for another teacher's course.
-   [ ] Manual attendance cannot be created for an unenrolled student.

### Student analytics

-   [ ] Overall attendance summary loads.
-   [ ] Course-wise attendance is correct.
-   [ ] Missing attendance records are handled according to the
    absent-by-default rule.
-   [ ] Excused attendance is handled consistently with the intended
    percentage policy.

------------------------------------------------------------------------

## Security Notes

-   Store password hashes, never plaintext passwords.
-   Keep database credentials and token secrets in environment
    variables.
-   Use HTTPS in production.
-   Validate all user input on the backend.
-   Derive the student identity from the authenticated token, not from a
    client-supplied student ID.
-   Derive the teacher identity from the authenticated token.
-   Validate course ownership and student enrollment on teacher
    operations.
-   Enforce uniqueness for classroom NFC identifiers and prevent
    duplicate student/session attendance.
-   Do not trust the Android client alone to determine whether a
    classroom is valid.
-   Device biometric authentication verifies the local device user; it
    is not a substitute for server-side authorization.
-   Do not expose demo OTPs or demo credentials in a production
    deployment.
-   Consider rate limiting login and OTP endpoints and using
    short-lived, securely managed tokens.

------------------------------------------------------------------------

## Troubleshooting

### NFC tag is detected but the app says it is invalid

-   Read the tag with an NFC utility and inspect its NDEF Text record.
-   Confirm the text is exactly the same as `classrooms.nfc_identifier`.
-   Confirm the Android app does not contain a hardcoded classroom
    identifier check.
-   Check the API request body; it should send `classroom_id` containing
    the scanned text.
-   Inspect the backend response and server logs.

### Backend says no valid class session was found

Check all of the following:

-   The classroom exists and `is_active = 1`.
-   The schedule references the correct classroom.
-   The schedule references the intended course.
-   The student is enrolled in that course.
-   A session exists for the schedule.
-   The session status and attendance window satisfy the backend
    validation query.
-   The phone can reach the configured backend URL.

### Android app cannot connect to the backend

-   Confirm the backend is running.
-   Confirm the phone and development computer can communicate.
-   Check the Retrofit `BASE_URL`.
-   If using ADB reverse, run `adb reverse tcp:5000 tcp:5000`.
-   Check Android cleartext-traffic/network-security configuration if
    using HTTP for local development.
-   Use HTTPS for production.

### Teacher dashboard attendance rate is zero

-   Inspect the session statuses and dates.
-   Check whether the dashboard SQL filters only `COMPLETED` sessions
    while sessions remain `SCHEDULED`.
-   Check whether absent students have explicit attendance rows.
-   For absent-by-default reporting, aggregate from eligible sessions
    joined to course enrollments and left-join attendance.
-   Exclude future sessions and apply a consistent rule for sessions
    whose attendance window has not closed.
-   Check the API response in the browser developer console to determine
    whether the backend is returning zero or the frontend is mapping the
    wrong field.

------------------------------------------------------------------------

## Future Improvements

Potential improvements for a production-ready release:

-   Automatically transition past sessions to `COMPLETED` using a
    scheduled backend job.
-   Add a classroom/session administration view and NFC tag management
    workflow.
-   Improve backend error responses to distinguish unknown classroom,
    inactive classroom, no matching schedule, closed attendance window,
    and enrollment failure.
-   Add audit logs for manual attendance changes.
-   Add automated tests for authentication, enrollment validation,
    session windows, duplicate scans, and attendance calculations.
-   Add production OTP delivery through a secure email/SMS provider.
-   Use HTTPS, secure token storage, refresh-token handling, and rate
    limiting.
-   Add database migrations and a documented backup/restore procedure.
-   Add deployment instructions for the backend, MySQL database, teacher
    portal, and Android application.

------------------------------------------------------------------------

## Maintainers and Contribution

For team development:

1.  Create a feature branch for each task.
2.  Avoid committing `.env`, signing keys, passwords, or local machine
    configuration.
3.  Test backend changes against the MySQL schema.
4.  Test Android NFC functionality on a physical NFC-capable device.
5.  Open a pull request for review before merging into the main branch.

------------------------------------------------------------------------

## License

No license was specified in the project details. Add a `LICENSE` file
and update this section before distributing the project publicly.
