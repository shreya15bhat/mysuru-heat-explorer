# Stage 5 Report — Individual Layer Detail Views

**Date:** 2026-12-07  
**Routes Implemented:** `/map/layer/:layerId` (`satellite`, `landcover`, `lst`, `zones`, `ndvi`, `ndbi`, `ndwi`, `suhi`)  
**Status:** Built & verified locally (STOPPING after Stage 5 for user approval before Stage 6)

---

## 1. Files Created & Modified

### Offline Spectral Computation & Provenance
- **[scripts/compute_spectral_stats.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/scripts/compute_spectral_stats.py)** *(new)*: Reproducibly computes exact finite-pixel statistics (`valid_pixels`, `min`, `max`, `mean`, `median`, `std`, `p05`, `p95`, and `0.05`-bin histograms) from the native `EPSG:32643` 10 m COGs (`mysuru_ndvi_10m_cog.tif`, `mysuru_ndbi_10m_cog.tif`, `mysuru_ndwi_10m_cog.tif`) into `data/processed/site_data.json['spectral_indices']`.
- **[data_sources.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/data_sources.json)** *(updated)*: Documented `spectral_index_layer_statistics` method and source files.

### Backend (`backend/`)
- **[backend/reports.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/backend/reports.py)** *(updated)*:
  - Fixed outdated hardcoded legend percentages in `render_map_export_png("landcover")` to read verified `site_data["landcover_v3_10m"]["classes"]` dynamically (`Water 1.99%`, `Vegetation 29.90%`, `Built-up 9.87%`, `Bare Soil 58.24%`).
  - Extended `render_map_export_png()` to support all 7 visual layers (`satellite`, `landcover`, `lst`, `zones`, `ndvi`, `ndbi`, `ndwi`).
  - Extended `render_chart_png()` with `ndvi_histogram`, `ndbi_histogram`, `ndwi_histogram`, and `rural_distance`.
  - Extended `prepare_downloads_catalog()` with `DIRECT_COG_DOWNLOADS` serving `Mysuru_Sentinel2_Optical_10m_COG.tif`, `Mysuru_NDVI_10m_COG.tif`, `Mysuru_NDBI_10m_COG.tif`, and `Mysuru_NDWI_10m_COG.tif` directly from `data/processed/cogs/` without duplicating 2+ GB on disk.
- **[backend/main.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/backend/main.py)** *(updated)*: Updated `/api/downloads/file/{filename}` and `/api/export-map/{layer}.png` to support all 7 exported map layers and direct COG downloads (preserving `INVENTORY.md` 403 block).

### Frontend (`frontend/src/`)
- **[frontend/src/components/LayerDetailLayout.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/components/LayerDetailLayout.jsx)** *(new reusable layout)*: Shared header (`Back to Map Explorer`, title, badge, visibility & opacity), layer-specific banner, large interactive `HeatMap`, source metadata strip, verified stat cards, custom chart slot, and verified download controls.
- **[frontend/src/components/LayerCharts.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/components/LayerCharts.jsx)** *(new)*: Recharts components (`LandCoverDonutChart`, `ClasswiseLstChart`, `LstHistogramChart`, `SpectralHistogramChart`, `SuhiComparisonChart`, `RuralDistanceChart`) using verified data only.
- **[frontend/src/components/DownloadControls.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/components/DownloadControls.jsx)** *(new)*: Reusable download strip linking only existing GeoTIFF/GeoJSON/CSV/Chart/Map/PDF endpoints.
- **[frontend/src/pages/LayerDetailPage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/LayerDetailPage.jsx)** *(new)*: Implements all 8 layer detail routes cleanly with zero extraneous dashboard chrome.
- **[frontend/src/App.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/App.jsx)**, **[HeatMap.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/components/HeatMap.jsx)**, **[MapLegend.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/components/MapLegend.jsx)** *(updated)*: Wired `/map/layer/:layerId`, added `showLegend` prop to `HeatMap`, crisper boundary styling when no raster overlay is active (`suhi`), and `"Approximate reconstruction – display only."` wording on `zones`.

---

## 2. Verified Data Sources Used per Layer

| Route | Data Sources Used | Key Verified Figures & Guardrails |
|---|---|---|
| `/map/layer/satellite` | `mysuru_s2_optical_10m_cog.tif` (B2, B3, B4), `mysuru_boundary_derived.geojson` | Sentinel-2 SR Harmonized (`2024-03-01` to `2024-06-01`), `10 m`, `EPSG:32643`, `6,299.77 km²` valid |
| `/map/layer/landcover` | `mysuru_landcover_v3_10m_cog.tif`, `Mysuru_V3_Classwise_LST.csv` | Water `1.99%` (`125.30 km²`), Vegetation `29.90%` (`1,883.73 km²`), Built-up `9.87%` (`621.91 km²`), Bare Soil `58.24%` (`3,668.83 km²`) |
| `/map/layer/lst` | `mysuru_lst_2024_30m_cog.tif`, `Mysuru_V3_Classwise_LST.csv` | Min `26.06 °C`, Mean `43.34 °C`, Median `43.79 °C`, P99 `51.15 °C`, Max `56.12 °C` (single-pixel max); `~100 m` native Landsat ST_B10 delivered at `30 m`, `LST ≠ air temperature` |
| `/map/layer/zones` | `mysuru_suhi_zones_approx_30m_cog.tif` (display only), `Mysuru_V3_SUHI.csv` | Explicitly labelled **`Approximate reconstruction – display only.`**; pixel sampling disabled; official Urban/Rural areas (`115.35 / 215.37 km²` All; `78.43 / 163.63 km²` High-purity) sourced strictly from `Mysuru_V3_SUHI.csv` |
| `/map/layer/ndvi` | `mysuru_ndvi_10m_cog.tif` (`62,997,684` valid px) | Min `-1.0000`, Max `0.9151`, Mean `0.3249`, Median `0.2955`, SD `0.1603` (computed) |
| `/map/layer/ndbi` | `mysuru_ndbi_10m_cog.tif` (`62,997,684` valid px) | Min `-0.7563`, Max `1.0000`, Mean `0.1224`, Median `0.1589`, SD `0.1346` (computed) |
| `/map/layer/ndwi` | `mysuru_ndwi_10m_cog.tif` (`62,997,684` valid px) | Min `-0.8306`, Max `1.0000`, Mean `-0.4271`, Median `-0.4255`, SD `0.1205` (computed) |
| `/map/layer/suhi` | `Mysuru_V3_SUHI.csv`, `Mysuru_V3_Rural_Distance_Analysis.csv` | All cells SUHI `−3.26 °C` (`42.20` vs `45.47 °C`); High-purity SUHI `−3.68 °C` (`42.15` vs `45.83 °C`); explicit note that **no continuous SUHI raster exists**; optional toggle for approximate display zones |

---

## 3. Missing / Unavailable Data Notes
- **Standalone continuous SUHI raster:** Does not exist in project outputs (stated transparently on `/map/layer/suhi`).
- **Precomputed NDVI/NDBI/NDWI static CSVs:** Not present in raw CSVs; computed directly from native 10 m COGs via `scripts/compute_spectral_stats.py` and documented in `data_sources.json`.

---

## 4. Verification Summary
- `npm run build` passed (`0` errors).
- `test_stage5_cdp.py` passed across all 7 PNG map exports, 8 chart PNG exports, download endpoints, all 8 `/map/layer/:layerId` routes (`0` console errors, `0` page exceptions, `0` horizontal overflow on `1440×900` desktop & `390×844` mobile), plus Stage 3 (`/`) and Stage 4 (`/map`) regression checks.
