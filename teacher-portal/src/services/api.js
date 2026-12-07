
import axios from "axios";

const api = axios.create({
    baseURL: "http://localhost:5000/api/v1",
    headers: {
        "Content-Type": "application/json"
    }
});

// Attach login token to API requests
api.interceptors.request.use((config) => {
    const token = sessionStorage.getItem("teacherToken");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

export default api;
