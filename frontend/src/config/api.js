const DEFAULT_PROD_API_BASE = "https://mysuru-heat-explorer-api.onrender.com";

const envBase = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

/**
 * Base URL for the deployed FastAPI backend.
 * - Uses VITE_API_BASE_URL when explicitly provided.
 * - Falls back to the deployed Render backend in production builds.
 * - Remains empty during local `vite dev` so Vite's /api proxy handles localhost:8010.
 */
export const API_BASE_URL = envBase || (import.meta.env.PROD ? DEFAULT_PROD_API_BASE : "");

/**
 * Resolve a relative API endpoint path against the configured backend base URL.
 */
export function apiUrl(path) {
  if (!path) return path;
  if (/^https?:\/\//i.test(path)) return path;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return API_BASE_URL ? `${API_BASE_URL}${normalized}` : normalized;
}

/**
 * Safely parse a fetch Response as JSON, rejecting HTML error pages or HTTP errors
 * before calling response.json().
 */
export async function parseJsonResponse(resp, label = "API") {
  const ct = (resp.headers.get("content-type") || "").toLowerCase();
  const isJson = ct.includes("application/json") || ct.includes("+json");

  if (!resp.ok) {
    if (isJson) {
      try {
        const errBody = await resp.json();
        const detail = errBody?.detail || errBody?.message || errBody?.error;
        if (detail) throw new Error(`${label} error (${resp.status}): ${detail}`);
      } catch (e) {
        if (e instanceof Error && e.message.startsWith(`${label} error`)) throw e;
      }
    }
    throw new Error(`${label} error (${resp.status})`);
  }

  if (!isJson) {
    throw new Error(`${label} returned ${ct || "non-JSON"} instead of JSON`);
  }

  return resp.json();
}
