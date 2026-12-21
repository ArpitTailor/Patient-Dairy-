import apiClient from "./apiClient";

export const patientAPI = {
  list: (params = {}) => apiClient.get("/patients", { params }),
  get: (id) => apiClient.get(`/patients/${id}`),
  create: (payload) => apiClient.post("/patients", payload),
  update: (id, payload) => apiClient.put(`/patients/${id}`, payload),
  remove: (id) => apiClient.delete(`/patients/${id}`),
};
