import apiClient from "./apiClient";

export const authAPI = {
  register: (payload) => apiClient.post("/auth/register", payload),
  login: (payload) => apiClient.post("/auth/login", payload),
  logout: () => apiClient.post("/auth/logout"),
  getProfile: () => apiClient.get("/auth/profile"),
  updateProfile: (payload) => apiClient.put("/auth/profile", payload),
  changePassword: (payload) => apiClient.put("/auth/change-password", payload),
};
