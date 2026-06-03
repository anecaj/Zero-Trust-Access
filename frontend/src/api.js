import axios from "axios";

const BASE = import.meta.env.VITE_API_URL || "/api";

const api = axios.create({ baseURL: BASE });

// Attach JWT to every request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("zt_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Auth
export const register  = (d) => api.post("/auth/register", d);
export const login     = (d) => api.post("/auth/login", d);
export const verifyMFA = (d) => api.post("/auth/verify-mfa", d);
export const logout    = ()  => api.post("/auth/logout");
export const getMe     = ()  => api.get("/auth/me");

// TOTP
export const getTOTPSetup  = ()  => api.get("/auth/totp/setup");
export const enableTOTP    = (d) => api.post("/auth/totp/enable", d);

// Resources
export const getResources  = ()   => api.get("/resources");
export const accessResource = (id) => api.get(`/resources/${id}`);

// Admin
export const adminSessions = () => api.get("/admin/sessions");
export const adminAudit    = () => api.get("/admin/audit");
export const adminPolicies = () => api.get("/admin/policies");
export const updatePolicy  = (id, d) => api.post(`/admin/policies/${id}`, d);
