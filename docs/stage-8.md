# Stage 8 Report — Download Verification & Audit

**Date:** 2026-12-08  
**Status:** Verified & Passed (`0` missing links, `0` duplicate entries, `0` empty outputs)

---

## 1. Stage 8 Updates & Cleanup Applied
- **[backend/reports.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/backend/reports.py):**
  - Added `Mysuru_SUHI_Zones_Approx_DisplayOnly_30m_COG.tif` to `DIRECT_COG_DOWNLOADS` (clearly labelled `approximate reconstruction – display only`).
  - Added `_sync_derived_catalog_summaries()` generating verified **`Land_Cover_V3_Area_Summary.csv`** (10 m & 30 m class areas/shares computed from native V3 COGs) and **`Model_V3_Evaluation_Summary.json`** (verified static `site_data.json['model']` metrics) into `data/downloads/`.
- **[frontend/src/pages/LayerDetailPage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/LayerDetailPage.jsx):** Linked `Land_Cover_V3_Area_Summary.csv` on `/map/layer/landcover` and `Mysuru_SUHI_Zones_Approx_DisplayOnly_30m_COG.tif` on `/map/layer/zones`.
- **[frontend/src/pages/ModelPerformancePage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/ModelPerformancePage.jsx):** Linked `Model_V3_Evaluation_Summary.json`.
- **[frontend/src/pages/MapExplorerPage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/MapExplorerPage.jsx):** Added **`Download Selected Area PDF`** (`POST /api/reports/area.pdf`) inside the dismissible `Drawn Polygon Summary` card.
- **[data_sources.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/data_sources.json):** Documented curated download and report endpoints without any internal file references or emails.

---

## 2. Verified Download Inventory (`19` Catalog Items + Dynamic Exports)

| Category | Verified Endpoints / Files | Verification Result |
|---|---|---|
| **Individual Layer GeoTIFFs (EPSG:32643)** | `Mysuru_Sentinel2_Optical_10m_COG.tif`, `Mysuru_V3_LandCover_10m_COG.tif`, `Mysuru_V3_LandCover_30m_COG.tif`, `Mysuru_LST_2024_30m_COG.tif`, `Mysuru_NDVI_10m_COG.tif`, `Mysuru_NDBI_10m_COG.tif`, `Mysuru_NDWI_10m_COG.tif`, `Mysuru_SUHI_Zones_Approx_DisplayOnly_30m_COG.tif` | All `8` COGs verified `EPSG:32643`, TIFF headers valid, HTTP `200` |
| **Derived Hotspot GeoTIFF** | `GET /api/downloads/hotspot-geotiff?threshold=...` | Verified `EPSG:32643`, `uint8`, valid `DERIVED_FROM` provenance tag |
| **Vector GeoJSONs** | `Mysuru_Boundary_Derived.geojson`, `Mysuru_SUHI_Zones_Approx_DisplayOnly.geojson` (`Approximate Reconstruction — Display Only`) | Valid JSON `FeatureCollection`, HTTP `200` |
| **Analysis & Model CSVs / JSONs** | `Land_Cover_V3_Area_Summary.csv`, `Mysuru_V3_Classwise_LST.csv`, `Mysuru_V3_SUHI_FINAL.csv`, `Mysuru_V3_Rural_Distance_Analysis.csv`, `Validation_Points_V3_Labelled.csv`, `Training_Samples_V3.csv`, `Alternate_Run_SUHI_Results_Table.csv` (`Archived Alternate Run — Reference Only`), `Model_V3_Evaluation_Summary.json`, `Data_Sources_Provenance.json` | All `9` parsed cleanly, zero emails, zero internal files |
| **Map PNG Exports (with Legend & Metadata)** | `/api/export-map/{satellite,landcover,lst,zones,ndvi,ndbi,ndwi,hotspots}.png` | All `8` opened & validated via Pillow |
| **Chart PNG Exports** | `/api/charts/{landcover,classwise_lst,lst_histogram,suhi,rural_distance,ndvi_histogram,ndbi_histogram,ndwi_histogram,feature_importance}.png` | All `9` opened & validated via Pillow |
| **PDF Reports** | `GET /api/reports/project.pdf`, `POST /api/reports/area.pdf` (Polygon & Hotspot reports) | Valid `%PDF` files, HTTP `200` |
| **Client-Side Comparison CSV** | `/map/compare-locations` `Download Comparison CSV` | Generates CSV from active sampled A/B metrics |
| **Security & Privacy** | `/api/downloads/file/INVENTORY.md` | Blocked HTTP `403`; `pkl_loaded_on_server: false` |

---

## 3. Final Cleanup & Download Catalog Reliability Fix (2026-12-08)

- **Root Cause of `API error (500)` and `Available Downloads (0 verified files)`:**
  - Inspected [task-913.log](file:///C:/Users/shrey/.gemini/antigravity/brain/66c661c0-041d-4d00-9dfc-2b31041a8b04/.system_generated/tasks/task-913.log) (`Vite` proxy on port `5180`) and confirmed `connect ECONNREFUSED 127.0.0.1:8010` occurred during backend restart windows, causing Vite to return HTTP `500`. In addition, another unrelated service already occupied ports `8000`, `5173`, and `5174` on the host.
  - Because `DataContext.jsx` had no retry logic and `AboutPage.jsx` fetched `/api/downloads/list` independently while silently swallowing non-200 responses, a transient startup/restart `500` left `Available Downloads (0 verified files)` on screen.
- **Fixes Applied:**
  - Added `_CATALOG_LOCK` (`threading.Lock()`) and idempotent content checks inside `_sync_derived_catalog_summaries()` in [backend/reports.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/backend/reports.py) to eliminate concurrent Windows write locks.
  - Moved `/api/downloads/list` loading into [DataContext.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/context/DataContext.jsx) with `fetchWithRetry` (3 attempts, 700 ms backoff) and strict validation (`filename`, `url`, `size_bytes > 0`).
  - Updated [AboutPage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/AboutPage.jsx) to show loading/error/retry states cleanly and display `Available Downloads (19 verified files)` dynamically from verified entries only.
