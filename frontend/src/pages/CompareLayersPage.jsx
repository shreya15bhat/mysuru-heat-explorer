import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Columns, Eye, EyeOff, Info, Layers } from "lucide-react";
import HeatMap from "../components/HeatMap";
import { MAP_LAYERS } from "../components/LayerMeta";
import MapLegend from "../components/MapLegend";
import { useProjectData } from "../context/DataContext";

export default function CompareLayersPage() {
  const navigate = useNavigate();
  const { boundary } = useProjectData();

  const [mode, setMode] = useState("side-by-side"); // "side-by-side" | "swipe"
  const [leftLayer, setLeftLayer] = useState("satellite");
  const [rightLayer, setRightLayer] = useState("landcover");
  const [leftVisible, setLeftVisible] = useState(true);
  const [rightVisible, setRightVisible] = useState(true);
  const [leftOpacity, setLeftOpacity] = useState(0.9);
  const [rightOpacity, setRightOpacity] = useState(0.88);
  const [sharedView, setSharedView] = useState(null);

  const leftMeta = MAP_LAYERS.find((l) => l.id === leftLayer) || MAP_LAYERS[0];
  const rightMeta = MAP_LAYERS.find((l) => l.id === rightLayer) || MAP_LAYERS[1];

  return (
    <div className="w-full px-3 sm:px-5 lg:px-7 py-4 sm:py-5 space-y-4">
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight">Compare Layers</h1>
        </div>

        {/* Comparison Mode Switch */}
        <div className="panel p-1 flex items-center gap-1 text-xs">
          <button
            type="button"
            onClick={() => setMode("side-by-side")}
            className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 transition-colors ${
              mode === "side-by-side"
                ? "bg-[#A95732] text-[#F5EBDD]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Side-by-Side</span>
          </button>
          <button
            type="button"
            onClick={() => setMode("swipe")}
            className={`px-3 py-1.5 rounded-lg font-semibold inline-flex items-center gap-1.5 transition-colors ${
              mode === "swipe"
                ? "bg-[#A95732] text-[#F5EBDD]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            }`}
          >
            <Columns className="w-3.5 h-3.5" />
            <span>Swipe Slider</span>
          </button>
        </div>
      </div>

      {/* Layer Alignment & Resampling Provenance Banner */}
      <div className="panel-alt px-4 py-2.5 text-xs flex items-start gap-2 border-[#E4A46B]/35">
        <Info className="w-4 h-4 text-[#E4A46B] shrink-0 mt-0.5" />
        <span>
          Native rasters remain aligned in <strong>EPSG:32643</strong> and are reprojected to{" "}
          <strong>EPSG:3857</strong> only for display tiles using nearest-neighbour resampling (Land Cover,
          Zones) and bilinear resampling (Satellite, LST, NDVI, NDBI, NDWI).
          {(leftLayer === "zones" || rightLayer === "zones") && (
            <strong className="text-amber-300">
              {" "}
              Urban and Rural Zones: Approximate Reconstruction — Display Only.
            </strong>
          )}
        </span>
      </div>

      {/* Independent Controls for Left & Right Layers */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {[
          {
            side: "Left Layer",
            layerId: leftLayer,
            setLayer: setLeftLayer,
            visible: leftVisible,
            setVisible: setLeftVisible,
            opacity: leftOpacity,
            setOpacity: setLeftOpacity,
            meta: leftMeta,
          },
          {
            side: "Right Layer",
            layerId: rightLayer,
            setLayer: setRightLayer,
            visible: rightVisible,
            setVisible: setRightVisible,
            opacity: rightOpacity,
            setOpacity: setRightOpacity,
            meta: rightMeta,
          },
        ].map((cfg) => (
          <div key={cfg.side} className="panel p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span className="font-bold text-[#E4A46B] shrink-0">{cfg.side}</span>
              <select
                aria-label={`Select ${cfg.side}`}
                value={cfg.layerId}
                onChange={(e) => {
                  cfg.setLayer(e.target.value);
                  cfg.setVisible(true);
                }}
                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg panel-alt font-medium outline-none"
              >
                {MAP_LAYERS.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.label} {l.badge ? "(Approximate Reconstruction — Display Only)" : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => cfg.setVisible((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg panel-alt hover:border-[#E4A46B] inline-flex items-center gap-1.5 font-medium"
              >
                {cfg.visible ? <Eye className="w-3.5 h-3.5 text-[#E4A46B]" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{cfg.visible ? "Visible" : "Hidden"}</span>
              </button>

              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={cfg.opacity}
                  onChange={(e) => cfg.setOpacity(Number(e.target.value))}
                  aria-label={`${cfg.side} opacity`}
                  className="w-20 accent-[#A95732]"
                />
                <span className="w-8 text-right font-semibold">{Math.round(cfg.opacity * 100)}%</span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Comparison Viewport */}
      {mode === "side-by-side" ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-bold">{leftMeta.label}</span>
                <span className="text-[var(--text-secondary)]">
                  {leftMeta.resolution} · {leftMeta.resampling}
                </span>
              </div>
              <HeatMap
                mapId="left"
                heightClass="h-[440px] sm:h-[540px] xl:h-[620px]"
                activeLayer={leftLayer}
                layerVisible={leftVisible}
                opacity={leftOpacity}
                boundary={boundary}
                syncView={sharedView}
                onViewChange={setSharedView}
                showLegend={true}
                showSearch={false}
                largeBasemapToggle={true}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs px-1">
                <span className="font-bold">{rightMeta.label}</span>
                <span className="text-[var(--text-secondary)]">
                  {rightMeta.resolution} · {rightMeta.resampling}
                </span>
              </div>
              <HeatMap
                mapId="right"
                heightClass="h-[440px] sm:h-[540px] xl:h-[620px]"
                activeLayer={rightLayer}
                layerVisible={rightVisible}
                opacity={rightOpacity}
                boundary={boundary}
                syncView={sharedView}
                onViewChange={setSharedView}
                showLegend={true}
                showSearch={false}
                largeBasemapToggle={true}
              />
            </div>
          </div>

          {/* Dedicated Large Readable Map Legends for Both Layers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="panel p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] border-b border-[var(--border-panel)] pb-2">
                <span className="font-bold uppercase tracking-wider text-[#E4A46B]">Left Map Legend</span>
                <span>{leftMeta.resolution} · {leftMeta.resampling}</span>
              </div>
              <MapLegend layerId={leftLayer} expanded={true} />
            </div>

            <div className="panel p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] border-b border-[var(--border-panel)] pb-2">
                <span className="font-bold uppercase tracking-wider text-[#E4A46B]">Right Map Legend</span>
                <span>{rightMeta.resolution} · {rightMeta.resampling}</span>
              </div>
              <MapLegend layerId={rightLayer} expanded={true} />
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <HeatMap
            mapId="swipe"
            heightClass="h-[500px] sm:h-[620px] xl:h-[680px]"
            swipeEnabled={true}
            swipeLeftLayer={leftLayer}
            swipeRightLayer={rightLayer}
            leftVisible={leftVisible}
            rightVisible={rightVisible}
            leftOpacity={leftOpacity}
            rightOpacity={rightOpacity}
            boundary={boundary}
            showLegend={false}
            showSearch={false}
            largeBasemapToggle={true}
          />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="panel p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] border-b border-[var(--border-panel)] pb-2">
                <span className="font-bold uppercase tracking-wider text-[#E4A46B]">Left Legend</span>
                <span>{leftMeta.resolution} · {leftMeta.resampling}</span>
              </div>
              <MapLegend layerId={leftLayer} expanded={true} />
            </div>

            <div className="panel p-4 sm:p-5 space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-secondary)] border-b border-[var(--border-panel)] pb-2">
                <span className="font-bold uppercase tracking-wider text-[#E4A46B]">Right Legend</span>
                <span>{rightMeta.resolution} · {rightMeta.resampling}</span>
              </div>
              <MapLegend layerId={rightLayer} expanded={true} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
