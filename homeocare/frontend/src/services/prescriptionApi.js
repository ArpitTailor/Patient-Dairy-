import apiClient from "./apiClient";

export const prescriptionAPI = {
  list: (params = {}) => apiClient.get("/prescriptions", { params }),
  get: (id) => apiClient.get(`/prescriptions/${id}`),
  create: (payload) => apiClient.post("/prescriptions", payload),
  update: (id, payload) => apiClient.put(`/prescriptions/${id}`, payload),
  remove: (id) => apiClient.delete(`/prescriptions/${id}`),
  downloadPdf: (id) =>
    apiClient.get(`/prescriptions/${id}/pdf`, { responseType: "blob" }),
};
