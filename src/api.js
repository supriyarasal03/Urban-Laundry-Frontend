import axios from "axios";
import { endSession, getToken } from "./auth.js";

// The only place where the API address lives
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "",
  timeout: 15000,
});

// Attach the JWT token to every request
api.interceptors.request.use((config) => {
  const token = getToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the token is expired or invalid, log out and go to the login page
api.interceptors.response.use(
  (res) => res,
  (err) => {
    const isLoginCall = err.config?.url?.includes("/api/auth/login");
    if (!isLoginCall && err.response?.status === 401) {
      endSession("Your session has expired. Please log in again.");
      window.location.assign("/login");
    }
    return Promise.reject(err);
  }
);

export default api;