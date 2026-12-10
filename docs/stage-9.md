# Stage 9 Report — End-to-End & Responsive Testing

**Date:** 2026-12-08  
**Build Status:** `vite build` (`0` errors) | **Console Errors:** `0` | **Page Exceptions:** `0`

---

## 1. Cleanup & Code Quality Applied
- Removed unused [PlaceholderPage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/PlaceholderPage.jsx) from `frontend/src/pages/`.
- Standardized missing-value fallback strings in [backend/analysis.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/backend/analysis.py) (`query_pixel`) to `"Data not available"` (matching UI tables/popups; never showing `0`).
- Verified zero `.pkl` model weights are loaded by the FastAPI server (`pkl_loaded_on_server: false`).

---

## 2. End-to-End Verification Matrix (`test_stage8_9_e2e.py`)

### A. Navigation, Routing & Refresh
- Tested all **15 application routes**:
  - `/` (`Home`)
  - `/map` (`Map Explorer` hub)
  - `/map/layer/{satellite, landcover, lst, zones, ndvi, ndbi, ndwi, suhi}` (`8` detail pages)
  - `/map/compare-layers`, `/map/compare-locations`, `/map/hotspots` (`3` analysis tools)
  - `/model` (`Model Performance`), `/about` (`About Project`)
- Confirmed direct URL browser reloads (`Page.reload()`) and `history.back()` / `history.forward()` across routes.

### B. Map Explorer, Comparisons & Hotspot Checks
- Verified coordinate search (`12.2958, 76.6394` -> `Built-up` popup), zoom controls, Satellite basemap switch, Dark/Light (`Espresso` / `Cream`) theme toggle, `Select Layers` modal (`8` layers), and `Drawn Polygon Summary` + `Download Selected Area PDF`.
- Verified **Compare Locations** outside-mask guard (`10.0, 75.0` displays `"Data not available"`).
- Verified **Compare Layers** Side-by-Side synced maps and Swipe Slider mode with independent visibility, opacity, and legends.
- Verified **Hotspot Analysis** (`43 °C` default = `3,572.74 km²`, `57.57%`; `45 °C` = `2,344.33 km²`, `37.77%`; `P90` percentile mode = `48.21 °C`), derived PNG/GeoTIFF/PDF downloads.

### C. Model Performance & About Project
- Confirmed exact **9 predictor features** (`B2, B3, B4, B8, B11, B12, NDVI, NDBI, NDWI`), explicit **`LST is NOT an XGBoost predictor`** verification, `6,000 / 2,427` polygon-test split across `689` populated polygons, separated Polygon Test (`97.65%`) vs Independent Validation (`183` exact-case `71.58%` vs `200` case-normalised `73.50%`), confusion matrices, classification reports, and `200`-point spatial validation map.
- Confirmed About Project abstract, objectives, Mysuru study area (`6,307.30 km²` derived; `6,206.35 km²` valid LST), data sources, limitations, team, Project Report PDF, and `19`-item download catalog.

### D. Multi-Viewport Responsive Testing
All 8 core routes passed with **`0` horizontal overflow** (`scrollWidth <= innerWidth`), plus `/map` fit cleanly with **`0` vertical scrolling**:
- **Desktop (`1440×900`):** Passed
- **Laptop (`1366×768`):** Passed
- **Tablet (`768×1024`):** Passed
- **Mobile (`390×844`):** Passed

---

## 3. Remaining Scientific Limitations (Transparently Disclosed)
1. **LST ≠ Air Temperature:** Landsat 8/9 `ST_B10` measures daytime surface skin temperature (~`100 m` native thermal resolution delivered resampled at `30 m`).
2. **Resolution Difference:** Sentinel-2 predictors and classification are `10 m`; Landsat LST and SRTM elevation are `30 m`.
3. **SUHI Zone Reconstruction:** No continuous SUHI raster exists; `mysuru_suhi_zones_approx_30m_cog.tif` / `.geojson` are marked **`"Approximate reconstruction – display only."`**, and all headline SUHI numbers (`−3.26 °C` / `−3.68 °C`) come from `Mysuru_V3_SUHI.csv`.
4. **Offline GEE Assets:** Live Earth Engine access is unavailable (`authentication not provided`); all layers run from locally verified native `EPSG:32643` COGs.

---

## 4. Final Home Cleanup & Re-Verification (2026-12-08)

- **UI Text Cleanup Applied:**
  - Removed the `"Mysuru Study Area · March – May 2024"` pill and the sentence `"Explore Sentinel-2 land-cover patterns and their relationship with Landsat 8/9 Land Surface Temperature across the Mysuru region."` from [HomePage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/HomePage.jsx), keeping only `Mysuru Heat Explorer`, subtitle `Thermal-Optical Remote Sensing for Urban Heat Island Identification using XGBoost`, a concise 1-sentence description, `StudyAreaVisual`, and `Explore Map` / `View Results` buttons (`aria-hidden="true"` on button icons).
  - Removed developer/uvicorn startup instructions from [App.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/App.jsx) fallback banner.
- **Final Verification (`task-991`, `npm run build` + `test_stage8_9_e2e.py`):**
  - `npm run build`: `0` errors (`6.75s`).
  - All `19` catalog downloads, `8` map PNGs, `9` chart PNGs, derived hotspot GeoTIFF, and `2` PDF endpoints verified HTTP `200` (`403` on `INVENTORY.md`, `pkl_loaded_on_server: false`).
  - All `15` routes, direct reloads, back/forward history, map search/basemap/zoom, dark/light theme toggle, Compare Locations `"Data not available"` guard, Home text cleanup checks, `Available Downloads (19 verified files)` UI check, and all `4` viewports (`1440×900`, `1366×768`, `768×1024`, `390×844`) passed with `0` console errors and `0` page exceptions.
