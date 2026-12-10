import React from "react";
import { LAND_COVER_CLASSES, MAP_LAYERS } from "./LayerMeta";

const EXPANDED_GUIDE = {
  landcover: [
    { color: "#2563EB", label: "Water", desc: "Rivers, reservoirs, lakes & canals" },
    { color: "#16A34A", label: "Vegetation", desc: "Forests, cropland & tree canopy" },
    { color: "#DC2626", label: "Built-up", desc: "Urban buildings, roads & impervious roofs" },
    { color: "#EAB308", label: "Bare Soil", desc: "Fallow fields, exposed soil & open ground" },
  ],
  zones: [
    { color: "#DC2626", label: "Urban Core", desc: "Built-up urban zone (approximate display only)" },
    { color: "#38BDF8", label: "Rural Ring (2–10 km)", desc: "Surrounding rural reference zone (approximate display only)" },
  ],
};

export default function MapLegend({
  layerId,
  compact = false,
  expanded = false,
  hotspotEnabled = false,
  hotspotThreshold = 43,
}) {
  const meta = MAP_LAYERS.find((l) => l.id === layerId) || MAP_LAYERS[1];

  return (
    <div
      className={
        expanded
          ? "w-full space-y-3 text-sm"
          : "panel px-3 py-2.5 text-xs space-y-2 backdrop-blur-md bg-[var(--bg-panel)]/95 max-w-[270px]"
      }
    >
      <div className="font-bold text-[var(--text-primary)] flex flex-wrap items-center justify-between gap-2">
        <span className={expanded ? "text-base sm:text-lg" : ""}>{meta.label}</span>
        {meta.badge && (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-[#A95732]/25 text-[#E4A46B] border border-[#A95732]/50 font-semibold">
            {expanded ? meta.badge : "approx. display"}
          </span>
        )}
      </div>

      {meta.legendType === "landcover" &&
        (expanded ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {EXPANDED_GUIDE.landcover.map((c) => (
              <div key={c.label} className="panel-alt px-3 py-2.5 rounded-xl flex items-start gap-3">
                <span
                  className="w-5 h-5 rounded-md shrink-0 mt-0.5 border border-black/30 shadow-sm"
                  style={{ backgroundColor: c.color }}
                />
                <div className="min-w-0">
                  <div className="font-bold text-[var(--text-primary)]">{c.label}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{c.desc}</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className={compact ? "grid grid-cols-2 gap-x-3 gap-y-1" : "space-y-1"}>
            {LAND_COVER_CLASSES.map((c) => (
              <div key={c.id} className="flex items-center gap-2">
                <span
                  className="w-3 h-3 rounded-sm shrink-0 border border-black/30"
                  style={{ backgroundColor: c.color }}
                />
                <span className="text-[var(--text-primary)]">{c.name}</span>
              </div>
            ))}
          </div>
        ))}

      {meta.legendType === "lst" && (
        <div className="space-y-2">
          <div
            className={`${expanded ? "h-4 rounded-lg border border-white/15" : "h-2.5 rounded-sm"} w-full`}
            style={{
              background:
                "linear-gradient(90deg, #2563EB 0%, #06B6D4 20%, #22C55E 40%, #FACC15 60%, #F97316 80%, #DC2626 100%)",
            }}
          />
          <div
            className={`flex justify-between font-mono font-semibold ${
              expanded ? "text-xs sm:text-sm text-[var(--text-primary)]" : "text-[10px] text-[var(--text-secondary)]"
            }`}
          >
            <span>Min: 28 °C (Coolest)</span>
            {expanded && <span>40 °C (Moderate)</span>}
            <span>Max: 52+ °C (Hottest)</span>
          </div>
          <div className={`${expanded ? "text-xs sm:text-sm" : "text-[10px]"} text-[var(--text-secondary)]`}>
            {expanded
              ? "Daytime Land Surface Temperature (Landsat 8/9 ST_B10, ~100 m native delivered on 30 m grid; LST ≠ air temperature). Cool blue/cyan indicates water & dense shade; orange/red marks intense surface heat islands."
              : "Surface temp (LST ≠ air temp; ~100 m thermal @ 30 m)"}
          </div>
        </div>
      )}

      {meta.legendType === "zones" &&
        (expanded ? (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {EXPANDED_GUIDE.zones.map((z) => (
                <div key={z.label} className="panel-alt px-3 py-2.5 rounded-xl flex items-start gap-3">
                  <span className="w-5 h-5 rounded-md shrink-0 mt-0.5" style={{ backgroundColor: z.color }} />
                  <div>
                    <div className="font-bold text-[var(--text-primary)]">{z.label}</div>
                    <div className="text-xs text-[var(--text-secondary)]">{z.desc}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="text-xs font-semibold text-[#E4A46B]">
              Approximate Reconstruction — Display Only (headline SUHI sourced from Mysuru_V3_SUHI.csv)
            </div>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-[#DC2626] shrink-0" />
              <span>Urban Core (approx. display)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm bg-[#38BDF8] shrink-0" />
              <span>Rural Ring 2–10 km (approx. display)</span>
            </div>
            <div className="text-[10px] text-[#E4A46B]">Approximate Reconstruction — Display Only</div>
          </div>
        ))}

      {meta.legendType === "ndvi" && (
        <div className="space-y-2">
          <div
            className={`${expanded ? "h-4 rounded-lg border border-white/15" : "h-2.5 rounded-sm"} w-full`}
            style={{ background: "linear-gradient(90deg, #784421 0%, #EAB308 35%, #16A34A 100%)" }}
          />
          <div
            className={`flex justify-between gap-3 font-mono font-semibold ${
              expanded ? "text-xs sm:text-sm text-[var(--text-primary)]" : "text-[10px] text-[var(--text-secondary)]"
            }`}
          >
            <span>−0.2 (Water / Bare)</span>
            {expanded && <span>+0.15 (Sparse Veg)</span>}
            <span>+0.8 (Dense Veg)</span>
          </div>
          {expanded && (
            <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Normalized Difference Vegetation Index: negative or brown values denote water, built surfaces, and bare ground; yellow indicates sparse crops/grass; deep green represents healthy, dense vegetation canopy.
            </div>
          )}
        </div>
      )}

      {meta.legendType === "ndbi" && (
        <div className="space-y-2">
          <div
            className={`${expanded ? "h-4 rounded-lg border border-white/15" : "h-2.5 rounded-sm"} w-full`}
            style={{ background: "linear-gradient(90deg, #2563EB 0%, #F5F5F4 50%, #DC2626 100%)" }}
          />
          <div
            className={`flex justify-between font-mono font-semibold ${
              expanded ? "text-xs sm:text-sm text-[var(--text-primary)]" : "text-[10px] text-[var(--text-secondary)]"
            }`}
          >
            <span>−0.5 (Water / Veg)</span>
            <span>0.0 (Mixed)</span>
            <span>+0.5 (Built-up / Bare)</span>
          </div>
          {expanded && (
            <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Normalized Difference Built-up Index: negative blue tones mark water and dense foliage; neutral off-white represents mixed ground; high positive red values highlight impervious built-up structures and dry exposed surfaces.
            </div>
          )}
        </div>
      )}

      {meta.legendType === "ndwi" && (
        <div className="space-y-2">
          <div
            className={`${expanded ? "h-4 rounded-lg border border-white/15" : "h-2.5 rounded-sm"} w-full`}
            style={{ background: "linear-gradient(90deg, #8B5A2B 0%, #F5F5F4 50%, #2563EB 100%)" }}
          />
          <div
            className={`flex justify-between font-mono font-semibold ${
              expanded ? "text-xs sm:text-sm text-[var(--text-primary)]" : "text-[10px] text-[var(--text-secondary)]"
            }`}
          >
            <span>−0.5 (Dry Land)</span>
            {expanded && <span>0.0 (Moist Soil)</span>}
            <span>+0.5 (Open Water)</span>
          </div>
          {expanded && (
            <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Normalized Difference Water Index: negative brown tones reflect dry soil, built-up areas &amp; fallow ground; near-zero white marks moist transition zones; positive blue highlights open lakes, rivers, and reservoirs.
            </div>
          )}
        </div>
      )}

      {meta.legendType === "rgb" &&
        (expanded ? (
          <div className="space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div className="panel-alt px-2.5 py-2 rounded-lg flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-[#1E3A5F] shrink-0 border border-white/15" />
                <span>Dark Blue: Water</span>
              </div>
              <div className="panel-alt px-2.5 py-2 rounded-lg flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-[#2D5A36] shrink-0 border border-white/15" />
                <span>Deep Green: Trees/Crops</span>
              </div>
              <div className="panel-alt px-2.5 py-2 rounded-lg flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-[#A88463] shrink-0 border border-white/15" />
                <span>Tan/Brown: Bare Soil</span>
              </div>
              <div className="panel-alt px-2.5 py-2 rounded-lg flex items-center gap-2">
                <span className="w-4 h-4 rounded bg-[#CBD5E1] shrink-0 border border-white/15" />
                <span>Bright Grey: Built-up</span>
              </div>
            </div>
            <div className="text-xs sm:text-sm text-[var(--text-secondary)]">
              Sentinel-2 SR True Colour Natural Composite (Bands B4 Red, B3 Green, B2 Blue at 10 m, reflectance 0.00–0.30).
            </div>
          </div>
        ) : (
          <div className="text-[11px] text-[var(--text-secondary)]">
            Sentinel-2 SR True Colour (B4, B3, B2, 10 m)
          </div>
        ))}

      {hotspotEnabled && (
        <div className="pt-1 border-t border-[var(--border-panel)] flex items-center gap-2">
          <span className="w-3 h-3 rounded-sm bg-[#EF4444] shrink-0" />
          <span>Hotspot: LST ≥ {Number(hotspotThreshold).toFixed(1)} °C</span>
        </div>
      )}
    </div>
  );
}
