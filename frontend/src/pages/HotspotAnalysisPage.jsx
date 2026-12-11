import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Eye, EyeOff, FileDown, Flame, Info, MapPin } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DownloadControls from "../components/DownloadControls";
import HeatMap from "../components/HeatMap";
import { useProjectData } from "../context/DataContext";
import { apiUrl, parseJsonResponse } from "../config/api";

const TOOLTIP_STYLE = {
  backgroundColor: "#291C17",
  borderColor: "#A95732",
  color: "#F5EBDD",
  fontSize: "12px",
  borderRadius: "8px",
};

const THRESHOLD_PRESETS = [40, 43, 45, 48];

export default function HotspotAnalysisPage() {
  const navigate = useNavigate();
  const { summary, boundary } = useProjectData();

  const [mode, setMode] = useState("threshold"); // "threshold" | "percentile"
  const [thresholdVal, setThresholdVal] = useState(43.0);
  const [percentileVal, setPercentileVal] = useState(90);
  const [hotspotOverlay, setHotspotOverlay] = useState(true);
  const [showAreaNames, setShowAreaNames] = useState(true);
  const [areaContext, setAreaContext] = useState(null);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [lstOpacity, setLstOpacity] = useState(0.75);
  const [hotspotStats, setHotspotStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const selectReqRef = useRef(0);

  useEffect(() => {
    fetch(apiUrl("/api/hotspot-context"))
      .then((r) => parseJsonResponse(r, "Hotspot context API"))
      .then((d) => {
        if (d) setAreaContext(d);
      })
      .catch(() => {});
  }, []);

  const handleSelectLocation = async (lat, lon) => {
    const reqId = ++selectReqRef.current;
    try {
      const resp = await fetch(apiUrl(`/api/pixel?lat=${lat}&lon=${lon}`));
      const data = await parseJsonResponse(resp, "Pixel API");
      if (reqId === selectReqRef.current) {
        setSelectedPoint(data);
      }
    } catch {
      // Transient lookup failure ignored; user can click again
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoadingStats(true);
    const val = mode === "threshold" ? thresholdVal : percentileVal;
    const timer = setTimeout(() => {
      fetch(apiUrl(`/api/hotspots?mode=${mode}&value=${encodeURIComponent(val)}`))
        .then((r) => parseJsonResponse(r, "Hotspots API"))
        .then((d) => {
          if (!cancelled && d) setHotspotStats(d);
        })
        .catch(() => {})
        .finally(() => {
          if (!cancelled) setLoadingStats(false);
        });
    }, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [mode, thresholdVal, percentileVal]);

  const activeThreshold = mode === "threshold" ? thresholdVal : (hotspotStats?.threshold_c ?? thresholdVal);

  const precomputed = summary?.lst_summary?.hotspots_precomputed;
  const curveData = precomputed
    ? [
        { cutoff: "40 °C", area_km2: Number(precomputed.gte_40C.area_km2.toFixed(1)), pct: Number(precomputed.gte_40C.pct_of_valid_lst.toFixed(1)) },
        { cutoff: "41 °C", area_km2: Number(precomputed.gte_41C.area_km2.toFixed(1)), pct: Number(precomputed.gte_41C.pct_of_valid_lst.toFixed(1)) },
        { cutoff: "42 °C", area_km2: Number(precomputed.gte_42C.area_km2.toFixed(1)), pct: Number(precomputed.gte_42C.pct_of_valid_lst.toFixed(1)) },
        { cutoff: "43 °C", area_km2: Number(precomputed.gte_43C.area_km2.toFixed(1)), pct: Number(precomputed.gte_43C.pct_of_valid_lst.toFixed(1)) },
        { cutoff: "44 °C", area_km2: Number(precomputed.gte_44C.area_km2.toFixed(1)), pct: Number(precomputed.gte_44C.pct_of_valid_lst.toFixed(1)) },
        { cutoff: "45 °C", area_km2: Number(precomputed.gte_45C.area_km2.toFixed(1)), pct: Number(precomputed.gte_45C.pct_of_valid_lst.toFixed(1)) },
        { cutoff: "46 °C", area_km2: Number(precomputed.gte_46C.area_km2.toFixed(1)), pct: Number(precomputed.gte_46C.pct_of_valid_lst.toFixed(1)) },
        { cutoff: "48 °C", area_km2: Number(precomputed.gte_48C.area_km2.toFixed(1)), pct: Number(precomputed.gte_48C.pct_of_valid_lst.toFixed(1)) },
      ]
    : [];

  const handleDownloadHotspotPdf = async () => {
    if (!hotspotStats) return;
    setPdfLoading(true);
    try {
      const payload = {
        Analysis: "Thermal Hotspot Identification (Derived from mysuru_lst_2024_30m_cog.tif)",
        Mode: hotspotStats.mode === "percentile" ? `Percentile (P${hotspotStats.percentile})` : "Fixed Temperature Threshold",
        "Cutoff Threshold (°C)": hotspotStats.threshold_c,
        "Hotspot Area (km²)": hotspotStats.hotspot_area_km2,
        "Valid LST Coverage (km²)": hotspotStats.valid_area_km2,
        "Share of Valid Study Area (%)": `${hotspotStats.percent_of_study_area}%`,
        "Mean Hotspot LST (°C)": hotspotStats.hotspot_mean_lst_c ?? "Data not available",
        "Max Hotspot LST (°C)": hotspotStats.hotspot_max_lst_c ?? "Data not available",
        "Hotspot Pixels (30 m)": hotspotStats.hotspot_pixels,
      };
      const resp = await fetch(apiUrl("/api/reports/area.pdf"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) return;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `Mysuru_Hotspot_Report_${activeThreshold}C.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setPdfLoading(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-5 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/map")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl panel hover:border-[#E4A46B] hover:bg-[#A95732]/15 text-xs sm:text-sm font-semibold transition-colors"
          >
            <ArrowLeft className="w-4 h-4 text-[#E4A46B]" />
            <span>Back to Map Explorer</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Hotspot Analysis</h1>
        </div>

        <button
          type="button"
          onClick={handleDownloadHotspotPdf}
          disabled={!hotspotStats || pdfLoading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A95732] hover:bg-[#8C4424] disabled:opacity-50 text-[#F5EBDD] text-xs font-semibold transition-colors"
        >
          <FileDown className="w-4 h-4" />
          <span>{pdfLoading ? "Generating PDF..." : "Download Hotspot Report (PDF)"}</span>
        </button>
      </div>

      {/* Scientific Note */}
      <div className="panel-alt px-4 py-2.5 text-xs flex items-start gap-2 border-[#E4A46B]/35">
        <Info className="w-4 h-4 text-[#E4A46B] shrink-0 mt-0.5" />
        <span>
          Hotspots are dynamically derived over valid Landsat 8/9 LST pixels (<strong>6,206.35 km²</strong>{" "}
          mask within the <strong>6,307.30 km²</strong> derived boundary; ~100 m native thermal delivered at 30 m).
        </span>
      </div>

      {/* Interactive Controls Bar */}
      <div className="panel p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center text-xs">
        <div className="lg:col-span-3 flex items-center gap-1 p-1 panel-alt">
          <button
            type="button"
            onClick={() => setMode("threshold")}
            className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors ${
              mode === "threshold" ? "bg-[#A95732] text-[#F5EBDD]" : "text-[var(--text-secondary)]"
            }`}
          >
            Threshold (°C)
          </button>
          <button
            type="button"
            onClick={() => setMode("percentile")}
            className={`flex-1 py-1.5 rounded-lg font-semibold transition-colors ${
              mode === "percentile" ? "bg-[#A95732] text-[#F5EBDD]" : "text-[var(--text-secondary)]"
            }`}
          >
            Percentile (%)
          </button>
        </div>

        <div className="lg:col-span-5 space-y-1.5">
          {mode === "threshold" ? (
            <>
              <div className="flex items-center justify-between">
                <span className="font-semibold">Temperature Cutoff</span>
                <div className="flex items-center gap-1.5">
                  {THRESHOLD_PRESETS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setThresholdVal(p)}
                      className={`px-2 py-0.5 rounded font-semibold ${
                        thresholdVal === p ? "bg-[#A95732] text-[#F5EBDD]" : "panel-alt text-[var(--text-secondary)]"
                      }`}
                    >
                      {p}°C
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={36}
                  max={53}
                  step={0.5}
                  value={thresholdVal}
                  onChange={(e) => setThresholdVal(Number(e.target.value))}
                  aria-label="Hotspot temperature threshold"
                  className="flex-1 accent-[#A95732]"
                />
                <span className="font-bold text-[#E4A46B] w-16 text-right">≥ {thresholdVal.toFixed(1)} °C</span>
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <span className="font-semibold">Percentile Cutoff</span>
                <span className="font-bold text-[#E4A46B]">
                  P{percentileVal} (≥ {activeThreshold} °C)
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={99}
                step={1}
                value={percentileVal}
                onChange={(e) => setPercentileVal(Number(e.target.value))}
                aria-label="Hotspot percentile cutoff"
                className="w-full accent-[#A95732]"
              />
            </>
          )}
        </div>

        <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setHotspotOverlay((v) => !v)}
            className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 border transition-colors ${
              hotspotOverlay ? "bg-[#A95732] border-[#E4A46B] text-[#F5EBDD]" : "panel-alt"
            }`}
          >
            {hotspotOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>Hotspot Overlay</span>
          </button>
          <button
            type="button"
            onClick={() => setShowAreaNames((v) => !v)}
            aria-pressed={showAreaNames}
            className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 border transition-colors ${
              showAreaNames ? "bg-[#A95732] border-[#E4A46B] text-[#F5EBDD]" : "panel-alt"
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Show Area Names</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-[var(--text-secondary)]">LST Opacity</span>
            <input
              type="range"
              min={0.15}
              max={1}
              step={0.05}
              value={lstOpacity}
              onChange={(e) => setLstOpacity(Number(e.target.value))}
              aria-label="LST background opacity"
              className="w-20 accent-[#A95732]"
            />
          </div>
        </div>
      </div>

      {/* Large Interactive Map with LST + Hotspot Overlay + Geographical Area Labels */}
      <HeatMap
        heightClass="h-[440px] sm:h-[500px]"
        activeLayer="lst"
        layerVisible={true}
        opacity={lstOpacity}
        hotspotEnabled={hotspotOverlay}
        hotspotThreshold={activeThreshold}
        boundary={boundary}
        pointA={selectedPoint}
        activeTarget="A"
        onSelectLocation={handleSelectLocation}
        showAreaNames={showAreaNames}
        areaLabelsData={areaContext}
        hotspotPopupMode={true}
      />

      {/* Computed Hotspot Statistics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="panel p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)] flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-[#E4A46B]" /> Hotspot Area
          </div>
          <div className="text-xl font-bold text-[#E4A46B]">
            {hotspotStats ? `${hotspotStats.hotspot_area_km2.toLocaleString()} km²` : loadingStats ? "..." : "Data not available"}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            {hotspotStats ? `${hotspotStats.hotspot_pixels.toLocaleString()} px (30 m)` : ""}
          </div>
        </div>

        <div className="panel p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">Study Area Share</div>
          <div className="text-xl font-bold text-[#E4A46B]">
            {hotspotStats ? `${hotspotStats.percent_of_study_area}%` : "Data not available"}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">of 6,206.35 km² valid LST</div>
        </div>

        <div className="panel p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">Mean Hotspot LST</div>
          <div className="text-xl font-bold">
            {hotspotStats?.hotspot_mean_lst_c != null ? `${hotspotStats.hotspot_mean_lst_c} °C` : "Data not available"}
          </div>
        </div>

        <div className="panel p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">Active Cutoff</div>
          <div className="text-xl font-bold">≥ {activeThreshold} °C</div>
          <div className="text-[11px] text-[var(--text-secondary)]">
            {hotspotStats?.percentile ? `P${hotspotStats.percentile} percentile` : "Temperature threshold"}
          </div>
        </div>

        <div className="panel p-4 space-y-1">
          <div className="text-xs text-[var(--text-secondary)]">Peak LST Inside Mask</div>
          <div className="text-xl font-bold">
            {hotspotStats?.hotspot_max_lst_c != null ? `${hotspotStats.hotspot_max_lst_c} °C` : "Data not available"}
          </div>
          <div className="text-[11px] text-[var(--text-secondary)]">Single-pixel max (30 m)</div>
        </div>
      </div>

      {/* Precomputed Hotspot Area Curve Chart */}
      <div className="panel p-5 space-y-3">
        <h2 className="text-base font-bold">Hotspot Area Across Temperature Thresholds (km²)</h2>
        {curveData.length > 0 ? (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={curveData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
                <XAxis dataKey="cutoff" tick={{ fill: "#D8C5AA", fontSize: 12 }} />
                <YAxis tick={{ fill: "#D8C5AA", fontSize: 12 }} />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(val, _, props) => [`${val.toLocaleString()} km² (${props.payload.pct}%)`, "Hotspot Area"]}
                />
                <Bar dataKey="area_km2" fill="#A95732" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="text-xs text-[var(--text-secondary)]">Data not available</div>
        )}
      </div>

      {/* Downloads */}
      <DownloadControls
        items={[
          {
            label: `Export Hotspot Map PNG (≥ ${activeThreshold} °C)`,
            href: `/api/export-map/hotspots.png?threshold=${encodeURIComponent(activeThreshold)}`,
            kind: "map",
            meta: "Derived raster mask + legend",
          },
          {
            label: `Download Derived Hotspot GeoTIFF (≥ ${activeThreshold} °C)`,
            href: `/api/downloads/hotspot-geotiff?threshold=${encodeURIComponent(activeThreshold)}`,
            kind: "geotiff",
            meta: "EPSG:32643 derived from mysuru_lst_2024_30m_cog.tif",
          },
          {
            label: "Download Source LST COG (30 m, °C)",
            href: "/api/downloads/file/Mysuru_LST_2024_30m_COG.tif",
            kind: "geotiff",
            meta: "Original EPSG:32643 thermal master COG",
          },
        ]}
      />
    </div>
  );
}
