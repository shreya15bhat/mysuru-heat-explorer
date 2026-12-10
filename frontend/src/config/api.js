const rawBase = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

/**
 * Base URL for the deployed FastAPI backend (e.g. https://mysuru-heat-api.onrender.com).
 * Empty locally so Vite's /api dev proxy handles requests seamlessly.
 */
export const API_BASE_URL = rawBase;

/**
 * Resolve a relative API endpoint path against VITE_API_BASE_URL when configured.
 */
export function apiUrl(path) {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}
