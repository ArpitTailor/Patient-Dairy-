import apiClient from "./apiClient";

export const appointmentAPI = {
  list: (params = {}) => apiClient.get("/appointments", { params }),
  create: (payload) => apiClient.post("/appointments", payload),
  update: (id, payload) => apiClient.put(`/appointments/${id}`, payload),
  remove: (id) => apiClient.delete(`/appointments/${id}`),
};
