
package com.attendance.student.data

import retrofit2.Retrofit
import retrofit2.converter.gson.GsonConverterFactory
import retrofit2.http.Body
import retrofit2.http.POST
import retrofit2.HttpException
import retrofit2.http.GET

// Student login request
data class LoginRequest(
    val enrollment_no: String,
    val password: String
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

// Student information returned by backend
data class StudentUser(
    val id: Int,
    val name: String,
    val enrollment_no: String,
    val role: String
)

data class OtpVerifyResponse(
    val success: Boolean,
    val message: String,
    val token: String?,
    val user: StudentUser?
)

// Login response returned by backend
data class LoginResponse(
    val success: Boolean,
    val message: String,
    val token: String?,
    val user: StudentUser?
)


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

data class AttendanceOverall(
    val total_classes: Int,
    val attended_classes: Int,
    val absent_classes: Int,
    val attendance_percentage: Double,
    val target_percentage: Int
)

data class CourseAttendance(
    val course_id: Int,
    val course_code: String,
    val course_name: String,
    val total_classes: Int,
    val attended_classes: Int,
    val absent_classes: Int,
    val attendance_percentage: Double,
    val target_percentage: Int,
    val classes_to_attend: Int,
    val meets_target: Boolean
)

data class AttendanceSummaryResponse(
    val success: Boolean,
    val overall: AttendanceOverall,
    val courses: List<CourseAttendance>,
    val missed_timings: List<com.google.gson.JsonObject>
)

// API endpoints
interface ApiService {

    @POST("attendance/scan")
    suspend fun markAttendance(
        @retrofit2.http.Header("Authorization") authorization: String,
        @Body request: AttendanceRequest
    ): AttendanceResponse

    @POST("auth/student-login")
    suspend fun studentLogin(
        @Body request: LoginRequest
    ): OtpLoginResponse

    @POST("auth/verify-otp")
    suspend fun verifyStudentOtp(
        @Body request: OtpVerifyRequest
    ): OtpVerifyResponse

    @GET("students/attendance/summary")
    suspend fun getAttendanceSummary(
        @retrofit2.http.Header("Authorization") authorization: String
    ): AttendanceSummaryResponse
}

// Retrofit configuration
object RetrofitClient {

    const val BASE_URL = "http://127.0.0.1:5000/api/v1/"

    val api: ApiService by lazy {
        Retrofit.Builder()
            .baseUrl(BASE_URL)
            .addConverterFactory(GsonConverterFactory.create())
            .build()
            .create(ApiService::class.java)
    }
}
