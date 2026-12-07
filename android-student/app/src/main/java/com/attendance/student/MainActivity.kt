
package com.attendance.student

import android.nfc.NfcAdapter
import android.content.pm.PackageManager
import com.attendance.student.data.AttendanceRequest
import com.attendance.student.data.AttendanceSummaryResponse
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.runtime.rememberUpdatedState
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import android.app.Activity
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.platform.LocalContext
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.fragment.app.FragmentActivity
import com.attendance.student.data.LoginRequest
import com.attendance.student.data.RetrofitClient
import com.attendance.student.data.StudentUser
import kotlinx.coroutines.launch
import com.attendance.student.data.OtpVerifyRequest

private val Navy = Color(0xFF142B4A)
private val Blue = Color(0xFF2563EB)
private val Background = Color(0xFFF5F7FB)

private lateinit var nfcReader: NfcReader

class MainActivity : androidx.fragment.app.FragmentActivity() {

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        setContent {
            MaterialTheme {
                StudentApp()
            }
        }
    }
}

data class AttendanceRequest(
    val classroom_id: String
)

data class AttendanceRecord(
    val attendance_id: Int,
    val status: String,
    val marked_at: String?,
    val classroom: String?,
    val classroom_id: String?,
    val course: String?
)

data class AttendanceResponse(
    val success: Boolean,
    val message: String,
    val attendance: AttendanceRecord?
)

data class OtpVerifyRequest(
    val enrollment_no: String,
    val otp: String
)

data class OtpLoginResponse(
    val success: Boolean,
    val message: String,
    val otp_required: Boolean = false,
    val demo_otp: String? = null
)

@Composable
fun StudentApp() {
    var studentToken by remember {
        mutableStateOf<String?>(null)
    }

    var student by remember {
        mutableStateOf<StudentUser?>(null)
    }

    if (student == null) {
        LoginScreen(
            onLoginSuccess = { loggedInStudent, token ->
                student = loggedInStudent
                studentToken = token
            }
        )
    } else {
        StudentDashboard(
            student = student!!,
            token = studentToken ?: "",
            onLogout = {
                student = null
                studentToken = null
            }
        )
    }
}


@Composable
fun LoginScreen(
    onLoginSuccess: (StudentUser, String) -> Unit
) {
    var enrollment by remember { mutableStateOf("") }
    var password by remember { mutableStateOf("") }
    var otp by remember { mutableStateOf("") }

    var awaitingOtp by remember { mutableStateOf(false) }
    var demoOtp by remember { mutableStateOf<String?>(null) }

    var error by remember { mutableStateOf("") }
    var loading by remember { mutableStateOf(false) }

    val scope = rememberCoroutineScope()

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Background)
            .padding(24.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center
    ) {

        Icon(
            imageVector = Icons.Default.School,
            contentDescription = null,
            tint = Blue,
            modifier = Modifier.size(65.dp)
        )

        Spacer(modifier = Modifier.height(20.dp))

        Text(
            text = "Student Portal",
            fontSize = 28.sp,
            fontWeight = FontWeight.Bold,
            color = Navy
        )

        Text(
            text = "NFC Smart Attendance System",
            color = Color.Gray,
            fontSize = 14.sp
        )

        Spacer(modifier = Modifier.height(35.dp))

        if (!awaitingOtp) {

            OutlinedTextField(
                value = enrollment,
                onValueChange = { enrollment = it },
                label = { Text("Enrollment Number") },
                leadingIcon = {
                    Icon(Icons.Default.Person, null)
                },
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )

            Spacer(modifier = Modifier.height(15.dp))

            OutlinedTextField(
                value = password,
                onValueChange = { password = it },
                label = { Text("Password") },
                leadingIcon = {
                    Icon(Icons.Default.Lock, null)
                },
                visualTransformation = PasswordVisualTransformation(),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )

        } else {

            Text(
                text = "OTP Verification",
                fontSize = 22.sp,
                fontWeight = FontWeight.Bold,
                color = Navy
            )

            Spacer(modifier = Modifier.height(8.dp))

            Text(
                text = "Enter the six-digit OTP for ${enrollment.trim()}",
                color = Color.Gray
            )

            if (demoOtp != null) {
                Spacer(modifier = Modifier.height(12.dp))

                Text(
                    text = "Development Demo OTP: $demoOtp",
                    color = Blue,
                    fontWeight = FontWeight.Bold,
                    fontSize = 16.sp
                )
            }

            Spacer(modifier = Modifier.height(15.dp))

            OutlinedTextField(
                value = otp,
                onValueChange = {
                    if (it.length <= 6 && it.all { char -> char.isDigit() }) {
                        otp = it
                    }
                },
                label = { Text("Enter OTP") },
                leadingIcon = {
                    Icon(Icons.Default.Lock, null)
                },
                keyboardOptions = KeyboardOptions(
                    keyboardType = KeyboardType.Number
                ),
                modifier = Modifier.fillMaxWidth(),
                singleLine = true
            )
        }

        if (error.isNotEmpty()) {
            Spacer(modifier = Modifier.height(12.dp))

            Text(
                text = error,
                color = Color.Red,
                fontSize = 13.sp
            )
        }

        Spacer(modifier = Modifier.height(25.dp))

        Button(
            onClick = {

                if (!awaitingOtp) {

                    if (enrollment.isBlank() || password.isBlank()) {
                        error = "Please enter all details"
                        return@Button
                    }

                    scope.launch {
                        loading = true
                        error = ""

                        try {
                            val response = RetrofitClient.api.studentLogin(
                                LoginRequest(
                                    enrollment_no = enrollment.trim(),
                                    password = password
                                )
                            )

                            if (response.success && response.otp_required) {
                                awaitingOtp = true
                                demoOtp = response.demo_otp
                                error = ""
                            } else {
                                error = response.message
                            }

                        } catch (e: Exception) {
                            error = "Unable to connect to server. Check your network."
                        } finally {
                            loading = false
                        }
                    }

                } else {

                    if (otp.length != 6) {
                        error = "Please enter a valid six-digit OTP"
                        return@Button
                    }

                    scope.launch {
                        loading = true
                        error = ""

                        try {
                            val response = RetrofitClient.api.verifyStudentOtp(
                                OtpVerifyRequest(
                                    enrollment_no = enrollment.trim(),
                                    otp = otp
                                )
                            )

                            if (
                                response.success &&
                                response.user != null &&
                                !response.token.isNullOrBlank()
                            ) {
                                onLoginSuccess(
                                    response.user,
                                    response.token!!
                                )
                            } else {
                                error = response.message
                            }

                        } catch (e: retrofit2.HttpException) {
                            error = when (e.code()) {
                                401 -> "Incorrect or expired OTP. Please try again."
                                else -> "Verification failed. HTTP ${e.code()}"
                            }
                        } catch (e: Exception) {
                            error = "Unable to connect to server. Check your network."
                        } finally {
                            loading = false
                        }
                    }
                }
            },
            enabled = !loading,
            modifier = Modifier
                .fillMaxWidth()
                .height(52.dp),
            shape = RoundedCornerShape(10.dp),
            colors = ButtonDefaults.buttonColors(
                containerColor = Blue
            )
        ) {

            if (loading) {
                CircularProgressIndicator(
                    modifier = Modifier.size(23.dp),
                    color = Color.White
                )
            } else {
                Text(
                    if (awaitingOtp) "Verify OTP" else "Continue",
                    fontSize = 16.sp
                )
            }
        }

        if (awaitingOtp) {
            TextButton(
                onClick = {
                    awaitingOtp = false
                    otp = ""
                    demoOtp = null
                    error = ""
                },
                enabled = !loading
            ) {
                Text("Back to Login")
            }
        }

        Spacer(modifier = Modifier.height(15.dp))

        Text(
            text = "Secure Student Authentication",
            color = Color.Gray,
            fontSize = 12.sp
        )
    }
}


@Composable
fun StudentDashboard(
    student: StudentUser,
    token: String,
    onLogout: () -> Unit
) {

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Background)
    ) {

        // HEADER

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(Navy)
                .padding(22.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween
        ) {

            Column {
                Text(
                    "Hello, ${student.name}",
                    color = Color.White,
                    fontSize = 21.sp,
                    fontWeight = FontWeight.Bold
                )

                Text(
                    "Welcome to your student portal",
                    color = Color.LightGray,
                    fontSize = 12.sp
                )
            }

            IconButton(onClick = onLogout) {
                Icon(
                    Icons.Default.Logout,
                    contentDescription = "Logout",
                    tint = Color.White
                )
            }
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(20.dp)
        ) {

            Text(
                "Student Information",
                fontSize = 19.sp,
                fontWeight = FontWeight.Bold,
                color = Navy
            )

            Spacer(modifier = Modifier.height(15.dp))

            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(
                    containerColor = Color.White
                )
            ) {

                Column(
                    modifier = Modifier.padding(20.dp)
                ) {

                    Text(
                        "Student Name",
                        color = Color.Gray
                    )

                    Text(
                        student.name,
                        fontWeight = FontWeight.Bold,
                        fontSize = 18.sp
                    )

                    Spacer(modifier = Modifier.height(12.dp))

                    Text(
                        "Enrollment Number",
                        color = Color.Gray
                    )

                    Text(
                        student.enrollment_no,
                        fontWeight = FontWeight.Bold
                    )
                }
            }

            Spacer(modifier = Modifier.height(25.dp))

            StudentAnalyticsSection(token = token)

            Spacer(modifier = Modifier.height(25.dp))

            Card(
                modifier = Modifier.fillMaxWidth(),
                colors = CardDefaults.cardColors(
                    containerColor = Blue
                )
            ) {

                Column(
                    modifier = Modifier.padding(20.dp)
                ) {

                    Text(
                        "Mark Your Attendance",
                        color = Color.White,
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold
                    )

                    Spacer(modifier = Modifier.height(8.dp))

                    Text(
                        "Scan the classroom NFC tag to mark your attendance.",
                        color = Color.White
                    )
                }

            }
                NfcAttendanceSection(token = token)
            }
        }
    }


@Composable
fun NfcAttendanceSection(token: String) {

    val context = LocalContext.current
    val activity = context as? FragmentActivity
    val scope = rememberCoroutineScope()

    var verified by remember { mutableStateOf(false) }
    var scanning by remember { mutableStateOf(false) }
    var submitting by remember { mutableStateOf(false) }
    var attendanceSubmitted by remember { mutableStateOf(false) }

    var classroomId by remember { mutableStateOf("") }
    var verificationExpiresAt by remember { mutableStateOf(0L) }

    var message by remember {
        mutableStateOf("Verify your identity to begin")
    }

    // Keep the latest values available to the NFC callback.
    val latestVerified by rememberUpdatedState(verified)
    val latestToken by rememberUpdatedState(token)

    val reader = remember(activity) {
        activity?.let { currentActivity ->

            NfcReader(
                activity = currentActivity,

                onTagRead = { result ->

                    scanning = false
                    classroomId = result

                    if (!latestVerified) {
                        message = "Verification required"
                    } else if (result != "CLASSROOM_A101") {
                        message = "Invalid classroom tag"
                    } else {

                        message = "Classroom recognized. Submitting attendance..."
                        submitting = true

                        scope.launch {
                            try {

                                val response =
                                    RetrofitClient.api.markAttendance(
                                        authorization = "Bearer $latestToken",
                                        request = AttendanceRequest(
                                            classroom_id = result
                                        )
                                    )

                                if (response.success) {
                                    attendanceSubmitted = true

                                    message =
                                        "Attendance marked successfully! Status: " +
                                                (response.attendance?.status ?: "RECORDED")
                                } else {
                                    message = response.message
                                }

                            } catch (e: retrofit2.HttpException) {

                                val errorMessage = try {
                                    e.response()?.errorBody()?.string()
                                } catch (ignored: Exception) {
                                    null
                                }

                                message = when (e.code()) {
                                    409 -> "Attendance already marked for this class!"
                                    400 -> "Attendance unavailable: ${errorMessage ?: "Check class schedule"}"
                                    401 -> "Session expired. Please log in again."
                                    403 -> "You are not authorized to mark attendance."
                                    else -> "Server error: HTTP ${e.code()}"
                                }

                            } catch (e: Exception) {

                                message = "Connection error: ${e.message}"

                            } finally {
                                submitting = false
                            }
                        }
                    }
                },

                onError = { error ->
                    scanning = false
                    message = error
                }
            )
        }
    }

    // Expire verification after 90 seconds.
    LaunchedEffect(verified, verificationExpiresAt) {

        if (verified) {

            val remaining =
                verificationExpiresAt - System.currentTimeMillis()

            if (remaining > 0) {
                kotlinx.coroutines.delay(remaining)
            }

            if (System.currentTimeMillis() >= verificationExpiresAt) {

                reader?.stopScanning()

                verified = false
                scanning = false
                classroomId = ""

                message = "Verification expired. Please authenticate again."
            }
        }
    }

    // Lock when the app goes into the background.
    DisposableEffect(activity, reader) {

        val observer =
            androidx.lifecycle.LifecycleEventObserver { _, event ->

                if (event == androidx.lifecycle.Lifecycle.Event.ON_STOP) {

                    reader?.stopScanning()

                    verified = false
                    scanning = false
                    classroomId = ""

                    message = "App locked. Please verify again."
                }
            }

        activity?.lifecycle?.addObserver(observer)

        onDispose {
            reader?.stopScanning()
            activity?.lifecycle?.removeObserver(observer)
        }
    }

    Card(
        modifier = Modifier
            .fillMaxWidth()
            .padding(16.dp),
        shape = RoundedCornerShape(16.dp)
    ) {

        Column(
            modifier = Modifier.padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {

            if (!verified) {

                Icon(
                    imageVector = Icons.Default.Fingerprint,
                    contentDescription = null,
                    modifier = Modifier.size(55.dp),
                    tint = MaterialTheme.colorScheme.primary
                )

                Text(
                    "Identity Verification",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )

                Text(message)

                Spacer(modifier = Modifier.height(16.dp))

                Button(
                    onClick = {

                        if (activity == null) {
                            message = "Unable to open biometric authentication"
                        } else {

                            val authenticator =
                                BiometricAuthenticator(
                                    activity = activity,

                                    onSuccess = {

                                        verified = true

                                        verificationExpiresAt =
                                            System.currentTimeMillis() + 90_000L

                                        attendanceSubmitted = false

                                        message =
                                            "Identity verified. You can now scan NFC."
                                    },

                                    onFailure = { error ->
                                        message = error
                                    }
                                )

                            authenticator.authenticate()
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("Verify with Biometrics")
                }

            } else {

                Icon(
                    imageVector = Icons.Default.Nfc,
                    contentDescription = null,
                    modifier = Modifier.size(55.dp),
                    tint = MaterialTheme.colorScheme.primary
                )

                Text(
                    "NFC Attendance",
                    fontSize = 20.sp,
                    fontWeight = FontWeight.Bold
                )

                Text(message)

                Spacer(modifier = Modifier.height(16.dp))

                Button(
                    onClick = {

                        classroomId = ""
                        message = "Hold your phone near the classroom NFC tag"

                        if (reader == null) {
                            message = "NFC is unavailable"
                        } else {
                            scanning = true
                            reader.startScanning()
                        }
                    },
                    enabled = !scanning &&
                            !submitting &&
                            !attendanceSubmitted,
                    modifier = Modifier.fillMaxWidth()
                ) {

                    Text(
                        when {
                            submitting -> "Submitting attendance..."
                            scanning -> "Waiting for NFC..."
                            attendanceSubmitted -> "Attendance Recorded"
                            else -> "Scan Classroom NFC"
                        }
                    )
                }

                if (scanning) {

                    OutlinedButton(
                        onClick = {
                            reader?.stopScanning()
                            scanning = false
                            message = "Scanning cancelled"
                        }
                    ) {
                        Text("Cancel")
                    }
                }

                if (classroomId.isNotBlank()) {
                    Text("Detected: $classroomId")
                }

                Spacer(modifier = Modifier.height(16.dp))

                TextButton(
                    onClick = {

                        reader?.stopScanning()

                        verified = false
                        scanning = false
                        classroomId = ""

                        message = "Verify your identity to begin"
                    }
                ) {
                    Text("Lock Attendance")
                }
            }
        }
    }
}
    @Composable
    fun StudentAnalyticsSection(token: String) {

        var summary by remember {
            mutableStateOf<AttendanceSummaryResponse?>(null)
        }

        var loading by remember {
            mutableStateOf(true)
        }

        var error by remember {
            mutableStateOf("")
        }

        var refreshKey by remember {
            mutableIntStateOf(0)
        }

        LaunchedEffect(token, refreshKey) {

            loading = true
            error = ""

            try {
                val response =
                    RetrofitClient.api.getAttendanceSummary(
                        "Bearer $token"
                    )

                if (response.success) {
                    summary = response
                } else {
                    error = "Unable to load attendance"
                }

            } catch (e: Exception) {
                error = "Could not load attendance. Check your connection."
            } finally {
                loading = false
            }
        }

        Column(
            modifier = Modifier.fillMaxWidth()
        ) {

            Text(
                "Attendance Analytics",
                fontSize = 19.sp,
                fontWeight = FontWeight.Bold,
                color = Navy
            )

            Spacer(modifier = Modifier.height(12.dp))

            if (loading) {

                Card(
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(30.dp),
                        contentAlignment = Alignment.Center
                    ) {
                        CircularProgressIndicator()
                    }
                }

            } else if (error.isNotEmpty()) {

                Card(
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp)
                    ) {
                        Text(error, color = Color.Red)

                        TextButton(
                            onClick = {
                                refreshKey++
                            }
                        ) {
                            Text("Retry")
                        }
                    }
                }

            } else {

                summary?.let { data ->

                    val overall = data.overall

                    // OVERALL ATTENDANCE

                    Card(
                        modifier = Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(
                            containerColor = Color.White
                        )
                    ) {
                        Column(
                            modifier = Modifier.padding(20.dp)
                        ) {

                            Text(
                                "Overall Attendance",
                                color = Color.Gray
                            )

                            Spacer(modifier = Modifier.height(6.dp))

                            Text(
                                "${overall.attendance_percentage.toInt()}%",
                                fontSize = 34.sp,
                                fontWeight = FontWeight.Bold,
                                color = if (
                                    overall.attendance_percentage >=
                                    overall.target_percentage
                                ) Color(0xFF16A34A)
                                else Color(0xFFDC2626)
                            )

                            LinearProgressIndicator(
                                progress = {
                                    (overall.attendance_percentage / 100.0)
                                        .toFloat()
                                        .coerceIn(0f, 1f)
                                },
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(9.dp),
                                color = if (
                                    overall.attendance_percentage >=
                                    overall.target_percentage
                                ) Color(0xFF16A34A)
                                else Color(0xFFDC2626)
                            )

                            Spacer(modifier = Modifier.height(8.dp))

                            Text(
                                "Required attendance: ${overall.target_percentage}%",
                                color = Color.Gray,
                                fontSize = 13.sp
                            )

                            Spacer(modifier = Modifier.height(18.dp))

                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                AttendanceStat(
                                    "Total",
                                    overall.total_classes.toString()
                                )

                                AttendanceStat(
                                    "Attended",
                                    overall.attended_classes.toString()
                                )

                                AttendanceStat(
                                    "Absent",
                                    overall.absent_classes.toString()
                                )
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(20.dp))

                    // COURSE-WISE ATTENDANCE

                    Text(
                        "Course-wise Attendance",
                        fontSize = 18.sp,
                        fontWeight = FontWeight.Bold,
                        color = Navy
                    )

                    Spacer(modifier = Modifier.height(10.dp))

                    if (data.courses.isEmpty()) {

                        Text(
                            "No course attendance available yet.",
                            color = Color.Gray
                        )

                    } else {

                        data.courses.forEach { course ->

                            Card(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(bottom = 12.dp),
                                colors = CardDefaults.cardColors(
                                    containerColor = Color.White
                                )
                            ) {
                                Column(
                                    modifier = Modifier.padding(18.dp)
                                ) {

                                    Text(
                                        course.course_code,
                                        color = Blue,
                                        fontSize = 13.sp,
                                        fontWeight = FontWeight.Bold
                                    )

                                    Text(
                                        course.course_name,
                                        fontSize = 17.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = Navy
                                    )

                                    Spacer(modifier = Modifier.height(10.dp))

                                    Text(
                                        "${course.attendance_percentage.toInt()}%",
                                        fontSize = 27.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = if (course.meets_target)
                                            Color(0xFF16A34A)
                                        else
                                            Color(0xFFDC2626)
                                    )

                                    LinearProgressIndicator(
                                        progress = {
                                            (course.attendance_percentage / 100.0)
                                                .toFloat()
                                                .coerceIn(0f, 1f)
                                        },
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .height(8.dp)
                                    )

                                    Spacer(modifier = Modifier.height(10.dp))

                                    Text(
                                        "Attended: ${course.attended_classes} / ${course.total_classes}",
                                        color = Color.DarkGray
                                    )

                                    Text(
                                        "Absent: ${course.absent_classes}",
                                        color = Color.DarkGray
                                    )

                                    Spacer(modifier = Modifier.height(10.dp))

                                    if (course.meets_target) {

                                        Text(
                                            "You meet the 85% attendance requirement!",
                                            color = Color(0xFF16A34A),
                                            fontWeight = FontWeight.Bold
                                        )

                                    } else {

                                        Text(
                                            "Attend the next ${course.classes_to_attend} classes consecutively to reach ${course.target_percentage}%.",
                                            color = Color(0xFFDC2626),
                                            fontWeight = FontWeight.Bold
                                        )
                                    }
                                }
                            }
                        }
                    }

                    Spacer(modifier = Modifier.height(8.dp))

                    TextButton(
                        onClick = {
                            refreshKey++
                        }
                    ) {
                        Icon(
                            Icons.Default.Refresh,
                            contentDescription = null
                        )
                        Text(" Refresh Attendance")
                    }
                }
            }
        }
    }

    @Composable
    fun AttendanceStat(
        label: String,
        value: String
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Text(
                value,
                fontSize = 21.sp,
                fontWeight = FontWeight.Bold,
                color = Navy
            )

            Text(
                label,
                fontSize = 12.sp,
                color = Color.Gray
            )
        }
    }
