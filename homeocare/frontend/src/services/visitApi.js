import apiClient from "./apiClient";

export const visitAPI = {
  list: (params = {}) => apiClient.get("/visits", { params }),
  listByPatient: (patientId) => apiClient.get(`/visits/patient/${patientId}`),
  create: (payload) => apiClient.post("/visits", payload),
  update: (id, payload) => apiClient.put(`/visits/${id}`, payload),
};
