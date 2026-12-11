import React, { createContext, useContext, useEffect, useState } from "react";
import { apiUrl, parseJsonResponse } from "../config/api";

const DataContext = createContext(null);

async function fetchWithRetry(url, attempts = 3, delayMs = 700) {
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const resp = await fetch(url);
      if (resp.ok) return resp;
      if (resp.status < 500) return resp;
      lastErr = new Error(`API error (${resp.status})`);
    } catch (err) {
      lastErr = err;
    }
    if (i < attempts - 1) {
      await new Promise((res) => setTimeout(res, delayMs));
    }
  }
  throw lastErr || new Error("Request failed");
}

export function DataProvider({ children }) {
  const [summary, setSummary] = useState(null);
  const [dataSources, setDataSources] = useState(null);
  const [boundary, setBoundary] = useState(null);
  const [zones, setZones] = useState(null);
  const [downloads, setDownloads] = useState([]);
  const [downloadsError, setDownloadsError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    setDownloadsError(null);
    try {
      const [sumRes, bndRes, znRes, dlRes] = await Promise.all([
        fetchWithRetry(apiUrl("/api/summary")),
        fetchWithRetry(apiUrl("/api/boundary")),
        fetchWithRetry(apiUrl("/api/zones")),
        fetchWithRetry(apiUrl("/api/downloads/list")),
      ]);
      const sumJson = await parseJsonResponse(sumRes, "Summary API");
      setSummary(sumJson.data);
      setDataSources(sumJson.data_sources);
      if (bndRes.ok) {
        try {
          setBoundary(await parseJsonResponse(bndRes, "Boundary API"));
        } catch {
          // Boundary optional if malformed
        }
      }
      if (znRes.ok) {
        try {
          setZones(await parseJsonResponse(znRes, "Zones API"));
        } catch {
          // Zones optional if malformed
        }
      }
      try {
        const dlJson = await parseJsonResponse(dlRes, "Downloads API");
        const verified = (dlJson.items || []).filter(
          (item) => item && item.filename && item.url && Number(item.size_bytes) > 0
        );
        setDownloads(verified);
      } catch (dlErr) {
        setDownloadsError(dlErr.message || `Downloads unavailable (${dlRes.status})`);
      }
    } catch (err) {
      setError(err.message || "Unable to reach data service");
      setDownloadsError(err.message || "Downloads unavailable");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  return (
    <DataContext.Provider
      value={{
        summary,
        dataSources,
        boundary,
        zones,
        downloads,
        downloadsError,
        loading,
        error,
        retry: fetchAll,
      }}
    >
      {children}
    </DataContext.Provider>
  );
}

export function useProjectData() {
  return useContext(DataContext);
}
