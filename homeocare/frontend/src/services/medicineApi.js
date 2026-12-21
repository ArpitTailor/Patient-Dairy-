import apiClient from "./apiClient";

export const medicineAPI = {
  list: (params = {}) => apiClient.get("/medicines", { params }),
  create: (payload) => apiClient.post("/medicines", payload),
  update: (id, payload) => apiClient.put(`/medicines/${id}`, payload),
  remove: (id) => apiClient.delete(`/medicines/${id}`),
};
