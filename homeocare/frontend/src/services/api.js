import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api";

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("homeocare_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      const path = window.location.pathname;
      if (path !== "/login" && path !== "/register") {
        localStorage.removeItem("homeocare_token");
        localStorage.removeItem("homeocare_doctor");
        window.dispatchEvent(new Event("homeocare:unauthorized"));
      }
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  register: (payload) => api.post("/auth/register", payload),
  login: (payload) => api.post("/auth/login", payload),
  logout: () => api.post("/auth/logout"),
  getProfile: () => api.get("/auth/profile"),
  updateProfile: (payload) => api.put("/auth/profile", payload),
  changePassword: (payload) => api.put("/auth/change-password", payload),
};

export const dashboardAPI = {
  getMetrics: () => api.get("/dashboard/metrics"),
  getAuditLogs: (limit = 50) => api.get(`/dashboard/audit-logs?limit=${limit}`),
};

export const patientAPI = {
  list: (params = {}) => api.get("/patients", { params }),
  get: (id) => api.get(`/patients/${id}`),
  create: (payload) => api.post("/patients", payload),
  update: (id, payload) => api.put(`/patients/${id}`, payload),
  remove: (id) => api.delete(`/patients/${id}`),
};

export const caseTakingAPI = {
  listByPatient: (patientId) => api.get(`/case-takings/patient/${patientId}`),
  create: (payload) => api.post("/case-takings", payload),
  update: (id, payload) => api.put(`/case-takings/${id}`, payload),
  remove: (id) => api.delete(`/case-takings/${id}`),
};

export const visitAPI = {
  list: (params = {}) => api.get("/visits", { params }),
  listByPatient: (patientId) => api.get(`/visits/patient/${patientId}`),
  create: (payload) => api.post("/visits", payload),
  update: (id, payload) => api.put(`/visits/${id}`, payload),
};

export const prescriptionAPI = {
  list: (params = {}) => api.get("/prescriptions", { params }),
  get: (id) => api.get(`/prescriptions/${id}`),
  create: (payload) => api.post("/prescriptions", payload),
  update: (id, payload) => api.put(`/prescriptions/${id}`, payload),
  remove: (id) => api.delete(`/prescriptions/${id}`),
  downloadPdf: (id) =>
    api.get(`/prescriptions/${id}/pdf`, { responseType: "blob" }),
};

export const medicineAPI = {
  list: (params = {}) => api.get("/medicines", { params }),
  create: (payload) => api.post("/medicines", payload),
  update: (id, payload) => api.put(`/medicines/${id}`, payload),
  remove: (id) => api.delete(`/medicines/${id}`),
};

export const appointmentAPI = {
  list: (params = {}) => api.get("/appointments", { params }),
  create: (payload) => api.post("/appointments", payload),
  update: (id, payload) => api.put(`/appointments/${id}`, payload),
  remove: (id) => api.delete(`/appointments/${id}`),
};

export const extractErrorMessage = (err, fallback = "Something went wrong.") => {
  return (
    err?.response?.data?.error ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
};

export default api;

