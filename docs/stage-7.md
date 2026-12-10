# Stage 7 Report — Model Performance & About Project Pages

**Date:** 2026-12-07  
**Routes Implemented:** `/model`, `/about`  
**Status:** Built & verified locally (STOPPING after Stage 7 for user approval before Stage 8/9)

---

## 1. Files Created & Modified

- **[backend/main.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/backend/main.py)** *(updated)*: Added read-only endpoint `GET /api/validation-points` reading exact coordinates and labels from `data/raw/evaluation/validation_points_v3 (1).csv` (`200` stratified points: `183` exact-case + `17` excluded lowercase rows). Zero `.pkl` files are loaded on the server (`pkl_loaded_on_server: false`).
- **[data_sources.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/data_sources.json)** *(updated)*: Documented `/api/validation-points` provenance for the spatial validation map.
- **[frontend/src/components/ValidationMap.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/components/ValidationMap.jsx)** *(new)*: Leaflet spatial map plotting all `200` independent validation points over the derived Mysuru footprint and 10 m V3 Land Cover raster with interactive popups and `All (200)` / `Exact-Case (183)` / `Excluded Lowercase (17)` filter toggles.
- **[frontend/src/pages/ModelPerformancePage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/ModelPerformancePage.jsx)** *(new — `/model`)*:
  - XGBoost V3 architecture, hyperparameters (`docs/model_v3_extracted.json`), and exact **9 predictor features** (`B2, B3, B4, B8, B11, B12, NDVI, NDBI, NDWI`) with explicit verification that **`LST is NOT an XGBoost predictor`**.
  - Verified training split (`8,427` samples across `689` populated polygons spanning IDs `0–689` with `poly_id = 28` empty; `6,000` train / `2,427` polygon-test split via `random < 0.7` / `>= 0.7`).
  - Recharts Class Distribution chart and Relative Gain Feature Importance chart (+ PNG export).
  - **Strictly separated Evaluation Sections:**
    - **Polygon-Based Test (`n = 2,427`):** Accuracy `97.65%`, Macro F1 `97.21%`, Kappa `0.9681`, 4×4 confusion matrix, and classification report.
    - **Independent Stratified Validation (`validation_points_v3 (1).csv`):** Primary **`183`-point exact-case** headline (`71.58%` accuracy, `71.92%` Macro F1, `0.617` Kappa, confusion matrix, per-class support) separated cleanly from the **`200`-point case-normalised** toggle (`73.50%` accuracy, `0.647` Kappa), plus explanation of the `17` excluded lowercase labels (`16` `'water'`, `1` `'bare Soil'`) and the `ValidationMap`.
- **[frontend/src/pages/AboutPage.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/pages/AboutPage.jsx)** *(new — `/about`)*:
  - Concise project abstract, 4 objectives, Mysuru study-area details (`6,307.30 km²` derived boundary, `6,206.35 km²` valid LST mask, Mar–May 2024), data sources table, technology stack, workflow overview, 5 scientific limitations, team members (`Shreya Bhat`, `Sneha G A`, `Yukta Gowda`; Guide `Janardhana Bhat K`), downloadable Project Report PDF, and full curated Downloads catalog (`/api/downloads/list`).
- **[frontend/src/App.jsx](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/frontend/src/App.jsx)** *(updated)*: Wired `/model` and `/about` routes cleanly while preserving the exact 4-item Header navigation.

---

## 2. Privacy & Verification Summary
- Zero Drive owner emails and zero references to `INVENTORY.md` in any rendered page or download item.
- `npm run build` passed (`0` errors).
- `test_stage7_cdp.py` verified `/model`, `/about`, `200` validation markers, `183` vs `200` separated validation tabs, `15+` verified downloads, PDF generation, desktop (`1440×900`) & mobile (`390×844`) zero overflow, Stages 3–6 regression checks, `0` console errors, and `0` page exceptions.
