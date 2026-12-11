import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Download, Loader2, MapPin, Search, Trash2, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import HeatMap from "../components/HeatMap";
import { useProjectData } from "../context/DataContext";
import { apiUrl, parseJsonResponse } from "../config/api";

const TOOLTIP_STYLE = {
  backgroundColor: "#291C17",
  borderColor: "#A95732",
  color: "#F5EBDD",
  fontSize: "13px",
  borderRadius: "8px",
};

const COORD_INPUT_RE = /^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$/;

function fmtVal(v, decimals = 2, suffix = "") {
  if (v === null || v === undefined || Number.isNaN(v)) return "Data not available";
  return `${Number(v).toFixed(decimals)}${suffix}`;
}

function LocationSearchCard({
  target,
  label,
  accentClass,
  borderAccent,
  query,
  setQuery,
  point,
  activeTarget,
  setActiveTarget,
  loadingSample,
  onSamplePoint,
  onClear,
  onError,
}) {
  const wrapRef = useRef(null);
  const inputRef = useRef(null);
  const cacheRef = useRef(new Map());
  const userTypedRef = useRef(false);

  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [notice, setNotice] = useState(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (!userTypedRef.current) {
      setResults([]);
      setOpen(false);
      setActiveIdx(-1);
      setNotice(null);
      setSearching(false);
      return;
    }
    userTypedRef.current = false;
    if (trimmed.length < 2 || COORD_INPUT_RE.test(trimmed)) {
      setResults([]);
      setOpen(false);
      setActiveIdx(-1);
      setNotice(null);
      setSearching(false);
      return;
    }

    const key = trimmed.toLowerCase();
    if (cacheRef.current.has(key)) {
      const cached = cacheRef.current.get(key);
      setResults(cached);
      setActiveIdx(cached.length > 0 ? 0 : -1);
      setOpen(true);
      setNotice(cached.length === 0 ? "No matching places found" : null);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setNotice(null);
      try {
        const resp = await fetch(apiUrl(`/api/geocode?q=${encodeURIComponent(trimmed)}&fast=1`), {
          signal: controller.signal,
        });
        const json = await parseJsonResponse(resp, "Geocode API");
        const items = json.results || [];
        if (cacheRef.current.size > 100) cacheRef.current.clear();
        cacheRef.current.set(key, items);
        setResults(items);
        setActiveIdx(items.length > 0 ? 0 : -1);
        setOpen(true);
        if (items.length === 0) setNotice("No matching places found");
      } catch (err) {
        if (err?.name !== "AbortError") setResults([]);
      } finally {
        if (!controller.signal.aborted) setSearching(false);
      }
    }, 90);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    const onOutside = (ev) => {
      if (wrapRef.current && !wrapRef.current.contains(ev.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, []);

  const choosePlace = async (place) => {
    if (!place) return;
    userTypedRef.current = false;
    setQuery(place.name);
    setResults([]);
    setOpen(false);
    setActiveIdx(-1);
    setNotice(null);

    let resolved = place;
    if (
      (resolved.lat === null || resolved.lat === undefined || resolved.lon === null || resolved.lon === undefined) &&
      resolved.magicKey
    ) {
      setSearching(true);
      try {
        const resp = await fetch(
          apiUrl(`/api/geocode/resolve?magic_key=${encodeURIComponent(resolved.magicKey)}&text=${encodeURIComponent(
            resolved.rawText || resolved.name
          )}`)
        );
        try {
          const json = await parseJsonResponse(resp, "Geocode resolve API");
          if (json?.result) resolved = json.result;
        } catch {
          // Ignore transient resolution error
        }
      } finally {
        setSearching(false);
      }
    }

    if (resolved.lat !== null && resolved.lat !== undefined && resolved.lon !== null && resolved.lon !== undefined) {
      onSamplePoint(target, resolved.lat, resolved.lon, { zoomTo: true, preferredName: resolved.name });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;

    const m = COORD_INPUT_RE.exec(trimmed);
    if (m) {
      const lat = Number(m[1]);
      const lon = Number(m[2]);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
        onError(`${label}: invalid latitude or longitude range.`);
        return;
      }
      setOpen(false);
      onSamplePoint(target, lat, lon, { zoomTo: true });
      return;
    }

    if (open && results.length > 0 && activeIdx >= 0 && results[activeIdx]) {
      await choosePlace(results[activeIdx]);
      return;
    }

    setSearching(true);
    setNotice(null);
    try {
      const resp = await fetch(apiUrl(`/api/geocode?q=${encodeURIComponent(trimmed)}`));
      const json = await parseJsonResponse(resp, "Geocode API");
      const items = json.results || [];
      setResults(items);
      if (items.length === 1) {
        await choosePlace(items[0]);
      } else if (items.length > 1) {
        setActiveIdx(0);
        setOpen(true);
      } else {
        setOpen(true);
        setNotice("No matching places found");
      }
    } catch {
      setOpen(true);
      setNotice("Unable to search locations right now");
    } finally {
      setSearching(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Escape") {
      setOpen(false);
      setActiveIdx(-1);
      return;
    }
    if (!open && results.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setOpen(true);
    }
    if (!results.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (prev + 1) % results.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => (prev <= 0 ? results.length - 1 : prev - 1));
    } else if (e.key === "Enter" && open && activeIdx >= 0 && results[activeIdx]) {
      e.preventDefault();
      choosePlace(results[activeIdx]);
    }
  };

  const handleClear = () => {
    suppressRef.current = true;
    setQuery("");
    setResults([]);
    setOpen(false);
    setActiveIdx(-1);
    setNotice(null);
    onClear();
    inputRef.current?.focus();
  };

  return (
    <div className={`panel p-4 sm:p-5 space-y-3 border ${borderAccent}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`font-bold text-base sm:text-lg flex items-center gap-2 ${accentClass}`}>
          <MapPin className="w-5 h-5 shrink-0" />
          <span>{label}</span>
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTarget(target)}
            className={`px-3 py-1.5 rounded-lg text-xs sm:text-sm font-semibold border transition-colors ${
              activeTarget === target
                ? "bg-[#A95732] border-[#E4A46B] text-[#F5EBDD]"
                : "panel-alt hover:border-[#E4A46B]"
            }`}
          >
            {activeTarget === target ? `Active Click (${target})` : `Select ${target} on Map`}
          </button>
          {(point || query) && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={`Clear ${label}`}
              className="p-2 rounded-lg panel-alt hover:border-red-400 text-[var(--text-secondary)] hover:text-white transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Prominent External Search Bar with Live Autocomplete */}
      <div ref={wrapRef} className="relative">
        <form
          onSubmit={handleSubmit}
          role="search"
          style={{ backgroundColor: "rgba(9, 17, 34, 0.96)" }}
          className="flex items-center rounded-2xl border border-[#E9711A]/55 focus-within:border-[#FF963D] focus-within:ring-2 focus-within:ring-[#E9711A]/35 p-1.5 pl-4 gap-2 shadow-md transition-all"
        >
          <Search className="w-5 h-5 text-[#FF963D] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              userTypedRef.current = true;
              setQuery(e.target.value);
            }}
            onFocus={() => {
              if (results.length > 0 || notice) setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder={`Search place or lat, lon for ${label}...`}
            aria-label={`${label} coordinates`}
            aria-autocomplete="list"
            aria-expanded={open}
            className="flex-1 min-w-[120px] bg-transparent text-base font-medium text-white placeholder:text-slate-300/75 focus:outline-none py-2"
          />
          {query.length > 0 && (
            <button
              type="button"
              onClick={handleClear}
              aria-label={`Clear ${label} input`}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="submit"
            disabled={loadingSample}
            className="inline-flex items-center justify-center gap-1.5 px-4 sm:px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#F28029] to-[#D45A0D] hover:from-[#FF903B] hover:to-[#E26515] text-white font-semibold text-sm sm:text-base shadow shrink-0 transition-all"
          >
            {searching || loadingSample ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Search className="w-4 h-4" />
            )}
            <span>Search</span>
          </button>
        </form>

        {open && (results.length > 0 || notice) && (
          <div
            role="listbox"
            aria-label={`${label} suggestions`}
            style={{ backgroundColor: "rgba(9, 17, 34, 0.98)" }}
            className="absolute left-0 right-0 top-full mt-2 z-[700] rounded-2xl border border-[#E9711A]/55 shadow-[0_22px_52px_rgba(0,0,0,0.88)] overflow-hidden max-h-72 overflow-y-auto divide-y divide-white/10"
          >
            {results.length > 0 ? (
              results.map((r, i) => {
                const isAct = i === activeIdx;
                return (
                  <button
                    key={`${r.name}-${r.lat}-${r.lon}-${i}`}
                    role="option"
                    aria-selected={isAct}
                    type="button"
                    onMouseEnter={() => setActiveIdx(i)}
                    onClick={() => choosePlace(r)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                      isAct ? "bg-[#E9711A]/25 border-l-4 border-[#F28029]" : "hover:bg-[#E9711A]/15"
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-base font-semibold text-white truncate">{r.name}</div>
                      <div className="text-xs text-slate-300 truncate">{r.subtitle || r.source}</div>
                    </div>
                    {r.category && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#E9711A]/20 border border-[#E9711A]/40 text-[#FFAA5C] text-xs font-semibold shrink-0">
                        {r.category}
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="px-4 py-3 text-sm text-slate-300">{notice}</div>
            )}
          </div>
        )}
      </div>

      {/* Selected Location Summary Readout */}
      {point ? (
        <div className="panel-alt px-3.5 py-2.5 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
          <div className="min-w-0">
            <div className="font-bold text-[var(--text-primary)] truncate">
              {point.area_name || `Selected ${label}`}
            </div>
            <div className="font-mono text-xs text-[var(--text-secondary)]">
              {point.lat}, {point.lon}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {point.has_data ? (
              <>
                <span className="px-2.5 py-1 rounded-lg bg-[#A95732]/25 text-[#E4A46B] font-bold">
                  {fmtVal(point.lst_c, 2, " °C")}
                </span>
                <span className="px-2.5 py-1 rounded-lg panel font-semibold">{point.land_cover}</span>
              </>
            ) : (
              <span className="px-2.5 py-1 rounded-lg panel text-[var(--text-secondary)]">Data not available</span>
            )}
          </div>
        </div>
      ) : (
        <div className="text-xs sm:text-sm text-[var(--text-secondary)] px-1">
          Search a town, landmark, or enter coordinates — or click directly on the map.
        </div>
      )}
    </div>
  );
}

export default function CompareLocationsPage() {
  const navigate = useNavigate();
  const { boundary } = useProjectData();

  const [mapLayer, setMapLayer] = useState("lst");
  const [activeTarget, setActiveTarget] = useState("A");
  const [pointA, setPointA] = useState(null);
  const [pointB, setPointB] = useState(null);
  const [coordA, setCoordA] = useState("");
  const [coordB, setCoordB] = useState("");
  const [inputErr, setInputErr] = useState(null);
  const [loadingTarget, setLoadingTarget] = useState(null);
  const [focusView, setFocusView] = useState(null);

  const sampleCoordinate = async (target, lat, lon, opts = {}) => {
    setLoadingTarget(target);
    setInputErr(null);
    if (opts.zoomTo) {
      setFocusView({ lat, lon, zoom: 13, sourceId: `ext-${Date.now()}` });
    }
    try {
      const resp = await fetch(apiUrl(`/api/pixel?lat=${lat}&lon=${lon}`));
      const data = await parseJsonResponse(resp, "Pixel API");
      if (opts.preferredName && !data.area_name) {
        data.area_name = opts.preferredName;
      }
      if (target === "A") {
        setPointA(data);
        setCoordA(data.area_name ? `${data.area_name} (${data.lat}, ${data.lon})` : `${data.lat}, ${data.lon}`);
        if (!pointB) setActiveTarget("B");
      } else {
        setPointB(data);
        setCoordB(data.area_name ? `${data.area_name} (${data.lat}, ${data.lon})` : `${data.lat}, ${data.lon}`);
      }
    } catch (err) {
      setInputErr(err.message || "Failed to sample location");
    } finally {
      setLoadingTarget(null);
    }
  };

  const deltaLst =
    pointA?.lst_c !== null &&
    pointA?.lst_c !== undefined &&
    pointB?.lst_c !== null &&
    pointB?.lst_c !== undefined
      ? Number((pointA.lst_c - pointB.lst_c).toFixed(2))
      : null;

  const lstChartData =
    pointA || pointB
      ? [
          {
            metric: "LST (°C)",
            "Location A": pointA?.lst_c ?? null,
            "Location B": pointB?.lst_c ?? null,
          },
        ]
      : [];

  const idxChartData =
    pointA || pointB
      ? [
          { metric: "NDVI", "Location A": pointA?.ndvi ?? null, "Location B": pointB?.ndvi ?? null },
          { metric: "NDBI", "Location A": pointA?.ndbi ?? null, "Location B": pointB?.ndbi ?? null },
          { metric: "NDWI", "Location A": pointA?.ndwi ?? null, "Location B": pointB?.ndwi ?? null },
        ]
      : [];

  const downloadCsv = () => {
    const rows = [
      ["Metric", "Location A", "Location B"],
      ["Area / Locality", pointA?.area_name ?? "Data not available", pointB?.area_name ?? "Data not available"],
      ["Latitude", pointA?.lat ?? "Data not available", pointB?.lat ?? "Data not available"],
      ["Longitude", pointA?.lon ?? "Data not available", pointB?.lon ?? "Data not available"],
      ["UTM Easting (EPSG:32643)", pointA?.utm_x ?? "Data not available", pointB?.utm_x ?? "Data not available"],
      ["UTM Northing (EPSG:32643)", pointA?.utm_y ?? "Data not available", pointB?.utm_y ?? "Data not available"],
      [
        "Land Cover (10 m)",
        pointA?.land_cover && pointA.land_cover !== "No data" ? pointA.land_cover : "Data not available",
        pointB?.land_cover && pointB.land_cover !== "No data" ? pointB.land_cover : "Data not available",
      ],
      ["LST (30 m, °C)", pointA?.lst_c ?? "Data not available", pointB?.lst_c ?? "Data not available"],
      ["NDVI (10 m)", pointA?.ndvi ?? "Data not available", pointB?.ndvi ?? "Data not available"],
      ["NDBI (10 m)", pointA?.ndbi ?? "Data not available", pointB?.ndbi ?? "Data not available"],
      ["NDWI (10 m)", pointA?.ndwi ?? "Data not available", pointB?.ndwi ?? "Data not available"],
      ["Elevation (SRTM 30 m)", pointA?.elevation_m ?? "Data not available", pointB?.elevation_m ?? "Data not available"],
      [
        "Urban / Rural Zone",
        pointA?.has_data && pointA?.zone ? pointA.zone : "Data not available",
        pointB?.has_data && pointB?.zone ? pointB.zone : "Data not available",
      ],
      ["ΔLST (A − B, °C)", deltaLst ?? "Data not available", ""],
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Mysuru_Location_Comparison.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full px-3 sm:px-5 lg:px-7 py-4 sm:py-5 space-y-5">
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Compare Locations</h1>
        </div>

        {/* Map Reference Layer Switcher */}
        <div className="panel p-1 flex items-center gap-1 text-xs sm:text-sm">
          {[
            { id: "lst", label: "LST" },
            { id: "landcover", label: "Land Cover" },
            { id: "satellite", label: "Satellite" },
          ].map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setMapLayer(l.id)}
              className={`px-3.5 py-1.5 rounded-lg font-semibold transition-colors ${
                mapLayer === l.id
                  ? "bg-[#A95732] text-[#F5EBDD]"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              }`}
            >
              {l.label}
            </button>
          ))}
        </div>
      </div>

      {/* Two Prominent External Search Bars Above & Outside the Map */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <LocationSearchCard
          target="A"
          label="Location A"
          accentClass="text-[#E4A46B]"
          borderAccent={activeTarget === "A" ? "border-[#E4A46B]/70" : "border-[var(--border-panel)]"}
          query={coordA}
          setQuery={setCoordA}
          point={pointA}
          activeTarget={activeTarget}
          setActiveTarget={setActiveTarget}
          loadingSample={loadingTarget === "A"}
          onSamplePoint={sampleCoordinate}
          onClear={() => {
            setPointA(null);
            setCoordA("");
          }}
          onError={setInputErr}
        />

        <LocationSearchCard
          target="B"
          label="Location B"
          accentClass="text-sky-400"
          borderAccent={activeTarget === "B" ? "border-sky-400/70" : "border-[var(--border-panel)]"}
          query={coordB}
          setQuery={setCoordB}
          point={pointB}
          activeTarget={activeTarget}
          setActiveTarget={setActiveTarget}
          loadingSample={loadingTarget === "B"}
          onSamplePoint={sampleCoordinate}
          onClear={() => {
            setPointB(null);
            setCoordB("");
          }}
          onError={setInputErr}
        />
      </div>

      {inputErr && (
        <div className="rounded-xl px-4 py-3 text-sm bg-amber-950/70 border border-amber-500/45 text-amber-100">
          {inputErr}
        </div>
      )}

      {/* Clean Map Without Internal Search Bar (Map Click Supported) */}
      <HeatMap
        heightClass="h-[460px] sm:h-[560px] xl:h-[620px]"
        activeLayer={mapLayer}
        layerVisible={true}
        opacity={0.86}
        boundary={boundary}
        pointA={pointA}
        pointB={pointB}
        activeTarget={activeTarget}
        syncView={focusView}
        showSearch={false}
        largeBasemapToggle={true}
        onSelectLocation={(lat, lon) => sampleCoordinate(activeTarget, lat, lon)}
      />

      {/* Large Surface Temperature Difference Highlight Card */}
      <div className="panel p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Surface Temperature Difference (ΔLST = Location A − Location B)
          </div>
          <div className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-[#E4A46B]">
            {deltaLst !== null
              ? `${deltaLst > 0 ? `+${deltaLst.toFixed(2)}` : deltaLst.toFixed(2)} °C`
              : "Data not available"}
          </div>
        </div>

        {(pointA || pointB) && (
          <button
            type="button"
            onClick={downloadCsv}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#A95732] hover:bg-[#8C4424] text-[#F5EBDD] text-sm font-semibold shadow transition-colors"
          >
            <Download className="w-4 h-4" />
            <span>Download Comparison CSV</span>
          </button>
        )}
      </div>

      {/* Prominent Comparison Table & Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="panel p-5 sm:p-6 lg:col-span-6 overflow-x-auto space-y-4">
          <h2 className="text-lg sm:text-xl font-bold">Location Comparison Table</h2>
          <table className="w-full text-sm sm:text-base text-left">
            <thead className="text-[var(--text-secondary)] border-b border-[var(--border-panel)]">
              <tr>
                <th className="py-2.5 pr-4 font-semibold">Metric</th>
                <th className="py-2.5 pr-4 font-bold text-[#E4A46B]">Location A</th>
                <th className="py-2.5 font-bold text-sky-400">Location B</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-panel)]">
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">Area / Locality</td>
                <td className="py-2.5 pr-4 font-bold">{pointA?.area_name || "Data not available"}</td>
                <td className="py-2.5 font-bold">{pointB?.area_name || "Data not available"}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">Coordinates (Lat, Lon)</td>
                <td className="py-2.5 pr-4 font-mono text-sm font-semibold">
                  {pointA ? `${pointA.lat}, ${pointA.lon}` : "Data not available"}
                </td>
                <td className="py-2.5 font-mono text-sm font-semibold">
                  {pointB ? `${pointB.lat}, ${pointB.lon}` : "Data not available"}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">UTM Zone 43N (m)</td>
                <td className="py-2.5 pr-4 font-mono text-sm">
                  {pointA ? `${Math.round(pointA.utm_x)}, ${Math.round(pointA.utm_y)}` : "Data not available"}
                </td>
                <td className="py-2.5 font-mono text-sm">
                  {pointB ? `${Math.round(pointB.utm_x)}, ${Math.round(pointB.utm_y)}` : "Data not available"}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">Land Cover (10 m)</td>
                <td className="py-2.5 pr-4 font-bold">
                  {pointA?.land_cover && pointA.land_cover !== "No data" ? pointA.land_cover : "Data not available"}
                </td>
                <td className="py-2.5 font-bold">
                  {pointB?.land_cover && pointB.land_cover !== "No data" ? pointB.land_cover : "Data not available"}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">LST (30 m, °C)</td>
                <td className="py-2.5 pr-4 text-lg font-extrabold text-[#E4A46B]">
                  {fmtVal(pointA?.lst_c, 2, " °C")}
                </td>
                <td className="py-2.5 text-lg font-extrabold text-sky-400">
                  {fmtVal(pointB?.lst_c, 2, " °C")}
                </td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">NDVI (10 m)</td>
                <td className="py-2.5 pr-4 font-mono font-semibold">{fmtVal(pointA?.ndvi, 4)}</td>
                <td className="py-2.5 font-mono font-semibold">{fmtVal(pointB?.ndvi, 4)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">NDBI (10 m)</td>
                <td className="py-2.5 pr-4 font-mono font-semibold">{fmtVal(pointA?.ndbi, 4)}</td>
                <td className="py-2.5 font-mono font-semibold">{fmtVal(pointB?.ndbi, 4)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">NDWI (10 m)</td>
                <td className="py-2.5 pr-4 font-mono font-semibold">{fmtVal(pointA?.ndwi, 4)}</td>
                <td className="py-2.5 font-mono font-semibold">{fmtVal(pointB?.ndwi, 4)}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">Elevation (SRTM 30 m)</td>
                <td className="py-2.5 pr-4 font-semibold">{fmtVal(pointA?.elevation_m, 1, " m")}</td>
                <td className="py-2.5 font-semibold">{fmtVal(pointB?.elevation_m, 1, " m")}</td>
              </tr>
              <tr>
                <td className="py-2.5 pr-4 text-[var(--text-secondary)]">Urban / Rural Zone</td>
                <td className="py-2.5 pr-4 text-sm font-semibold">
                  {pointA?.has_data && pointA?.zone ? pointA.zone : "Data not available"}
                </td>
                <td className="py-2.5 text-sm font-semibold">
                  {pointB?.has_data && pointB?.zone ? pointB.zone : "Data not available"}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="panel p-5 sm:p-6 lg:col-span-6 space-y-4">
          <h2 className="text-lg sm:text-xl font-bold">Visual Comparison Charts</h2>
          {!pointA && !pointB ? (
            <div className="h-64 flex items-center justify-center text-sm text-[var(--text-secondary)]">
              Search, enter coordinates, or click the map for Location A and Location B to view charts.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="h-64 lg:h-72">
                <div className="text-sm font-semibold text-[var(--text-secondary)] mb-1">LST (°C)</div>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={lstChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
                    <XAxis dataKey="metric" tick={{ fill: "#D8C5AA", fontSize: 12 }} />
                    <YAxis domain={[20, 60]} tick={{ fill: "#D8C5AA", fontSize: 12 }} unit="°" />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="Location A" fill="#A95732" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Location B" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>

              <div className="h-64 lg:h-72">
                <div className="text-sm font-semibold text-[var(--text-secondary)] mb-1">Spectral Indices</div>
                <ResponsiveContainer width="100%" height="90%">
                  <BarChart data={idxChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
                    <XAxis dataKey="metric" tick={{ fill: "#D8C5AA", fontSize: 12 }} />
                    <YAxis domain={[-1, 1]} tick={{ fill: "#D8C5AA", fontSize: 12 }} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: "12px" }} />
                    <Bar dataKey="Location A" fill="#E4A46B" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Location B" fill="#38BDF8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
