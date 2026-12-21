import apiClient from "./apiClient";

export const caseTakingAPI = {
  listByPatient: (patientId) => apiClient.get(`/case-takings/patient/${patientId}`),
  create: (payload) => apiClient.post("/case-takings", payload),
  update: (id, payload) => apiClient.put(`/case-takings/${id}`, payload),
  remove: (id) => apiClient.delete(`/case-takings/${id}`),
};
