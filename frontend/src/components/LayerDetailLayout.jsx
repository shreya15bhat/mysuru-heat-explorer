import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Eye, EyeOff, Info } from "lucide-react";
import DownloadControls from "./DownloadControls";
import HeatMap from "./HeatMap";
import { useProjectData } from "../context/DataContext";
import { apiUrl, parseJsonResponse } from "../config/api";

/**
 * Reusable page layout for all 8 individual layer detail views (/map/layer/:layerId).
 * Keeps navigation clean and displays only metadata, map, statistics, charts,
 * and downloads relevant to the selected layer.
 */
export default function LayerDetailLayout({
  title,
  mapLayerId,
  hasRaster = true,
  defaultLayerVisible = true,
  disablePixelSampling = false,
  badge = null,
  banner = null,
  bannerTone = "info", // "info" | "warning"
  metadata = [],
  stats = [],
  extraHeaderControl = null,
  children = null,
  downloads = [],
}) {
  const navigate = useNavigate();
  const { boundary } = useProjectData();

  const [layerVisible, setLayerVisible] = useState(defaultLayerVisible);
  const [opacity, setOpacity] = useState(0.88);
  const [pointA, setPointA] = useState(null);

  const handleSelectLocation = async (lat, lon) => {
    if (disablePixelSampling) return;
    try {
      const resp = await fetch(apiUrl(`/api/pixel?lat=${lat}&lon=${lon}`));
      const data = await parseJsonResponse(resp, "Pixel API");
      setPointA(data);
    } catch {
      // Transient click error ignored
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Top Bar: Back Button + Clear Layer Title + Visibility/Opacity Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => navigate("/map")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl panel hover:border-[#E4A46B] hover:bg-[#A95732]/15 text-xs sm:text-sm font-semibold transition-colors shrink-0"
          >
            <ArrowLeft className="w-4 h-4 text-[#E4A46B]" />
            <span>Back to Map Explorer</span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight">{title}</h1>
              {badge && (
                <span className="text-[11px] px-2.5 py-0.5 rounded-full font-semibold bg-amber-950/75 text-amber-200 border border-amber-500/45">
                  {badge}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Layer Visibility & Opacity (or custom toggle for SUHI display zones) */}
        <div className="flex flex-wrap items-center gap-2.5">
          {extraHeaderControl}
          {hasRaster && (
            <div className="panel px-3 py-1.5 flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setLayerVisible((v) => !v)}
                className="inline-flex items-center gap-1.5 font-medium hover:text-[#E4A46B] transition-colors"
              >
                {layerVisible ? (
                  <Eye className="w-4 h-4 text-[#E4A46B]" />
                ) : (
                  <EyeOff className="w-4 h-4 text-[var(--text-secondary)]" />
                )}
                <span>{layerVisible ? "Visible" : "Hidden"}</span>
              </button>
              <div className="flex items-center gap-2">
                <span className="text-[var(--text-secondary)]">Opacity</span>
                <input
                  type="range"
                  min={0.15}
                  max={1}
                  step={0.05}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  aria-label="Layer opacity"
                  className="w-20 accent-[#A95732]"
                />
                <span className="w-8 text-right font-semibold">{Math.round(opacity * 100)}%</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Scientific / Caution Notice Banner (shown only when layer-relevant) */}
      {banner && (
        <div
          className={`rounded-xl px-4 py-3 text-xs sm:text-sm flex items-start gap-2.5 border ${
            bannerTone === "warning"
              ? "bg-amber-950/70 border-amber-500/50 text-amber-100"
              : "panel-alt border-[#E4A46B]/40 text-[var(--text-primary)]"
          }`}
        >
          {bannerTone === "warning" ? (
            <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[#E4A46B] shrink-0 mt-0.5" />
          )}
          <div>{banner}</div>
        </div>
      )}

      {/* Large Interactive Map */}
      <HeatMap
        heightClass="h-[420px] sm:h-[480px] lg:h-[520px]"
        activeLayer={mapLayerId}
        layerVisible={hasRaster ? layerVisible : defaultLayerVisible}
        opacity={opacity}
        boundary={boundary}
        pointA={disablePixelSampling ? null : pointA}
        activeTarget="A"
        onSelectLocation={disablePixelSampling ? null : handleSelectLocation}
        showLegend={hasRaster ? layerVisible : defaultLayerVisible}
      />

      {/* Compact Source Metadata Strip */}
      {metadata.length > 0 && (
        <div className="panel p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
          {metadata.map((m) => (
            <div key={m.label} className="space-y-0.5 min-w-0">
              <div className="text-[11px] uppercase tracking-wider text-[var(--text-secondary)]">
                {m.label}
              </div>
              <div className="font-semibold break-words">{m.value || "Data not available"}</div>
            </div>
          ))}
        </div>
      )}

      {/* Layer-Specific Statistics Cards */}
      {stats.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="panel p-4 space-y-1">
              <div className="text-xs text-[var(--text-secondary)]">{s.label}</div>
              <div className="text-lg sm:text-xl font-bold text-[#E4A46B]">
                {s.value ?? "Data not available"}
              </div>
              {s.sub && <div className="text-[11px] text-[var(--text-secondary)]">{s.sub}</div>}
            </div>
          ))}
        </div>
      )}

      {/* Layer-Specific Charts, Tables & Scientific Context */}
      {children}

      {/* Verified Downloads */}
      <DownloadControls items={downloads} />
    </div>
  );
}
