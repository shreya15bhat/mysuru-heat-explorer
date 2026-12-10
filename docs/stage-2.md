# Stage 2 Report — Verification Summary

- **Date:** 2026-12-07
- **Deliverables:**
  - [VERIFICATION.md](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/VERIFICATION.md)
  - [stage2_verification.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/docs/stage2_verification.json)
  - [model_v3_extracted.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/docs/model_v3_extracted.json)
  - [verify_stage2.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/scripts/verify_stage2.py)

## Files Inspected & Data Verified
- Audited `mysuru_feature_columns_v3.pkl` and `mysuru_xgboost_landcover_v3.pkl` opcodes via `pickletools.dis` before loading offline; extracted hyperparameters, 9 feature columns, and feature importances into static JSON (`docs/model_v3_extracted.json`).
- Reproduced the exact polygon-based test metrics (`97.65%` accuracy, `97.21%` Macro F1, `0.9681` Kappa) from `training_samples_v3.csv` (`random >= 0.7`, `n = 2,427`) using `mysuru_xgboost_landcover_v3.pkl`.
- Verified `validation_points_v3 (1).csv` against `Mysuru_V3_LandCover_Prediction.tif` (`200/200` `mapped_class` match) and reconciled `200` rows vs `183` points (`17` rows have lowercase `'water'` or `'bare Soil'` strings; `183` exact-case rows give `71.58%` accuracy / `0.617` Kappa; all `200` case-normalized rows give `73.50%` accuracy / `0.6467` Kappa).
- Computed V3 land-cover areas/shares from both 10 m and 30 m V3 rasters, verified all-cell class-wise LST (`33.62, 39.94, 43.46, 45.42 °C`), verified uniform-cell purity threshold (`>= 0.88`, matching `Fig_LST_Boxplot.png` exactly and within 12,760 edge cells of `Mysuru_V3_Classwise_LST.csv`), and reconciled `SUHI_Results_Table.csv` vs `Mysuru_V3_SUHI.csv`.
- Confirmed `Mysuru_V3_Predictors_Combined.tif` band order (`B2, B3, B4, B8, B11, B12, NDVI, NDBI, NDWI`) and exact 0-diff match against `Mysuru_V3_XGBoost_Predictors-0000000000-0000011008.tif` across all 9 bands plus spectral index equations (`max_err <= 1.19e-7`).

## Decisions Needed Before Stage 3 & Stage 4
Please confirm your choices on the bracketed items from your previous message:
1. **Final SUHI Table:** `SUHI_Results_Table.csv` (Dec 3 12:39, matches `Urban_Rural_Composition.csv` exactly: `−3.29 °C` / `−3.65 °C`, `78.43` / `218.40 km²`) vs `Mysuru_V3_SUHI.csv` (Dec 3 10:44, matches `Figure_5_6_SUHI_Results.png` & `Rural_Distance_Analysis.csv`: `−3.26 °C` / `−3.68 °C`, `115.35` / `215.37 km²`).
2. **Independent Validation Display:** Use `183` exact-case points (`71.58%`, Kappa `0.617`) as primary with a note on the `17` lowercase rows (`200` case-normalized = `73.50%`), or vice versa?
3. **Max LST Stat Card:** Use **Raw Max (`56.12 °C`, labelled "Raw Max LST")** or **99th Percentile (`51.15 °C`, labelled "99th Percentile LST")**?
4. **Study-Area Boundary & Urban/Rural Zone Masks:** Confirm deriving the study-area boundary from the V3 raster valid-pixel footprint (labelled `"derived"`), and confirm whether we should provide a documented Urban Core + 2–10 km Rural Ring derivation rule for your approval (since no notebook or zone raster was uploaded to `data/raw/notebooks/`).
5. **Local Downloads Supporting Material & Reference Images:** Confirm whether to use `Downloads\MYSURU URBAN HEAT ISLAND PROJECT_GEE_Code.docx` and `Downloads\Friend_Water_Builtup.geojson` as supporting material, confirm team names (`Shreya Bhat`, `Sneha G A`, `Yukta Gowda`), and share the two UI reference images into `design/` before Stage 5.

---

## Redesign Stage 2 Addendum — 7-Point Scientific Verification & Clarifications (2026-12-07)

All 7 points below were verified directly against `data/raw/`, `data/processed/`, `VERIFICATION.md`, and `docs/model_v3_extracted.json` before Stage 3 UI/backend redesign edits:

1. **Predictor Count Correction (9 vs 11):**
   - Verified in `docs/model_v3_extracted.json` (extracted from `mysuru_feature_columns_v3.pkl`) and `Mysuru_V3_Predictors_Combined.tif` that the XGBoost V3 model uses **exactly 9 predictors**: `B2`, `B3`, `B4`, `B8`, `B11`, `B12`, `NDVI`, `NDBI`, `NDWI`.
   - Any earlier mention of "11 predictors" in UI copy or the Stage 2 redesign summary was erroneous and will be corrected to **9 predictors**.
   - `LST_Celsius` appears in `training_samples_v3.csv` strictly as a thermal reference/response variable and is **not** an XGBoost predictor.

2. **Training Polygons (689 vs 690) & 8,427-Sample Split (`6,000 / 2,427`):**
   - Verified in `data/raw/training/training_samples_v3.csv`: total rows = `8,427`.
   - `poly_id` spans `0` to `689` (`690` nominal integer IDs zero-indexed `0..689`), with **`689` unique populated polygon IDs** because **`poly_id = 28` is absent** (0 sampled pixels in the CSV). Both facts (`689` populated polygons spanning nominal IDs `0–689`, with ID `28` empty) will be documented clearly.
   - Train/test split is `random < 0.7` (**`6,000`** training pixels) and `random >= 0.7` (**`2,427`** polygon-based test pixels; `6,000 + 2,427 = 8,427`).

3. **Independent Validation (`183` Exact-Case vs `200` Case-Normalised):**
   - Source: `data/raw/evaluation/validation_points_v3 (1).csv` (`200` stratified points, `50` per `mapped_class`).
   - `17` rows contain non-standard lowercase `true_class` values: `16` rows `'water'` (all mapped as `Water`) and `1` row `'bare Soil'` (mapped as `Water`).
   - **Primary Headline (`n = 183` exact-case rows):** Accuracy **`71.58%`** (`131/183`), Kappa **`0.617`**, Macro F1 **`71.92%`** (`Water` support 30, `Vegetation` 58, `Built-up` 17, `Bare Soil` 78).
   - **Separate Secondary Reference (`n = 200` case-normalised rows):** Accuracy **`73.50%`** (`147/200`), Kappa **`0.6467`**, Macro F1 **`71.93%`**. Both tables/metrics will be shown separately and never mixed.

4. **Urban / Rural Area Reconciliation (`115.35 / 215.37 km²` vs `78.43 / 218.40 km²`):**
   - **`Mysuru_V3_SUHI.csv` (FINAL approved source, 2026-12-03 10:44 UTC):**
     - **All cells:** Urban `128,162` 30 m px = **`115.35 km²`** (`42.20 °C`); Rural `239,304` 30 m px = **`215.37 km²`** (`45.47 °C`); SUHI = **`−3.26 °C`** (Urban includes all valid-LST cells inside the urban core polygon; Rural matches `Mysuru_V3_Rural_Distance_Analysis.csv` `2–5 km` `95,289` + `5–10 km` `144,015` = `239,304` Vegetation + Bare Soil cells).
     - **High-purity cells (`purity >= 0.88`):** Urban `87,142` 30 m px = **`78.43 km²`** (`42.15 °C`); Rural `181,811` 30 m px = **`163.63 km²`** (`45.83 °C`); SUHI = **`−3.68 °C`**.
   - **`SUHI_Results_Table.csv` (Archived Alternate Run, 2026-12-03 12:39 UTC — Downloads only):**
     - Uses `87,142` (`78.4278 km²`) for Urban in both rows (`Urban_Rural_Composition.csv` excludes Water and applies high-purity to Urban in both rows) and `242,669` (`218.4021 km²`) Rural all-valid (`SUHI = −3.29 °C`).
   - All areas use exact native `EPSG:32643` 30 m pixel area ($N \times 0.0009\text{ km}^2$).

5. **Approximate Zone Layer Guardrail:**
   - `mysuru_suhi_zones_approx_30m_cog.tif` and `mysuru_suhi_zones_approx.geojson` are labelled **`"approximate reconstruction (display only)"`** and restricted to visual display only — never used for scientific zonal statistics, area computation, or exact zone classification.

6. **Study Area (`6,307.30 km²`) vs Valid LST Coverage (`6,206.35 km²`):**
   - `mysuru_boundary_derived_utm43n.geojson` (derived from `Mysuru_V3_LandCover_30m.tif` `!= 255` mask, `7,008,109` px $\times 0.0009\text{ km}^2$) = **`6,307.2981 km²`** (`10 m` `Mysuru_V3_LandCover_Prediction.tif`: `62,997,684` valid px = `6,299.7684 km²`).
   - `mysuru_lst_2024_30m_cog.tif` valid LST mask (`!= -9999.0` & finite): `6,895,939` px $\times 0.0009\text{ km}^2$ = **`6,206.3451 km²`** (`6,206.35 km²`). The `100.95 km²` (`112,170` 30 m px) difference comes from thermal cloud/water/sensor masking inside Mysuru.

7. **Hotspot Raster Status:**
   - **No standalone static hotspot `.tif` exists in `data/raw/rasters/`.** Hotspots are generated dynamically as documented derived outputs from `mysuru_lst_2024_30m_cog.tif` (valid mask `!= -9999.0 & isfinite`) using `LST >= threshold_c` (tiles via `/api/tiles/hotspots/{z}/{x}/{y}.png?threshold=...`; area/stats via `/api/hotspots`, e.g., `>= 43.0 °C` -> `3,572.74 km²`, `57.57%` of `6,206.35 km²`). A derived GeoTIFF export endpoint can also be provided and clearly labelled `"derived from mysuru_lst_2024_30m_cog.tif"`.
