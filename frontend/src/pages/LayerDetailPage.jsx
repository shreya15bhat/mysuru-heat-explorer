import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Flame } from "lucide-react";
import {
  ClasswiseLstChart,
  LandCoverDonutChart,
  LstHistogramChart,
  RuralDistanceChart,
  SpectralHistogramChart,
  SuhiComparisonChart,
} from "../components/LayerCharts";
import LayerDetailLayout from "../components/LayerDetailLayout";
import { useProjectData } from "../context/DataContext";

function fmt(val, decimals = 2, suffix = "") {
  if (val === null || val === undefined || Number.isNaN(val)) return "Data not available";
  return `${Number(val).toFixed(decimals)}${suffix}`;
}

export default function LayerDetailPage() {
  const { layerId } = useParams();
  const navigate = useNavigate();
  const { summary, loading } = useProjectData();
  const [showSuhiApproxZones, setShowSuhiApproxZones] = useState(false);

  if (loading && !summary) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-10">
        <div className="panel p-8 text-sm text-[var(--text-secondary)]">Loading verified layer data...</div>
      </div>
    );
  }

  // 1. Sentinel-2 Satellite Image
  if (layerId === "satellite") {
    return (
      <LayerDetailLayout
        title="Sentinel-2 Satellite Image"
        mapLayerId="satellite"
        metadata={[
          { label: "Source", value: "Sentinel-2 SR Harmonized (Mysuru_V3_Predictors_Combined.tif)" },
          { label: "Acquisition Period", value: summary?.project?.date_window || "2024-03-01 to 2024-06-01" },
          { label: "Displayed Bands", value: "True Colour: B4 (Red), B3 (Green), B2 (Blue)" },
          { label: "Native CRS", value: "EPSG:32643 (WGS84 / UTM Zone 43N)" },
          { label: "Spatial Resolution", value: "10 m (bilinear resampling for EPSG:3857 display)" },
        ]}
        stats={[
          { label: "Composite Optical Bands", value: "6 bands (B2–B4, B8, B11, B12)" },
          { label: "Valid Coverage", value: "6,299.77 km²", sub: "62,997,684 pixels (10 m)" },
          { label: "Season", value: "Pre-monsoon 2024" },
          { label: "Delivery Resampling", value: "Bilinear (EPSG:3857 tiles)" },
          { label: "Cloud Masking", value: "Median clear composite" },
        ]}
        downloads={[
          {
            label: "Download Satellite Optical COG (10 m)",
            href: "/api/downloads/file/Mysuru_Sentinel2_Optical_10m_COG.tif",
            kind: "geotiff",
            meta: "GeoTIFF · EPSG:32643 · 1.2 GB",
          },
          {
            label: "Export Map PNG (Legend & Metadata)",
            href: "/api/export-map/satellite.png",
            kind: "map",
            meta: "Rendered from native COG",
          },
          {
            label: "Download Derived Study Boundary",
            href: "/api/downloads/file/Mysuru_Boundary_Derived.geojson",
            kind: "geojson",
            meta: "WGS84 GeoJSON (6,307.30 km²)",
          },
        ]}
      />
    );
  }

  // 2. XGBoost Land-Cover Classification
  if (layerId === "landcover") {
    const lc10 = summary?.landcover_v3_10m;
    const lc30 = summary?.landcover_v3_30m;
    const classes10 = lc10?.classes || [];
    const cwAll = (summary?.classwise_lst_csv || []).filter((r) => r.Cells === "All cells");

    return (
      <LayerDetailLayout
        title="XGBoost Land-Cover Classification"
        mapLayerId="landcover"
        metadata={[
          { label: "Source Raster", value: "Mysuru_V3_LandCover_Prediction.tif (10 m COG)" },
          { label: "Acquisition Period", value: summary?.project?.date_window || "2024-03-01 to 2024-06-01" },
          { label: "Model", value: "XGBoost V3 (9 predictors; LST excluded)" },
          { label: "Native CRS", value: "EPSG:32643 (WGS84 / UTM Zone 43N)" },
          { label: "Resampling", value: "10 m native · Nearest-neighbour" },
        ]}
        stats={classes10.map((c) => ({
          label: `${c.name} (ID ${c.class_id})`,
          value: `${c.area_km2.toLocaleString()} km²`,
          sub: `${c.percent}% of 10 m valid area (computed)`,
        }))}
        downloads={[
          {
            label: "Download Land Cover 10 m COG",
            href: "/api/downloads/file/Mysuru_V3_LandCover_10m_COG.tif",
            kind: "geotiff",
            meta: "GeoTIFF · EPSG:32643 · 10 m",
          },
          {
            label: "Download Land Cover 30 m COG",
            href: "/api/downloads/file/Mysuru_V3_LandCover_30m_COG.tif",
            kind: "geotiff",
            meta: "GeoTIFF · EPSG:32643 · 30 m",
          },
          {
            label: "Download Land-Cover Area CSV",
            href: "/api/downloads/file/Land_Cover_V3_Area_Summary.csv",
            kind: "csv",
            meta: "Computed 10 m & 30 m areas & %",
          },
          {
            label: "Download Class-Wise LST CSV",
            href: "/api/downloads/file/Mysuru_V3_Classwise_LST.csv",
            kind: "csv",
            meta: "All & Uniform 30 m cells",
          },
          {
            label: "Export Distribution Chart PNG",
            href: "/api/charts/landcover.png",
            kind: "chart",
            meta: "V3 10 m class percentages",
          },
          {
            label: "Export Class-Wise LST Chart PNG",
            href: "/api/charts/classwise_lst.png",
            kind: "chart",
            meta: "Mean LST per land-cover class",
          },
          {
            label: "Export Map PNG (Legend & Metadata)",
            href: "/api/export-map/landcover.png",
            kind: "map",
            meta: "Includes 4-class legend",
          },
        ]}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="panel p-5 space-y-3">
            <h2 className="text-base font-bold">Land-Cover Class Distribution (10 m, Computed)</h2>
            <LandCoverDonutChart classes={classes10} />
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[var(--text-secondary)] border-b border-[var(--border-panel)]">
                  <tr>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">10 m Area (km²)</th>
                    <th className="py-2 pr-3">10 m Share (%)</th>
                    <th className="py-2">30 m Area (km²)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-panel)]">
                  {classes10.map((c, idx) => {
                    const c30 = lc30?.classes?.[idx];
                    return (
                      <tr key={c.name}>
                        <td className="py-2 pr-3 font-semibold flex items-center gap-2">
                          <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: c.color }} />
                          {c.name}
                        </td>
                        <td className="py-2 pr-3">{c.area_km2.toLocaleString()}</td>
                        <td className="py-2 pr-3">{c.percent}%</td>
                        <td className="py-2">{c30 ? c30.area_km2.toLocaleString() : "Data not available"}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel p-5 space-y-3">
            <h2 className="text-base font-bold">Class-Wise Mean LST (30 m, Mysuru_V3_Classwise_LST.csv)</h2>
            <ClasswiseLstChart rows={summary?.classwise_lst_csv || []} />
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[var(--text-secondary)] border-b border-[var(--border-panel)]">
                  <tr>
                    <th className="py-2 pr-3">Class</th>
                    <th className="py-2 pr-3">Mean LST (°C)</th>
                    <th className="py-2 pr-3">Median (°C)</th>
                    <th className="py-2">P5–P95 (°C)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-panel)]">
                  {cwAll.map((r) => (
                    <tr key={r.Class}>
                      <td className="py-2 pr-3 font-semibold">{r.Class}</td>
                      <td className="py-2 pr-3 text-[#E4A46B] font-semibold">{r["Mean LST (°C)"].toFixed(2)}</td>
                      <td className="py-2 pr-3">{r["Median (°C)"].toFixed(2)}</td>
                      <td className="py-2">{r["P5–P95 (°C)"]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </LayerDetailLayout>
    );
  }

  // 3. Land Surface Temperature
  if (layerId === "lst") {
    const lst = summary?.lst_summary;
    const uniform = summary?.uniform_cells_summary;
    return (
      <LayerDetailLayout
        title="Land Surface Temperature (LST)"
        mapLayerId="lst"
        banner={
          <span>
            <strong>Thermal Resolution &amp; Science Notice:</strong> LST measures surface skin temperature,
            not near-surface air temperature. Landsat 8/9 thermal band ST_B10 has a native resolution of
            approximately <strong>100 m</strong> and is delivered resampled to <strong>30 m</strong>.
          </span>
        }
        metadata={[
          { label: "Source Raster", value: "mysuru_lst_2024.tif (Landsat 8/9 ST_B10)" },
          { label: "Acquisition Period", value: summary?.project?.date_window || "2024-03-01 to 2024-06-01" },
          { label: "Native Thermal Resolution", value: "~100 m native (delivered at 30 m)" },
          { label: "Native CRS", value: "EPSG:32643 (WGS84 / UTM Zone 43N)" },
          { label: "Valid Coverage", value: lst ? `${lst.valid_area_km2.toLocaleString()} km²` : "Data not available" },
        ]}
        stats={[
          { label: "Minimum LST", value: lst ? `${lst.min_c.toFixed(2)} °C` : null },
          { label: "Mean LST", value: lst ? `${lst.mean_c.toFixed(2)} °C` : null, sub: lst ? `SD: ${lst.sd_c} °C` : null },
          { label: "Median LST", value: lst ? `${lst.median_c.toFixed(2)} °C` : null },
          { label: "99th Percentile (P99)", value: lst ? `${lst.p99_c.toFixed(2)} °C` : null, sub: lst ? `P95: ${lst.p95_c.toFixed(2)} °C` : null },
          {
            label: "Maximum LST",
            value: lst ? `${lst.max_c.toFixed(2)} °C` : null,
            sub: lst?.max_label || "single-pixel maximum (30 m)",
          },
        ]}
        extraHeaderControl={
          <button
            type="button"
            onClick={() => navigate("/map/hotspots")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#A95732] hover:bg-[#8C4424] text-[#F5EBDD] text-xs font-semibold transition-colors"
          >
            <Flame className="w-4 h-4" />
            <span>Open Hotspot Analysis</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        }
        downloads={[
          {
            label: "Download LST COG (30 m, °C)",
            href: "/api/downloads/file/Mysuru_LST_2024_30m_COG.tif",
            kind: "geotiff",
            meta: "GeoTIFF · EPSG:32643 · 30 m",
          },
          {
            label: "Download Class-Wise LST CSV",
            href: "/api/downloads/file/Mysuru_V3_Classwise_LST.csv",
            kind: "csv",
            meta: "All & Uniform cell statistics",
          },
          {
            label: "Export LST Histogram PNG",
            href: "/api/charts/lst_histogram.png",
            kind: "chart",
            meta: "1 °C frequency bins",
          },
          {
            label: "Export Class-Wise LST Chart PNG",
            href: "/api/charts/classwise_lst.png",
            kind: "chart",
            meta: "Bar chart across 4 classes",
          },
          {
            label: "Export LST Map PNG (Legend & Metadata)",
            href: "/api/export-map/lst.png",
            kind: "map",
            meta: "Colorbar °C & ~100 m note",
          },
          {
            label: "Download Full Project Report (PDF)",
            href: "/api/reports/project.pdf",
            kind: "pdf",
            meta: "Includes LST & SUHI tables",
          },
        ]}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="panel p-5 space-y-3">
            <h2 className="text-base font-bold">LST Frequency Distribution (1 °C Bins, Valid Pixels)</h2>
            <LstHistogramChart histogram={lst?.histogram || []} />
          </div>

          <div className="panel p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold">Class-Wise Temperature Comparison</h2>
              {uniform && (
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Uniform cells: {uniform.csv_share_pct}% CSV ({uniform.recomputed_both_conditions_pct}% verified)
                </span>
              )}
            </div>
            <ClasswiseLstChart rows={summary?.classwise_lst_csv || []} />
          </div>
        </div>
      </LayerDetailLayout>
    );
  }

  // 4. Urban and Rural Zones (Approximate Reconstruction – Display Only)
  if (layerId === "zones") {
    const suhiAll = summary?.suhi_final?.rows?.[0];
    const suhiHigh = summary?.suhi_final?.rows?.[1];

    return (
      <LayerDetailLayout
        title="Urban and Rural Zones"
        mapLayerId="zones"
        badge="Approximate Reconstruction — Display Only"
        bannerTone="warning"
        disablePixelSampling={true}
        banner={
          <span>
            <strong>Approximate Reconstruction — Display Only.</strong> This raster reconstructs the urban core
            (330 m focal Built-up density ≥ 0.50) and 2–10 km rural Vegetation/Bare Soil ring (±50 m elevation)
            strictly for visual orientation. It is never used for pixel sampling, zonal statistics, or official
            area calculations—all scientific metrics below come directly from <code>Mysuru_V3_SUHI.csv</code>.
          </span>
        }
        metadata={[
          { label: "Display Raster", value: "mysuru_suhi_zones_approx_30m_cog.tif (Approximate Reconstruction — Display Only)" },
          { label: "Official Zonal CSV", value: "Mysuru_V3_SUHI.csv (FINAL)" },
          { label: "Native CRS", value: "EPSG:32643 (WGS84 / UTM Zone 43N)" },
          { label: "Spatial Resolution", value: "30 m · Nearest-neighbour" },
          { label: "Urban / Rural Split", value: "Urban Core vs 2–10 km Rural Veg/Bare Ring" },
        ]}
        stats={[
          {
            label: "Urban Area (All cells)",
            value: suhiAll ? `${suhiAll["Urban area (km2)"].toFixed(2)} km²` : null,
            sub: suhiAll ? `${suhiAll["Urban cells"].toLocaleString()} cells (CSV)` : null,
          },
          {
            label: "Rural Area (All cells)",
            value: suhiAll ? `${suhiAll["Rural area (km2)"].toFixed(2)} km²` : null,
            sub: suhiAll ? `${suhiAll["Rural cells"].toLocaleString()} cells (CSV)` : null,
          },
          {
            label: "Urban Area (High-purity)",
            value: suhiHigh ? `${suhiHigh["Urban area (km2)"].toFixed(2)} km²` : null,
            sub: suhiHigh ? `${suhiHigh["Urban cells"].toLocaleString()} cells (CSV)` : null,
          },
          {
            label: "Rural Area (High-purity)",
            value: suhiHigh ? `${suhiHigh["Rural area (km2)"].toFixed(2)} km²` : null,
            sub: suhiHigh ? `${suhiHigh["Rural cells"].toLocaleString()} cells (CSV)` : null,
          },
          {
            label: "Urban / Rural Mean LST",
            value: suhiAll ? `${suhiAll["Urban mean LST (°C)"].toFixed(2)} / ${suhiAll["Rural mean LST (°C)"].toFixed(2)} °C` : null,
            sub: "All cells (Mysuru_V3_SUHI.csv)",
          },
        ]}
        downloads={[
          {
            label: "Download Approx. Zones COG (Approximate Reconstruction — Display Only)",
            href: "/api/downloads/file/Mysuru_SUHI_Zones_Approx_DisplayOnly_30m_COG.tif",
            kind: "geotiff",
            meta: "30 m EPSG:32643 · Approximate Reconstruction — Display Only",
          },
          {
            label: "Download Approx. Zones GeoJSON (Approximate Reconstruction — Display Only)",
            href: "/api/downloads/file/Mysuru_SUHI_Zones_Approx_DisplayOnly.geojson",
            kind: "geojson",
            meta: "Approximate Reconstruction — Display Only",
          },
          {
            label: "Download Official Final SUHI CSV",
            href: "/api/downloads/file/Mysuru_V3_SUHI_FINAL.csv",
            kind: "csv",
            meta: "Mysuru_V3_SUHI.csv",
          },
          {
            label: "Download Rural Distance Analysis CSV",
            href: "/api/downloads/file/Mysuru_V3_Rural_Distance_Analysis.csv",
            kind: "csv",
            meta: "2–5 km & 5–10 km Veg/Bare Soil rings",
          },
          {
            label: "Export Zones Map PNG (Display Only)",
            href: "/api/export-map/zones.png",
            kind: "map",
            meta: "Labelled approximate reconstruction",
          },
        ]}
      >
        <div className="panel p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 text-xs sm:text-sm max-w-2xl">
            <h2 className="font-bold text-base">Official SUHI Comparison</h2>
            <p className="text-[var(--text-secondary)]">
              View complete urban-rural temperature differences, distance bands, and negative daytime SUHI findings
              on the SUHI Analysis page.
            </p>
          </div>
          <Link
            to="/map/layer/suhi"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#A95732] hover:bg-[#8C4424] text-[#F5EBDD] text-xs font-semibold"
          >
            <span>Open SUHI Analysis</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </LayerDetailLayout>
    );
  }

  // 5–7. Spectral Indices (NDVI, NDBI, NDWI)
  if (layerId === "ndvi" || layerId === "ndbi" || layerId === "ndwi") {
    const specCfg = {
      ndvi: {
        title: "NDVI — Normalized Difference Vegetation Index",
        short: "NDVI",
        color: "#16A34A",
        cogDl: "Mysuru_NDVI_10m_COG.tif",
        chartId: "ndvi_histogram",
        interpretation:
          "Positive NDVI values (above ~0.3–0.6) correspond to healthy irrigated crops, urban parks, and forest canopy across Mysuru, which exhibit stronger evaporative cooling (Vegetation mean 39.94 °C) compared to dry bare soil.",
      },
      ndbi: {
        title: "NDBI — Normalized Difference Built-up Index",
        short: "NDBI",
        color: "#DC2626",
        cogDl: "Mysuru_NDBI_10m_COG.tif",
        chartId: "ndbi_histogram",
        interpretation:
          "Higher positive NDBI values highlight impervious surfaces and dry exposed soils where shortwave infrared (B11) reflectance exceeds near-infrared (B8). Both Built-up areas and harvested pre-monsoon fields score positively on NDBI.",
      },
      ndwi: {
        title: "NDWI — Normalized Difference Water Index",
        short: "NDWI",
        color: "#2563EB",
        cogDl: "Mysuru_NDWI_10m_COG.tif",
        chartId: "ndwi_histogram",
        interpretation:
          "Positive NDWI values isolate open water bodies (e.g., Krishnarajasagara reservoir, Kabini, and Mysuru urban lakes), which form the coolest surface class in Mysuru (33.62 °C all-cell mean LST). Strongly negative values indicate dry soil and sparse vegetation.",
      },
    }[layerId];

    const spec = summary?.spectral_indices?.[layerId];

    return (
      <LayerDetailLayout
        title={specCfg.title}
        mapLayerId={layerId}
        metadata={[
          { label: "Source Raster", value: spec?.source_file || `data/processed/cogs/mysuru_${layerId}_10m_cog.tif` },
          { label: "Formula", value: spec?.formula || "Sentinel-2 10 m band ratio" },
          { label: "Acquisition Period", value: summary?.project?.date_window || "2024-03-01 to 2024-06-01" },
          { label: "Native CRS", value: spec?.crs || "EPSG:32643" },
          { label: "Spatial Resolution", value: "10 m · Bilinear display resampling" },
        ]}
        stats={[
          { label: "Minimum", value: spec ? fmt(spec.min, 4) : null },
          { label: "Maximum", value: spec ? fmt(spec.max, 4) : null },
          { label: "Mean", value: spec ? fmt(spec.mean, 4) : null, sub: spec ? `P05–P95: ${spec.p05} to ${spec.p95}` : null },
          { label: "Median", value: spec ? fmt(spec.median, 4) : null },
          { label: "Standard Deviation", value: spec ? fmt(spec.std, 4) : null, sub: spec ? `Valid: ${spec.valid_pixels.toLocaleString()} px (computed)` : null },
        ]}
        downloads={[
          {
            label: `Download ${specCfg.short} 10 m COG`,
            href: `/api/downloads/file/${specCfg.cogDl}`,
            kind: "geotiff",
            meta: "GeoTIFF · EPSG:32643 · 10 m",
          },
          {
            label: `Export ${specCfg.short} Histogram PNG`,
            href: `/api/charts/${specCfg.chartId}.png`,
            kind: "chart",
            meta: "Computed from native 10 m COG",
          },
          {
            label: `Export ${specCfg.short} Map PNG (Legend & Metadata)`,
            href: `/api/export-map/${layerId}.png`,
            kind: "map",
            meta: "Includes scale bar & legend",
          },
        ]}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="panel p-5 lg:col-span-2 space-y-3">
            <h2 className="text-base font-bold">
              {specCfg.short} Distribution (10 m Native COG, Computed)
            </h2>
            <SpectralHistogramChart
              histogram={spec?.histogram || []}
              barColor={specCfg.color}
              indexName={specCfg.short}
            />
          </div>

          <div className="panel p-5 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <h2 className="text-base font-bold">Scientific Interpretation</h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {specCfg.interpretation}
              </p>
            </div>
            <div className="p-3 rounded-lg panel-alt text-[11px] text-[var(--text-secondary)]">
              Statistics computed reproducibly over all {spec ? spec.valid_pixels.toLocaleString() : "Data not available"}{" "}
              valid 10 m pixels in native <code>EPSG:32643</code>.
            </div>
          </div>
        </div>
      </LayerDetailLayout>
    );
  }

  // 8. SUHI Analysis (NO fake continuous SUHI raster!)
  if (layerId === "suhi") {
    const rows = summary?.suhi_final?.rows || [];
    const rdist = summary?.suhi_final?.rural_distance_analysis || [];
    const suhiAll = rows[0];
    const suhiHigh = rows[1];

    return (
      <LayerDetailLayout
        title="Surface Urban Heat Island (SUHI) Analysis"
        mapLayerId="zones"
        hasRaster={false}
        defaultLayerVisible={showSuhiApproxZones}
        disablePixelSampling={true}
        banner={
          <span>
            <strong>No Continuous SUHI Raster Exists:</strong> Headline SUHI metrics come exclusively from{" "}
            <code>Mysuru_V3_SUHI.csv</code> and <code>Mysuru_V3_Rural_Distance_Analysis.csv</code>. The map shows
            the derived Mysuru study boundary; enabling the optional overlay displays the{" "}
            <strong>approximate reconstructed zones (display only)</strong> without altering any SUHI metrics.
          </span>
        }
        extraHeaderControl={
          <label className="panel px-3 py-2 flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={showSuhiApproxZones}
              onChange={(e) => setShowSuhiApproxZones(e.target.checked)}
              className="accent-[#A95732]"
            />
            <span>Show Approximate Zones (Display Only)</span>
          </label>
        }
        metadata={[
          { label: "Final Source Table", value: "Mysuru_V3_SUHI.csv (FINAL)" },
          { label: "Distance Supporting Table", value: "Mysuru_V3_Rural_Distance_Analysis.csv" },
          { label: "Continuous SUHI Raster", value: "Not generated (zonal analysis only)" },
          { label: "Study Footprint CRS", value: "EPSG:32643 (derived boundary)" },
          { label: "Season", value: summary?.project?.date_window || "2024-03-01 to 2024-06-01" },
        ]}
        stats={[
          {
            label: "SUHI (All cells)",
            value: suhiAll ? `${suhiAll["SUHI (°C)"].toFixed(2)} °C` : null,
            sub: suhiAll ? `Urban ${suhiAll["Urban mean LST (°C)"].toFixed(2)} vs Rural ${suhiAll["Rural mean LST (°C)"].toFixed(2)} °C` : null,
          },
          {
            label: "SUHI (High-purity)",
            value: suhiHigh ? `${suhiHigh["SUHI (°C)"].toFixed(2)} °C` : null,
            sub: suhiHigh ? `Urban ${suhiHigh["Urban mean LST (°C)"].toFixed(2)} vs Rural ${suhiHigh["Rural mean LST (°C)"].toFixed(2)} °C` : null,
          },
          {
            label: "Urban Area (All / HP)",
            value: suhiAll && suhiHigh ? `${suhiAll["Urban area (km2)"].toFixed(2)} / ${suhiHigh["Urban area (km2)"].toFixed(2)} km²` : null,
          },
          {
            label: "Rural Area (All / HP)",
            value: suhiAll && suhiHigh ? `${suhiAll["Rural area (km2)"].toFixed(2)} / ${suhiHigh["Rural area (km2)"].toFixed(2)} km²` : null,
          },
          {
            label: "Approx. Display Layer",
            value: "Display only",
            sub: "Not used for SUHI calculations",
          },
        ]}
        downloads={[
          {
            label: "Download Final SUHI CSV",
            href: "/api/downloads/file/Mysuru_V3_SUHI_FINAL.csv",
            kind: "csv",
            meta: "Mysuru_V3_SUHI.csv",
          },
          {
            label: "Download Rural Distance CSV",
            href: "/api/downloads/file/Mysuru_V3_Rural_Distance_Analysis.csv",
            kind: "csv",
            meta: "2–5 km & 5–10 km distance bands",
          },
          {
            label: "Export SUHI Comparison Chart PNG",
            href: "/api/charts/suhi.png",
            kind: "chart",
            meta: "Urban vs Rural mean LST",
          },
          {
            label: "Export Rural Distance Chart PNG",
            href: "/api/charts/rural_distance.png",
            kind: "chart",
            meta: "Distance & land-cover LST",
          },
          {
            label: "Download Project Report PDF",
            href: "/api/reports/project.pdf",
            kind: "pdf",
            meta: "Full SUHI & UHI summary",
          },
        ]}
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="panel p-5 space-y-3">
            <h2 className="text-base font-bold">Urban vs Rural Mean LST (Mysuru_V3_SUHI.csv)</h2>
            <SuhiComparisonChart rows={rows} />
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="text-[var(--text-secondary)] border-b border-[var(--border-panel)]">
                  <tr>
                    <th className="py-2 pr-3">Subset</th>
                    <th className="py-2 pr-3">Urban (°C)</th>
                    <th className="py-2 pr-3">Rural (°C)</th>
                    <th className="py-2 pr-3">SUHI (°C)</th>
                    <th className="py-2">Areas (km²)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-panel)]">
                  {rows.map((r) => (
                    <tr key={r.Cells}>
                      <td className="py-2 pr-3 font-semibold">{r.Cells}</td>
                      <td className="py-2 pr-3">{r["Urban mean LST (°C)"].toFixed(2)}</td>
                      <td className="py-2 pr-3">{r["Rural mean LST (°C)"].toFixed(2)}</td>
                      <td className="py-2 pr-3 font-bold text-[#E4A46B]">{r["SUHI (°C)"].toFixed(2)}</td>
                      <td className="py-2">
                        {r["Urban area (km2)"].toFixed(2)} / {r["Rural area (km2)"].toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="panel p-5 space-y-3">
            <h2 className="text-base font-bold">Rural Distance &amp; Land-Cover Breakdown</h2>
            <RuralDistanceChart rows={rdist} />
            <div className="p-3.5 rounded-xl panel-alt text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              <strong className="text-[var(--text-primary)]">Why Daytime SUHI is Negative (−3.26 °C):</strong>{" "}
              {summary?.suhi_final?.negative_suhi_explanation}
            </div>
          </div>
        </div>
      </LayerDetailLayout>
    );
  }

  // Fallback for invalid :layerId
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
      <div className="panel p-8 space-y-4">
        <h1 className="text-2xl font-bold">Layer Not Found</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Requested layer "{layerId}" is not available. Select one of the eight layers from Map Explorer.
        </p>
        <button
          type="button"
          onClick={() => navigate("/map")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#A95732] hover:bg-[#8C4424] text-[#F5EBDD] text-sm font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Map Explorer
        </button>
      </div>
    </div>
  );
}
