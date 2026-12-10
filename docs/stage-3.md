# Stage 3 Report — Google Earth Engine Scripts, Collections & Asset Review

- **Date:** 2026-12-07
- **Primary Reference (supporting material):** `C:\Users\shrey\Downloads\MYSURU URBAN HEAT ISLAND PROJECT_GEE_Code.docx` (and `Friend_Water_Builtup.geojson`)
- **Live GEE Access Status:** **Inaccessible — authentication not provided** (per project decision; all web layers are served from exported Drive rasters via local master COGs).

---

## 1. Verification Against Section 4.2 Processing Facts

| Pipeline Element | Section 4.2 Spec | Verified in Local `.docx` GEE Script | Notes / Differences vs Final V3 Drive Exports |
|---|---|---|---|
| **Study-area boundary** | Reuse project boundary | `FAO/GAUL/2015/level2` (`ADM1_NAME='Karnataka'`, `ADM2_NAME='Mysore'`) | No boundary vector was exported to Drive; derived boundary will be extracted from V3 raster valid-pixel footprint (labelled `"derived"`). |
| **Date window** | `2024-03-01` to `2024-06-01` | `startDate = '2024-03-01'`, `endDate = '2024-06-01'` | Matches figure captions (`March–May 2024`). |
| **Sentinel-2 collection & masking** | `COPERNICUS/S2_SR_HARMONIZED`, cloud < 30%, `B2,B3,B4,B8,B11,B12`, SCL masking | Exact match: `CLOUDY_PIXEL_PERCENTAGE < 30`, SCL excludes `{3, 8, 9, 10, 11}`, reflectance scaled by `0.0001`, `.median()` composite | Matches `Mysuru_V3_Predictors_Combined.tif` bands 1–6 (`float32`, 10 m, `EPSG:32643`). |
| **Spectral indices** | `NDVI`, `NDBI`, `NDWI` | `NDVI=(B8-B4)/(B8+B4)`, `NDBI=(B11-B8)/(B11+B8)`, `NDWI=(B3-B8)/(B3+B8)` | Verified to `1.19e-7` against `Mysuru_V3_Predictors_Combined.tif` bands 7–9 in Stage 2. |
| **Landsat 8/9 LST** | `LANDSAT/LC08/C02/T1_L2` & `LC09`, `ST_B10 * 0.00341802 + 149.0 - 273.15` | Exact match: `LC08` merged with `LC09`, `CLOUD_COVER < 30`, `QA_PIXEL` bits 1–5 clear, `15 <= LST <= 60 °C`, `.median()` | Matches `mysuru_lst_2024.tif` (30 m, `EPSG:32643`, resampled from ~100 m native TIRS). |
| **Training sampling** | 4 classes (0–3), LST excluded from predictors | `water (0), vegetation (1), builtup (2), baresoil (3)`, zero-area filter, `sampleRegions(scale=10)`, `predictorBands` excludes `LST_Celsius` | `.docx` trains an initial GEE `smileRandomForest(150)` and exports `Mysuru_XGBoost_Training_Samples`. Final V3 pipeline exported `training_samples_v3.csv` (`poly_id`, `random`) and trained `XGBClassifier` offline in Python (`mysuru_xgboost_landcover_v3.pkl`). |
| **SUHI formulation** | Urban vs Rural zone comparison | `.docx` ends with whole-district anomaly `LST - meanTemperature` | Final V3 study replaced this with an Urban Core vs 2–10 km Rural Reference Ring (`Mysuru_V3_SUHI.csv` / `SUHI_Results_Table.csv`, `Figure_5_5_Urban_Rural_Masks.png`). |

---

## 2. GEE Assets & Export Reconciliation
- **Accessible GEE Assets:** None (`inaccessible: authentication not provided`).
- **Exported Drive Rasters Used Instead:**
  - `Mysuru_V3_Predictors_Combined.tif` (10 m Sentinel-2 optical + NDVI/NDBI/NDWI, 9 bands)
  - `Mysuru_V3_LandCover_Prediction.tif` (10 m V3 XGBoost Land Cover)
  - `Mysuru_V3_LandCover_30m.tif` (30 m V3 Land Cover)
  - `mysuru_lst_2024.tif` (30 m Landsat 8/9 LST)
  - `Mysuru_V3_Purity_30m.tif` (30 m sub-pixel class purity)
  - `Mysuru_Elevation_SRTM_30m.tif` (30 m SRTM elevation)
- **Incomplete / Missing GEE Scripts:** V2/V3 GEE export scripts (generating `Mysuru_V3_Purity_30m.tif`, `Mysuru_Elevation_SRTM_30m.tif`, and `Mysuru_V3_LandCover_30m.tif`) and the Python/Colab SUHI masking script are not in Drive.
