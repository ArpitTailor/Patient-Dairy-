import apiClient from "./apiClient";

export const dashboardAPI = {
  getMetrics: () => apiClient.get("/dashboard/metrics"),
  getAuditLogs: (limit = 50) => apiClient.get(`/dashboard/audit-logs?limit=${limit}`),
};
