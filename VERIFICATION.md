# Stage 2 Verification Report — Mysuru Heat Explorer (`VERIFICATION.md`)

- **Verification Script:** [verify_stage2.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/scripts/verify_stage2.py)
- **Raw Output JSON:** [stage2_verification.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/docs/stage2_verification.json)
- **Model Extracted Metadata (no pickle loaded on server):** [model_v3_extracted.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/docs/model_v3_extracted.json)
- **Date:** 2026-12-07

---

## 1. Verification Table (Section 6 Leads vs. Original Files)

| Metric | Value in Section 6 Notes | Value Found in File / Computed | Source File | Match? |
|---|---|---|---|---|
| **Polygon-based test: Accuracy** | `97.65%` | **`97.6514%`** (`2,370 / 2,427`) | `mysuru_xgboost_landcover_v3.pkl` on `training_samples_v3.csv` (`random >= 0.7`, `n=2,427`) | **Exact match** |
| **Polygon-based test: Macro F1** | `97.21%` | **`97.2144%`** | Same (`random >= 0.7`, `n=2,427`) | **Exact match** |
| **Polygon-based test: Kappa** | `0.9681` | **`0.968116`** | Same (`random >= 0.7`, `n=2,427`) | **Exact match** |
| **Independent validation: Points** | `183 points` | **`183` exact-case rows** (out of `200` total rows; `17` rows have `'water'` / `'bare Soil'` lowercase typos) | `validation_points_v3 (1).csv` | **Reconciled** (`183` exact-case; `200` if case-normalized) |
| **Independent validation: Accuracy** | `71.58%` | **`71.5847%`** (`131/183`); `73.50%` (`147/200` case-normalized) | `validation_points_v3 (1).csv` | **Exact match** on `183` exact-case rows |
| **Independent validation: Kappa** | `0.617` | **`0.617047`** (`n=183`); `0.6467` (`n=200` case-normalized) | `validation_points_v3 (1).csv` | **Exact match** on `183` exact-case rows |
| **Class-wise Mean LST (All cells): Water** | `33.62 °C` | **`33.62 °C`** (`33.624554`, `141,528` px) | `Mysuru_V3_Classwise_LST.csv`, `District_Classwise_LST.csv`, `mysuru_lst_2024.tif` + `Mysuru_V3_LandCover_30m.tif` | **Exact match** |
| **Class-wise Mean LST (All cells): Vegetation** | `39.94 °C` | **`39.94 °C`** (`39.936024`, `2,095,569` px) | Same | **Exact match** |
| **Class-wise Mean LST (All cells): Built-up** | `43.46 °C` | **`43.46 °C`** (`43.462070`, `589,362` px) | Same | **Exact match** |
| **Class-wise Mean LST (All cells): Bare Soil** | `45.42 °C` | **`45.42 °C`** (`45.415375`, `4,069,480` px) | Same | **Exact match** |
| **Uniform cells share** | `73.0%` | **`72.97%`** (`5,031,996` px in CSV) vs **`73.16%`** (`5,044,756` px in `Mysuru_V3_Purity_30m.tif >= 0.88` & `Fig_LST_Boxplot.png`) | `Mysuru_V3_Classwise_LST.csv` vs `Mysuru_V3_Purity_30m.tif` & `Fig_LST_Boxplot.png` | **Close** (diff = 12,760 cells; see Note 4) |
| **Uniform Mean LST: Water** | `32.83 °C` | **`32.83 °C`** (CSV `32.83`, raster `32.8274`) | `Mysuru_V3_Classwise_LST.csv` & `mysuru_lst_2024.tif` | **Exact match** |
| **Uniform Mean LST: Vegetation** | `39.22 °C` | **`39.22 °C`** (CSV `39.22`, raster `39.2146`) | `Mysuru_V3_Classwise_LST.csv` vs raster (`0.005 °C` rounding/masking diff) | **Match** |
| **Uniform Mean LST: Built-up** | `43.51 °C` | **`43.51 °C`** (CSV `43.51`, raster `43.5080`) | `Mysuru_V3_Classwise_LST.csv` & `mysuru_lst_2024.tif` | **Exact match** |
| **Uniform Mean LST: Bare Soil** | `45.89 °C` | **`45.89 °C`** (CSV `45.89`, raster `45.8857`) | `Mysuru_V3_Classwise_LST.csv` & `mysuru_lst_2024.tif` | **Exact match** |
| **SUHI: All cells** | `−3.26 °C` (`42.20` vs `45.47 °C`) | **Conflicting files:** `−3.26 °C` (`42.20` vs `45.47`) in `Mysuru_V3_SUHI.csv`; **`−3.2903 °C`** (`42.1489` vs `45.4393`) in `SUHI_Results_Table.csv`; `−3.27 °C` in `Figure_5_6_SUHI_Results.png` | `Mysuru_V3_SUHI.csv` vs `SUHI_Results_Table.csv` | **Conflict** (do not mix; see Section 5) |
| **SUHI: High-purity cells** | `−3.68 °C` (`42.15` vs `45.83 °C`) | **Conflicting files:** `−3.68 °C` (`42.15` vs `45.83`) in `Mysuru_V3_SUHI.csv`; **`−3.6495 °C`** (`42.1489` vs `45.7984`) in `SUHI_Results_Table.csv` | `Mysuru_V3_SUHI.csv` vs `SUHI_Results_Table.csv` | **Conflict** (do not mix; see Section 5) |
| **SUHI Zone Areas** | Urban `78.4 km²`, Rural `218.4 km²` | `SUHI_Results_Table.csv`: All valid Urban `78.4278 km²`, Rural `218.4021 km²` (High-purity Rural `165.8079 km²`). `Mysuru_V3_SUHI.csv`: All Urban `115.35 km²`, Rural `215.37 km²` (High-purity Urban `78.43 km²`, Rural `163.63 km²`). | `SUHI_Results_Table.csv` vs `Mysuru_V3_SUHI.csv` | **Mixed-source lead** (area lead matches `SUHI_Results_Table.csv`; temp lead matches `Mysuru_V3_SUHI.csv`) |
| **Reference mockup class shares** | Water `2.1%`, Veg `14.9%`, Built-up `14.2%`, Bare Soil `68.8%` | **V3 10 m computed:** Water `1.99%`, Veg `29.90%`, Built-up `9.87%`, Bare Soil `58.24%`. **V3 30 m computed:** Water `2.02%`, Veg `30.20%`, Built-up `8.49%`, Bare Soil `59.29%`. | `Mysuru_V3_LandCover_Prediction.tif` (10 m), `Mysuru_V3_LandCover_30m.tif` (30 m) | **Mockup rejected** — use computed V3 values |
| **Reference mockup Max LST** | `44.2 °C` | **Raw Max: `56.12 °C`** (`56.1164`); **P99: `51.15 °C`**; P95: `49.28 °C`; Mean: `43.34 °C`; Min: `26.06 °C` | `mysuru_lst_2024.tif` | **Mockup rejected** — awaiting choice of raw max vs P99 (labelled) |

---

## 2. Predictor Band Names & `Mysuru_V3_Predictors_Combined.tif` Verification

1. **Band order confirmed from tile headers & model features:**
   `['B2', 'B3', 'B4', 'B8', 'B11', 'B12', 'NDVI', 'NDBI', 'NDWI']` (bands 1–9, `float32`, `EPSG:32643`, 10 m × 10 m).
   - `Mysuru_V3_XGBoost_Predictors-0000000000-0000011008.tif` explicitly stores `descriptions = ('B2', 'B3', 'B4', 'B8', 'B11', 'B12', 'NDVI', 'NDBI', 'NDWI')`.
   - `Mysuru_V3_Predictors_Combined.tif` has unnamed band descriptions `(None, ..., None)` in its GeoTIFF header, so verifying band order programmatically was essential.
2. **Exact tile-merge equivalence:**
   - Width check: `11008` (west tile) + `2263` (east tile) = `13271` (`Mysuru_V3_Predictors_Combined.tif` width). Height = `10167`. Extent = `[598570, 1297100, 731280, 1398770]`.
   - Pixel-by-pixel comparison of `Mysuru_V3_Predictors_Combined.tif[:, :, 11008:13271]` against `Mysuru_V3_XGBoost_Predictors-0000000000-0000011008.tif` across **all 9 bands** (`2,880,883` valid pixels per band): **`diff_pixels = 0` on all 9 bands** (`exact_match = True`).
3. **Western spectral index equation verification:**
   - Checked `7,072,097` valid pixels in the western region (`rows 2000..3024, cols 0..11008`) of `Mysuru_V3_Predictors_Combined.tif`:
     - `max |Band7 - (B8 - B4)/(B8 + B4)| = 1.19e-7` (NDVI)
     - `max |Band8 - (B11 - B8)/(B11 + B8)| = 5.96e-8` (NDBI)
     - `max |Band9 - (B3 - B8)/(B3 + B8)| = 1.19e-7` (NDWI)
   - Confirms `Mysuru_V3_Predictors_Combined.tif` is the exact merged V3 9-band mosaic in order `B2, B3, B4, B8, B11, B12, NDVI, NDBI, NDWI`.

---

## 3. Model Verification (`mysuru_xgboost_landcover_v3.pkl` & `training_samples_v3.csv`)

- **Safe Pickle Opcode Audit (`pickletools.dis`):**
  - `mysuru_feature_columns_v3.pkl`: plain Python list `['B2', 'B3', 'B4', 'B8', 'B11', 'B12', 'NDVI', 'NDBI', 'NDWI']` (`0` global opcodes).
  - `mysuru_xgboost_landcover_v3.pkl`: 3 `STACK_GLOBAL` references only; loaded offline in `.venv` into `XGBClassifier` and exported to static [model_v3_extracted.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/docs/model_v3_extracted.json) (will **not** be loaded on the public server).
- **Extracted Hyperparameters (`XGBClassifier`):**
  `n_estimators=200`, `max_depth=6`, `learning_rate=0.1`, `subsample=0.8`, `colsample_bytree=0.8`, `objective='multi:softmax'`, `num_class=4`, `eval_metric='mlogloss'`, `random_state=42`, `enable_categorical=True`.
- **Feature Importances (sklearn normalized gain / XGBoost booster gain):**
  - `NDBI`: `21.45%` (gain `21.16`)
  - `NDVI`: `19.43%` (gain `19.17`)
  - `B11`: `18.86%` (gain `18.60`)
  - `B2`: `13.59%` (gain `13.41`)
  - `NDWI`: `12.73%` (gain `12.56`)
  - `B8`: `5.76%` (gain `5.69`)
  - `B3`: `4.72%` (gain `4.65`)
  - `B4`: `2.11%` (gain `2.08`)
  - `B12`: `1.35%` (gain `1.33`)
- **Training Dataset (`training_samples_v3.csv`, Nov 27 copy):**
  - `8,427` pixel samples across `689` polygons: Water (`0`) `1,843` px / `149` polygons; Vegetation (`1`) `2,472` px / `200` polygons; Built-up (`2`) `1,729` px / `150` polygons; Bare Soil (`3`) `2,383` px / `190` polygons.
- **Polygon-Based Test Split Reproduction (`random >= 0.7`, `n = 2,427`):**
  - Train split (`random < 0.7`, `n = 6,000`) achieves `100.00%` accuracy (`0` errors). All `57` errors across `8,427` rows fall inside `random >= 0.7` (`n = 2,427`), reproducing Section 6 metrics exactly:
    - **Accuracy:** `97.65%` (`0.976514`)
    - **Macro F1:** `97.21%` (`0.972144`)
    - **Cohen's Kappa:** `0.9681` (`0.968116`)
    - **Confusion Matrix** (rows = true `[0, 1, 2, 3]`, cols = pred `[0, 1, 2, 3]`):
      - Water (`0`): `[606, 0, 0, 0]` (P `0.9934`, R `1.0000`, F1 `0.9967`)
      - Vegetation (`1`): `[0, 831, 0, 0]` (P `0.9905`, R `1.0000`, F1 `0.9952`)
      - Built-up (`2`): `[0, 0, 451, 16]` (P `0.9396`, R `0.9657`, F1 `0.9525`)
      - Bare Soil (`3`): `[4, 8, 29, 482]` (P `0.9679`, R `0.9216`, F1 `0.9442`)

---

## 4. Independent Validation Reconciliation (`validation_points_v3 (1).csv`)

- **Why 200 rows vs 183 points?**
  - `validation_points_v3 (1).csv` contains `200` stratified random points (`50` per `mapped_class`). Sampling `Mysuru_V3_LandCover_Prediction.tif` (10 m) at those coordinates matches `mapped_class` **`200 / 200`** (vs `170 / 200` on the 30 m raster).
  - `17` rows have non-standard lowercase `true_class` strings: `16` rows labelled `'water'` (all mapped as `Water`) and `1` row labelled `'bare Soil'` (mapped as `Water`).
  - Filtering to exact title-case labels (`['Water', 'Vegetation', 'Built-up', 'Bare Soil']`) leaves **`183` rows** (`200 - 17`), yielding **Accuracy = `71.58%` (`131/183`)**, **Kappa = `0.617` (`0.617047`)**, **Macro F1 = `71.92%`**:
    - Confusion matrix (rows = true, cols = mapped): Water `[30, 0, 0, 0]`, Vegetation `[2, 41, 10, 5]`, Built-up `[0, 0, 16, 1]`, Bare Soil `[1, 9, 24, 44]`.
  - If case-normalized across all `200` rows: **Accuracy = `73.50%` (`147/200`)**, **Kappa = `0.6467`**, **Macro F1 = `71.93%`**.
- **Why Polygon Test (`97.65%`) differs from Independent Validation (`71.58%`):**
  Polygon samples come from pure, visually unambiguous interior training polygons, whereas the 200 stratified points across the full district include mixed 10 m boundary pixels, fallow/bare agricultural fields, and built-up/bare-soil spectral overlap (`24` true Bare Soil points classified as Built-up; `9` true Bare Soil as Vegetation; `10` true Vegetation as Built-up).

---

## 5. Land Cover, LST, Purity & SUHI Discrepancy Notes

1. **V3 Land Cover Area & Shares (Computed from rasters):**
   - **10 m (`Mysuru_V3_LandCover_Prediction.tif`, `62,997,684` valid px = `6,299.77 km²`):** Water `1.99%` (`125.30 km²`), Vegetation `29.90%` (`1,883.73 km²`), Built-up `9.87%` (`621.91 km²`), Bare Soil `58.24%` (`3,668.83 km²`).
   - **30 m (`Mysuru_V3_LandCover_30m.tif`, `7,008,109` valid px = `6,307.30 km²`):** Water `2.02%` (`127.61 km²`), Vegetation `30.20%` (`1,905.09 km²`), Built-up `8.49%` (`535.32 km²`), Bare Soil `59.29%` (`3,739.28 km²`).
2. **LST Hotspots (`mysuru_lst_2024.tif`, `6,895,939` valid px = `6,206.35 km²`):**
   - `>= 43 °C` (default): `3,969,707` px = `3,572.74 km²` (`57.57%` of valid LST area).
   - `>= 45 °C`: `2,604,812` px = `2,344.33 km²` (`37.77%`).
   - `>= 48 °C`: `777,317` px = `699.59 km²` (`11.27%`).
3. **Uniform Cells Purity Check (`Mysuru_V3_Purity_30m.tif`):**
   - `Purity >= 0.88` (and `>= 8/9 = 0.8889`, since purity is fraction of 9 10m sub-pixels in a 30m cell) yields **`5,044,756` cells (`73.16%`)** — exact match to `Fig_LST_Boxplot.png` (`117,256; 1,501,310; 257,178; 3,169,012`). `Mysuru_V3_Classwise_LST.csv` reports `5,031,996` cells (`72.97%`), excluding `12,760` edge cells (likely `valid_share >= 0.99`).
4. **SUHI Conflict (`Mysuru_V3_SUHI.csv` vs `SUHI_Results_Table.csv`):**
   - `SUHI_Results_Table.csv` (Dec 3 12:39 UTC) matches `Urban_Rural_Composition.csv` (Dec 3 12:36 UTC) to the exact cell (`87,142` Urban cells = `78.4278 km²`, mean `42.14894 °C`; `242,669` Rural cells = `218.4021 km²`, mean `45.43928 °C`; SUHI = `−3.290340 °C`; High-purity SUHI = `−3.649498 °C`). Note: Rural zone is `81.37%` Bare Soil (`177.71 km²`, mean `46.21 °C`) and `18.63%` Vegetation (`40.69 km²`, mean `42.07 °C`), which explains the negative daytime SUHI (`Rural > Urban`).
   - `Mysuru_V3_SUHI.csv` (Dec 3 10:44 UTC) matches `Mysuru_V3_Rural_Distance_Analysis.csv` (`239,304` Rural cells, `215.37 km²`, mean `45.47 °C`) and `Figure_5_6_SUHI_Results.png` (`42.20` vs `45.47 °C`, `SUHI = −3.27 °C`), with Urban all-cells `128,162` (`115.35 km²`, `42.20 °C`) and High-purity Urban `87,142` (`78.43 km²`, `42.15 °C`, Rural `45.83 °C`, SUHI `−3.68 °C`).
   - **Rule enforced:** Both tables are preserved independently without mixing numbers; awaiting your selection of which table is FINAL before Stage 5 UI integration.
