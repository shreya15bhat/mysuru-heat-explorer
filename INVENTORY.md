# Stage 1 Inventory — Mysuru Heat Explorer (`UHI_Mini_Proj`)

- **Project Root Directory:** `C:\Users\shrey\.gemini\antigravity\scratch\mysuru-heat-explorer`
- **Google Drive Source Folder:** `UHI_Mini_Proj` (ID: `1_ziOTiwBWDarlDnDkCHZGHEnjI7dk5Q1`, Owner: `snehaambiga2006@gmail.com`)
- **Inspection Date:** 2026-12-07
- **Categories (1–12):** 1. GEE scripts | 2. Training datasets/CSVs | 3. XGBoost model files | 4. Feature-column files | 5. Evaluation/validation outputs | 6. Classified land-cover maps | 7. LST maps | 8. NDVI/NDBI/NDWI maps | 9. Urban/rural zone maps | 10. SUHI outputs | 11. Tables/charts/reports | 12. Images/documentation

---

## 1. Complete Google Drive Inventory

> **Note on duplicate Drive filenames:** `UHI_Mini_Proj` contains 4 distinct Drive files all named `training_samples_v2.csv` and 2 distinct Drive files named `training_samples_v3.csv`. Local copies in `data/raw/training/` preserve the newest file under its exact name and suffix older duplicates with `__<YYYYMMDD>_<shortId>` so none are overwritten.

| File Name | Drive Path | Type | Size | Modified Date (UTC) | Category | Proposed Website Feature | Confidence FINAL |
|---|---|---|---|---|---|---|---|
| `03_models` | `UHI_Mini_Proj/03_models` | Folder | — | 2026-11-05T18:57:41Z | 3, 4, 6 | Archive of v1/v2 models & LC outputs | Superseded by V3 |
| `07_report_figures` | `UHI_Mini_Proj/07_report_figures` | Folder | — | 2026-12-04T14:52:57Z | 11, 12 | Report figures & downloads | High (V3 report figures) |
| `Bengaluru_District_UHI_2024.tif` | `UHI_Mini_Proj/Bengaluru_District_UHI_2024.tif` | GeoTIFF | 574,364,377 B | 2026-09-29T10:55:57Z | 7, 8 | **Outside study area, not used** | Not used (wrong district) |
| `District_Classwise_LST.csv` | `UHI_Mini_Proj/District_Classwise_LST.csv` | CSV | 193 B | 2026-12-03T12:36:06Z | 5, 11 | Temperature / Land Cover class-wise LST | High (matches V3 All cells) |
| `Fig_LST.png` | `UHI_Mini_Proj/Fig_LST.png` | PNG | 3,814,820 B | 2026-12-03T12:52:38Z | 11, 12 | Downloads / Reference figure | Medium (superseded/paired with `Figure_5_2_LST.png`) |
| `Fig_LST_Boxplot.png` | `UHI_Mini_Proj/Fig_LST_Boxplot.png` | PNG | 201,291 B | 2026-12-03T14:07:47Z | 11, 12 | Temperature / Downloads reference chart | High (latest Dec 3 figure, uniform 30m cells) |
| `Fig_LST_Boxplot_Uniform.png` | `UHI_Mini_Proj/Fig_LST_Boxplot_Uniform.png` | PNG | 111,052 B | 2026-12-03T12:55:20Z | 11, 12 | Reference chart | Medium (earlier version of `Fig_LST_Boxplot.png`) |
| `model_comparison_v2.csv` | `UHI_Mini_Proj/model_comparison_v2.csv` | CSV | 99 B | 2026-11-20T10:39:38Z | 5, 11 | Model comparison reference (V2 XGBoost vs RF) | Low for V3 (V2 only) |
| `Mysuru_District_UHI_2024-0000000000-0000000000.tif` | `UHI_Mini_Proj/Mysuru_District_UHI_2024-...0000.tif` | GeoTIFF | 1,622,657,069 B | 2026-10-13T10:06:15Z | 7, 8 | Early optical+LST tile (west) | Low (superseded Oct 13 export) |
| `Mysuru_District_UHI_2024-0000000000-0000012544.tif` | `UHI_Mini_Proj/Mysuru_District_UHI_2024-...2544.tif` | GeoTIFF | 8,852,892 B | 2026-10-13T10:06:19Z | 7, 8 | Early optical+LST tile (east) | Low (superseded Oct 13 export) |
| `Mysuru_District_UHI_2024_v1-0000000000-0000000000.tif` | `UHI_Mini_Proj/Mysuru_District_UHI_2024_v1-...0000.tif` | GeoTIFF | 2,307,967,156 B | 2026-10-29T06:26:27Z | 7, 8 | Early v1 optical+LST tile (west) | Low (superseded Oct 29 export) |
| `Mysuru_District_UHI_2024_v1-0000000000-0000012544.tif` | `UHI_Mini_Proj/Mysuru_District_UHI_2024_v1-...2544.tif` | GeoTIFF | 12,512,024 B | 2026-10-29T06:26:28Z | 7, 8 | Early v1 optical+LST tile (east) | Low (superseded Oct 29 export) |
| `Mysuru_Elevation_SRTM_30m.tif` | `UHI_Mini_Proj/Mysuru_Elevation_SRTM_30m.tif` | GeoTIFF | 5,164,213 B | 2026-12-03T10:26:45Z | 12 | Supporting terrain layer / rural elevation check | High (only elevation raster, V3 date) |
| `mysuru_feature_columns_v3.pkl` | `UHI_Mini_Proj/mysuru_feature_columns_v3.pkl` | Pickle | 69 B | 2026-11-27T14:24:42Z | 4 | Model page ("Features Used") | High (latest V3, SHA-256 matches v1/v2) |
| `mysuru_lst_2024.tif` | `UHI_Mini_Proj/mysuru_lst_2024.tif` | GeoTIFF | 24,364,306 B | 2026-11-21T17:43:49Z | 7 | Home, Map Explorer, Temperature, SUHI, Hotspots | High (only standalone Mysuru LST 30m raster) |
| `Mysuru_V3_Classwise_LST.csv` | `UHI_Mini_Proj/Mysuru_V3_Classwise_LST.csv` | CSV | 601 B | 2026-12-03T06:45:04Z | 5, 11 | Temperature, Land Cover, Downloads | High (V3 all + uniform cells) |
| `Mysuru_V3_LandCover_30m.tif` | `UHI_Mini_Proj/Mysuru_V3_LandCover_30m.tif` | GeoTIFF | 897,978 B | 2026-12-03T06:45:04Z | 6 | 30m aligned V3 Land Cover (LST/SUHI analysis) | High (latest V3 30m, matches V3 CSVs) |
| `Mysuru_V3_LandCover_Map.png` | `UHI_Mini_Proj/Mysuru_V3_LandCover_Map.png` | PNG | 1,196,650 B | 2026-11-28T11:48:39Z | 12 | Preview figure | Superseded by `Mysuru_V3_LandCover_Map_Final.png` / `Figure_5_1` |
| `Mysuru_V3_LandCover_Map_Final.png` | `UHI_Mini_Proj/Mysuru_V3_LandCover_Map_Final.png` | PNG | 214,057 B | 2026-11-28T11:50:19Z | 12 | Preview figure | Superseded/paired with `Figure_5_1_LandCover.png` |
| `Mysuru_V3_LandCover_Prediction.tif` | `UHI_Mini_Proj/Mysuru_V3_LandCover_Prediction.tif` | GeoTIFF | 6,316,643 B | 2026-11-28T11:16:31Z | 6 | Home, Map Explorer, Land Cover (10m) | High (latest V3 10m prediction) |
| `Mysuru_V3_Predictors_Combined.tif` | `UHI_Mini_Proj/Mysuru_V3_Predictors_Combined.tif` | GeoTIFF | 2,334,594,842 B | 2026-11-28T11:12:00Z | 8 | Map Explorer (True Colour, NDVI, NDBI, NDWI) | High (combined V3 10m 9-band mosaic) |
| `Mysuru_V3_Purity_30m.tif` | `UHI_Mini_Proj/Mysuru_V3_Purity_30m.tif` | GeoTIFF | 3,094,273 B | 2026-12-03T06:45:04Z | 6, 9 | Uniform / High-purity cell masking | High (only purity raster, V3) |
| `Mysuru_V3_Rural_Distance_Analysis.csv` | `UHI_Mini_Proj/Mysuru_V3_Rural_Distance_Analysis.csv` | CSV | 290 B | 2026-12-03T11:46:41Z | 10, 11 | SUHI explanation & rural ring analysis | High (V3 Dec 3) |
| `Mysuru_V3_Rural_Landcover_Check.png` | `UHI_Mini_Proj/Mysuru_V3_Rural_Landcover_Check.png` | PNG | 917,053 B | 2026-12-03T11:50:53Z | 9, 12 | SUHI rural-ring diagnostic figure | High (V3 Dec 3) |
| `Mysuru_V3_SUHI.csv` | `UHI_Mini_Proj/Mysuru_V3_SUHI.csv` | CSV | 234 B | 2026-12-03T10:44:48Z | 10, 11 | SUHI metrics (earlier Dec 3 run) | **Conflicting** with `SUHI_Results_Table.csv` |
| `Mysuru_V3_SUHI_zones.png` | `UHI_Mini_Proj/Mysuru_V3_SUHI_zones.png` | PNG | 9,799,484 B | 2026-12-03T14:03:01Z | 9, 12 | Urban/rural reference map figure | Medium (see `Figure_5_5_Urban_Rural_Masks.png`) |
| `Mysuru_V3_XGBoost_Predictors-0000000000-0000000000.tif` | `UHI_Mini_Proj/Mysuru_V3_XGBoost_Predictors-...0000.tif` | GeoTIFF | 2,224,488,168 B | 2026-11-27T15:36:21Z | 8 | Source tile (west) for `Predictors_Combined` | Intermediate tile (merged in Combined) |
| `Mysuru_V3_XGBoost_Predictors-0000000000-0000011008.tif` | `UHI_Mini_Proj/Mysuru_V3_XGBoost_Predictors-...1008.tif` | GeoTIFF | 110,117,094 B | 2026-11-27T15:36:47Z | 8 | Source tile (east) for `Predictors_Combined` | Intermediate tile (merged in Combined) |
| `mysuru_xgb_predictors_2024-0000000000-0000000000.tif` | `UHI_Mini_Proj/mysuru_xgb_predictors_2024-...0000.tif` | GeoTIFF | 2,224,488,168 B | 2026-11-20T19:20:10Z | 8 | Early predictor tile (west) | Low (superseded Nov 20 export) |
| `mysuru_xgb_predictors_2024-0000000000-0000011008.tif` | `UHI_Mini_Proj/mysuru_xgb_predictors_2024-...1008.tif` | GeoTIFF | 110,117,094 B | 2026-11-20T19:20:11Z | 8 | Early predictor tile (east) | Low (superseded Nov 20 export) |
| `Mysuru_XGBoost_Classwise_LST_Results.csv` | `UHI_Mini_Proj/Mysuru_XGBoost_Classwise_LST_Results.csv` | CSV | 259 B | 2026-11-22T18:37:23Z | 5, 11 | V2 Classwise LST table | Low (superseded V2 output) |
| `Mysuru_XGBoost_Final_Predictors-0000000000-0000000000.tif` | `UHI_Mini_Proj/Mysuru_XGBoost_Final_Predictors-...0000.tif` | GeoTIFF | 2,224,514,596 B | 2026-11-22T17:56:47Z | 8 | V2 predictor tile (west, nodata=-9999) | Low (superseded by V3) |
| `Mysuru_XGBoost_Final_Predictors-0000000000-0000011008.tif` | `UHI_Mini_Proj/Mysuru_XGBoost_Final_Predictors-...1008.tif` | GeoTIFF | 110,121,613 B | 2026-11-22T17:56:48Z | 8 | V2 predictor tile (east, nodata=-9999) | Low (superseded by V3) |
| `mysuru_xgboost_landcover_v3.pkl` | `UHI_Mini_Proj/mysuru_xgboost_landcover_v3.pkl` | Pickle | 960,974 B | 2026-11-27T14:24:42Z | 3 | Model page (offline JSON extraction only) | High (latest V3 model) |
| `reference_points_v1.csv` | `UHI_Mini_Proj/reference_points_v1.csv` | CSV | 2,082 B | 2026-10-13T09:57:55Z | 2 | Named landmark reference points (11 pts) | Medium (early Oct 13 landmarks) |
| `SUHI_Results_Table.csv` | `UHI_Mini_Proj/SUHI_Results_Table.csv` | CSV | 273 B | 2026-12-03T12:39:16Z | 10, 11 | Home & SUHI page metrics | **Conflicting** with `Mysuru_V3_SUHI.csv` (latest Dec 3 12:39, matches Sec 6 area 78.4/218.4 km²) |
| `training_samples_v2.csv` (id `1LwJG4...`) | `UHI_Mini_Proj/training_samples_v2.csv` | CSV | 935,530 B | 2026-11-22T17:35:23Z | 2 | V2 training samples (7,383 rows) | Superseded by `training_samples_v3.csv` |
| `training_samples_v2.csv` (id `1K5w-F...`) | `UHI_Mini_Proj/training_samples_v2.csv` | CSV | 935,530 B | 2026-11-21T17:30:48Z | 2 | Duplicate V2 training samples (7,383 rows) | Superseded |
| `training_samples_v2.csv` (id `1O-uU4...`) | `UHI_Mini_Proj/training_samples_v2.csv` | CSV | 935,530 B | 2026-11-20T10:20:02Z | 2 | Duplicate V2 training samples (7,383 rows) | Superseded |
| `training_samples_v2.csv` (id `1az5cA...`) | `UHI_Mini_Proj/training_samples_v2.csv` | CSV | 1,046,940 B | 2026-11-12T07:23:58Z | 2 | Earlier V2 training samples (7,612 rows) | Superseded |
| `training_samples_v3.csv` (id `1NS84D...`) | `UHI_Mini_Proj/training_samples_v3.csv` | CSV | 1,067,898 B | 2026-11-27T14:08:56Z | 2 | Model page dataset stats (8,427 rows) | High (latest V3 Nov 27) |
| `training_samples_v3.csv` (id `11zFrq...`) | `UHI_Mini_Proj/training_samples_v3.csv` | CSV | 1,068,589 B | 2026-11-26T07:40:38Z | 2 | Earlier V3 training samples (8,427 rows, diff random col) | Superseded by Nov 27 copy |
| `Urban_Rural_Composition.csv` | `UHI_Mini_Proj/Urban_Rural_Composition.csv` | CSV | 267 B | 2026-12-03T12:36:06Z | 10, 11 | SUHI page zone land-cover breakdown | High (matches `SUHI_Results_Table.csv` sums) |
| `validation_points_v3 (1).csv` | `UHI_Mini_Proj/validation_points_v3 (1).csv` | CSV | 9,370 B | 2026-12-02T19:23:16Z | 5 | Model page Independent Validation (200 rows, labelled) | High (labelled `true_class`) |
| `validation_points_v3.csv` | `UHI_Mini_Proj/validation_points_v3.csv` | CSV | 10,057 B | 2026-11-30T16:10:30Z | 5 | Unlabelled validation template (`true_class=NaN`) | Superseded by `(1).csv` |
| `landcover_outputs` | `UHI_Mini_Proj/03_models/landcover_outputs` | Folder | — | 2026-11-21T16:58:18Z | 6 | V1/early LC exports | **Conflicting** with `landcover_outputs_v2` (pixel-identical); superseded by V3 |
| `landcover_outputs_v2` | `UHI_Mini_Proj/03_models/landcover_outputs_v2` | Folder | — | 2026-11-22T18:05:36Z | 6 | V2 LC exports | **Conflicting** with `landcover_outputs` (pixel-identical); superseded by V3 |
| `mysuru_feature_columns.pkl` | `UHI_Mini_Proj/03_models/mysuru_feature_columns.pkl` | Pickle | 69 B | 2026-11-05T18:57:41Z | 4 | V1 feature columns | Superseded (identical SHA-256 to v3) |
| `mysuru_feature_columns_v2.pkl` | `UHI_Mini_Proj/03_models/mysuru_feature_columns_v2.pkl` | Pickle | 69 B | 2026-11-20T10:39:56Z | 4 | V2 feature columns | Superseded (identical SHA-256 to v3) |
| `mysuru_xgboost_landcover.pkl` | `UHI_Mini_Proj/03_models/mysuru_xgboost_landcover.pkl` | Pickle | 795,172 B | 2026-11-05T18:57:41Z | 3 | V1 XGBoost model | Superseded by `v3.pkl` |
| `mysuru_xgboost_landcover_v2.pkl` | `UHI_Mini_Proj/03_models/mysuru_xgboost_landcover_v2.pkl` | Pickle | 749,437 B | 2026-11-20T10:39:56Z | 3 | V2 XGBoost model | Superseded by `v3.pkl` |
| `Mysuru_Final_XGBoost_LandCover.tif` | `.../landcover_outputs/Mysuru_Final_XGBoost_LandCover.tif` | GeoTIFF | 6,118,633 B | 2026-11-21T17:10:11Z | 6 | V1 10m LC mosaic | **Pixel-identical to V2**; superseded by V3 |
| `Mysuru_LandCover_Aligned_30m.tif` | `.../landcover_outputs/Mysuru_LandCover_Aligned_30m.tif` | GeoTIFF | 853,857 B | 2026-11-21T18:05:19Z | 6 | V1 30m LC | **Pixel-identical to V2**; superseded by V3 |
| `mysuru_xgb_landcover_2024-...0000.tif` | `.../landcover_outputs/mysuru_xgb_landcover_2024-...0000.tif` | GeoTIFF | 5,597,561 B | 2026-11-21T17:08:29Z | 6 | V1 10m LC tile (west) | **Pixel-identical to V2**; superseded by V3 |
| `mysuru_xgb_landcover_2024-...1008.tif` | `.../landcover_outputs/mysuru_xgb_landcover_2024-...1008.tif` | GeoTIFF | 521,704 B | 2026-11-21T17:08:23Z | 6 | V1 10m LC tile (east) | **Pixel-identical to V2**; superseded by V3 |
| `Mysuru_Final_XGBoost_LandCover_V2.tif` | `.../landcover_outputs_v2/Mysuru_Final_XGBoost_LandCover_V2.tif` | GeoTIFF | 6,118,751 B | 2026-11-22T18:19:57Z | 6 | V2 10m LC mosaic | **Pixel-identical to V1**; superseded by V3 |
| `Mysuru_LandCover_Aligned_30m_V2.tif` | `.../landcover_outputs_v2/Mysuru_LandCover_Aligned_30m_V2.tif` | GeoTIFF | 853,857 B | 2026-11-22T18:34:52Z | 6 | V2 30m LC | **Pixel-identical to V1**; superseded by V3 |
| `Mysuru_XGBoost_V2_LandCover-...0000.tif` | `.../landcover_outputs_v2/Mysuru_XGBoost_V2_LandCover-...0000.tif` | GeoTIFF | 5,597,561 B | 2026-11-22T18:15:53Z | 6 | V2 10m LC tile (west) | **Pixel-identical to V1**; superseded by V3 |
| `Mysuru_XGBoost_V2_LandCover-...1008.tif` | `.../landcover_outputs_v2/Mysuru_XGBoost_V2_LandCover-...1008.tif` | GeoTIFF | 521,704 B | 2026-11-22T18:15:47Z | 6 | V2 10m LC tile (east) | **Pixel-identical to V1**; superseded by V3 |
| `Figure_5_1_LandCover.png` | `UHI_Mini_Proj/07_report_figures/Figure_5_1_LandCover.png` | PNG | 3,324,128 B | 2026-12-04T14:53:44Z | 11, 12 | Report figure / Downloads | High (Dec 4 report figure) |
| `Figure_5_2_LST.png` | `UHI_Mini_Proj/07_report_figures/Figure_5_2_LST.png` | PNG | 2,592,611 B | 2026-12-04T14:54:36Z | 11, 12 | Report figure / Downloads | High (Dec 4 report figure) |
| `Figure_5_3_Model_Evaluation.png` | `UHI_Mini_Proj/07_report_figures/Figure_5_3_Model_Evaluation.png` | PNG | 86,049 B | 2026-12-04T14:55:27Z | 5, 11 | Report figure (V2 vs V3 bar chart) | High (Dec 4 report figure) |
| `Figure_5_4_Classwise_LST.png` | `UHI_Mini_Proj/07_report_figures/Figure_5_4_Classwise_LST.png` | PNG | 98,266 B | 2026-12-04T14:56:25Z | 11, 12 | Report figure (All-cell class LST) | High (Dec 4 report figure) |
| `Figure_5_5_Urban_Rural_Masks.png` | `UHI_Mini_Proj/07_report_figures/Figure_5_5_Urban_Rural_Masks.png` | PNG | 3,129,131 B | 2026-12-04T15:41:53Z | 9, 11 | Report figure (Urban core + 2–10 km rural ring) | High (Dec 4 report figure) |
| `Figure_5_6_SUHI_Results.png` | `UHI_Mini_Proj/07_report_figures/Figure_5_6_SUHI_Results.png` | PNG | 93,390 B | 2026-12-04T16:07:05Z | 10, 11 | Report figure (42.20 vs 45.47 °C, SUHI −3.27 °C) | High (Dec 4 report figure; check against `SUHI_Results_Table.csv`) |
| `Figure_5_7_Uniform_LST.png` | `UHI_Mini_Proj/07_report_figures/Figure_5_7_Uniform_LST.png` | PNG | 126,606 B | 2026-12-04T16:07:20Z | 11, 12 | Report figure (Uniform-cell class LST, 73.0% share) | High (Dec 4 report figure) |

### Local Project-Related Files Found Outside Drive (in `C:\Users\shrey\Downloads`)
- `MYSURU URBAN HEAT ISLAND PROJECT_GEE_Code.docx` (modified 2026-11-11): Early GEE script using `FAO/GAUL/2015/level2`, `COPERNICUS/S2_SR_HARMONIZED`, `LANDSAT/LC08/C02/T1_L2`, `LANDSAT/LC09/C02/T1_L2`, Random Forest (150 trees), and `Export.table.toDrive` for `Mysuru_XGBoost_Training_Samples`.
- `Thermal-Optical-Remote-Sensing-for-UHI-Identification-using-XGBoost.pptx` & `(1).pptx` (modified 2026-10-07 / 2026-10-08): Academic presentation slides.
- `Friend_Water_Builtup.geojson` (modified 2026-10-29): Training polygons (`class 0 water`, `class 3 builtup`).

---

## 2. Raster Metadata (All 24 GeoTIFFs)

> **Date Range Note:** None of the 24 GeoTIFF headers contain embedded acquisition date tags (`tags: {'AREA_OR_POINT': 'Area'}`). The March–May 2024 period (`2024-03-01` to `2024-06-01`) comes from the local GEE script and the figure captions (`Figure_5_5`, `Fig_LST.png`, `Fig_LST_Boxplot.png`).
> **Large-Raster Value Range Note:** For the 5 rasters `> 1.5 GB` that were not downloaded in full during Stage 1, CRS/resolution/extent/bands/nodata were read from the GeoTIFF header via ~35–43 MB prefix reads, and value ranges are marked `sampled (first ~35 MB prefix)` or `not yet computed (full pass at Stage 4)`.

| Raster File | CRS | Res (m) | W × H | Extent (Native EPSG:32643 `[L, B, R, T]`) | Extent (WGS84 `[W, S, E, N]`) | Bands / Band Names | Nodata | Value Range & Class IDs |
|---|---|---|---|---|---|---|---|---|
| `Mysuru_V3_LandCover_Prediction.tif` | EPSG:32643 | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `[75.90456, 11.72576, 77.12933, 12.65152]` | 1 (`None`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 1,252,980; `1`: 18,837,281; `2`: 6,219,135; `3`: 36,688,288 |
| `Mysuru_V3_LandCover_30m.tif` | EPSG:32643 | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `[75.90447, 11.72558, 77.12933, 12.65161]` | 1 (`None`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 141,786; `1`: 2,116,763; `2`: 594,801; `3`: 4,154,759 |
| `mysuru_lst_2024.tif` | EPSG:32643 | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `[75.90447, 11.72558, 77.12933, 12.65161]` | 1 (`LST_Celsius`, float32) | -9999.0 | Exact: `26.0617` to `56.1164 °C` (mean `43.3414`, valid 6,895,939 px) |
| `Mysuru_V3_Purity_30m.tif` | EPSG:32643 | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `[75.90447, 11.72558, 77.12933, 12.65161]` | 1 (`None`, float32) | None | Exact: `0.0` to `1.0` (mean `0.4192`, 14,997,360 px) |
| `Mysuru_Elevation_SRTM_30m.tif` | EPSG:32643 | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `[75.90447, 11.72558, 77.12933, 12.65161]` | 1 (`elevation`, int16) | None | Exact: `0` to `1318 m` (mean `357.45 m`, includes 0 outside mask) |
| `Mysuru_V3_Predictors_Combined.tif` | EPSG:32643 | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `[75.90456, 11.72576, 77.12933, 12.65152]` | 9 (unnamed in header; `B2,B3,B4,B8,B11,B12,NDVI,NDBI,NDWI` by tile match, float32) | None (NaN) | Exact: B1 `0.014..1.382`, B7(NDVI) `-1.0..0.915`, B8(NDBI) `-0.756..1.0`, B9(NDWI) `-0.831..1.0` |
| `Mysuru_V3_XGBoost_Predictors-...0000.tif` | EPSG:32643 | 10×10 | 11008×10167 | `[598570, 1297100, 708650, 1398770]` | `[75.90456, 11.72723, 76.92107, 12.65152]` | 9 (`B2,B3,B4,B8,B11,B12,NDVI,NDBI,NDWI`, float32) | None (NaN) | Sampled (first ~35 MB prefix): B2 `0.026..0.297`, NDVI `-0.280..0.839`, NDBI `-0.559..0.568`, NDWI `-0.759..0.413`; full pass not yet computed (at Stage 4 if needed) |
| `Mysuru_V3_XGBoost_Predictors-...1008.tif` | EPSG:32643 | 10×10 | 2263×10167 | `[708650, 1297100, 731280, 1398770]` | `[76.91447, 11.72576, 77.12933, 12.64614]` | 9 (`B2,B3,B4,B8,B11,B12,NDVI,NDBI,NDWI`, float32) | None (NaN) | Exact: B2 `0.016..0.453`, NDVI `-0.461..0.906`, NDBI `-0.698..0.667`, NDWI `-0.793..0.580` |
| `mysuru_xgb_predictors_2024-...0000.tif` | EPSG:32643 | 10×10 | 11008×10167 | `[598570, 1297100, 708650, 1398770]` | `[75.90456, 11.72723, 76.92107, 12.65152]` | 9 (`B2,B3,B4,B8,B11,B12,NDVI,NDBI,NDWI`, float32) | None (NaN) | Sampled (first ~35 MB prefix): B2 `0.026..0.297`, NDVI `-0.280..0.839`; full pass not yet computed (Stage 4) |
| `mysuru_xgb_predictors_2024-...1008.tif` | EPSG:32643 | 10×10 | 2263×10167 | `[708650, 1297100, 731280, 1398770]` | `[76.91447, 11.72576, 77.12933, 12.64614]` | 9 (`B2,B3,B4,B8,B11,B12,NDVI,NDBI,NDWI`, float32) | None (NaN) | Exact: identical NDVI to V3 east tile; NDVI `-0.461..0.906` |
| `Mysuru_XGBoost_Final_Predictors-...0000.tif` | EPSG:32643 | 10×10 | 11008×10167 | `[598570, 1297100, 708650, 1398770]` | `[75.90456, 11.72723, 76.92107, 12.65152]` | 9 (`B2,B3,B4,B8,B11,B12,NDVI,NDBI,NDWI`, float32) | -9999.0 | Sampled (first ~35 MB prefix): B2 `0.026..0.297`, NDVI `-0.280..0.839`; full pass not yet computed (Stage 4) |
| `Mysuru_XGBoost_Final_Predictors-...1008.tif` | EPSG:32643 | 10×10 | 2263×10167 | `[708650, 1297100, 731280, 1398770]` | `[76.91447, 11.72576, 77.12933, 12.64614]` | 9 (`B2,B3,B4,B8,B11,B12,NDVI,NDBI,NDWI`, float32) | -9999.0 | Exact: B2 `0.016..0.453`, NDVI `-0.461..0.906`, NDBI `-0.698..0.667`, NDWI `-0.793..0.580` |
| `Mysuru_District_UHI_2024-...0000.tif` | EPSG:32643 | 10×10 | 12544×10167 | `[598570, 1297100, 724010, 1398770]` | `[75.90456, 11.72625, 77.06243, 12.65152]` | 7 (`B2,B3,B4,B8,B11,B12,LST_Celsius`, float32) | None (NaN) | Sampled (first ~35 MB prefix): B2 `0.027..0.306`, LST `31.29..52.81 °C`; full pass not yet computed (Stage 4) |
| `Mysuru_District_UHI_2024-...2544.tif` | EPSG:32643 | 10×10 | 727×10167 | `[724010, 1297100, 731280, 1398770]` | `[77.05534, 11.72576, 77.12933, 12.64508]` | 7 (`B2,B3,B4,B8,B11,B12,LST_Celsius`, float32) | None (NaN) | Exact: B2 `0.021..0.400`, LST `30.397..53.338 °C` |
| `Mysuru_District_UHI_2024_v1-...0000.tif` | EPSG:32643 | 10×10 | 12544×10167 | `[598570, 1297100, 724010, 1398770]` | `[75.90456, 11.72625, 77.06243, 12.65152]` | 7 (`B2,B3,B4,B8,B11,B12,LST_Celsius`, float32) | None | Not yet computed (first 40 MB prefix rows were all masked/nodata border; full pass at Stage 4 if needed) |
| `Mysuru_District_UHI_2024_v1-...2544.tif` | EPSG:32643 | 10×10 | 727×10167 | `[724010, 1297100, 731280, 1398770]` | `[77.05534, 11.72576, 77.12933, 12.64508]` | 7 (`B2,B3,B4,B8,B11,B12,LST_Celsius`, float32) | None (NaN) | Exact: B2 `0.022..0.453`, LST `30.253..53.231 °C` |
| `landcover_outputs/Mysuru_Final_XGBoost_LandCover.tif` | EPSG:32643 | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `[75.90456, 11.72576, 77.12933, 12.65152]` | 1 (`None`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 1,300,178; `1`: 9,399,894; `2`: 8,946,760; `3`: 43,350,852 |
| `landcover_outputs/Mysuru_LandCover_Aligned_30m.tif` | EPSG:32643 | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `[75.90447, 11.72558, 77.12933, 12.65161]` | 1 (`LandCover`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 144,753; `1`: 1,037,494; `2`: 884,380; `3`: 4,941,482 |
| `landcover_outputs/mysuru_xgb_landcover_2024-...0000.tif` | EPSG:32643 | 10×10 | 11008×10167 | `[598570, 1297100, 708650, 1398770]` | `[75.90456, 11.72723, 76.92107, 12.65152]` | 1 (`LandCover`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 1,190,067; `1`: 8,977,495; `2`: 7,807,964; `3`: 42,141,275 |
| `landcover_outputs/mysuru_xgb_landcover_2024-...1008.tif` | EPSG:32643 | 10×10 | 2263×10167 | `[708650, 1297100, 731280, 1398770]` | `[76.91447, 11.72576, 77.12933, 12.64614]` | 1 (`LandCover`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 110,111; `1`: 422,399; `2`: 1,138,796; `3`: 1,209,577 |
| `landcover_outputs_v2/Mysuru_Final_XGBoost_LandCover_V2.tif` | EPSG:32643 | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `[75.90456, 11.72576, 77.12933, 12.65152]` | 1 (`LandCover`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 1,300,178; `1`: 9,399,894; `2`: 8,946,760; `3`: 43,350,852 |
| `landcover_outputs_v2/Mysuru_LandCover_Aligned_30m_V2.tif` | EPSG:32643 | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `[75.90447, 11.72558, 77.12933, 12.65161]` | 1 (`LandCover`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 144,753; `1`: 1,037,494; `2`: 884,380; `3`: 4,941,482 |
| `landcover_outputs_v2/Mysuru_XGBoost_V2_LandCover-...0000.tif` | EPSG:32643 | 10×10 | 11008×10167 | `[598570, 1297100, 708650, 1398770]` | `[75.90456, 11.72723, 76.92107, 12.65152]` | 1 (`LandCover`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 1,190,067; `1`: 8,977,495; `2`: 7,807,964; `3`: 42,141,275 |
| `landcover_outputs_v2/Mysuru_XGBoost_V2_LandCover-...1008.tif` | EPSG:32643 | 10×10 | 2263×10167 | `[708650, 1297100, 731280, 1398770]` | `[76.91447, 11.72576, 77.12933, 12.64614]` | 1 (`LandCover`, uint8) | 255.0 | `0..3`; Class IDs: `0`: 110,111; `1`: 422,399; `2`: 1,138,796; `3`: 1,209,577 |
| `Bengaluru_District_UHI_2024.tif` | EPSG:32643 | 10×10 | 5478×6361 | `[751920, 1399630, 806700, 1463240]` | `[77.31932, 12.64587, 77.82974, 13.22547]` | 7 (`B2,B3,B4,B8,B11,B12,LST_Celsius`, float32) | None (NaN) | **Outside study area, not used** (Bengaluru; LST `27.88..55.78 °C`) |

### Raster Alignment Check
1. **Common CRS:** All 24 rasters use `EPSG:32643` (WGS 84 / UTM zone 43N).
2. **10 m Mysuru District Grid (`13271 × 10167`, `bounds=[598570, 1297100, 731280, 1398770]`):** Shared identically by `Mysuru_V3_LandCover_Prediction.tif`, `Mysuru_V3_Predictors_Combined.tif`, `Mysuru_Final_XGBoost_LandCover.tif`, and `Mysuru_Final_XGBoost_LandCover_V2.tif` (with `62,997,684` valid pixels inside the district boundary across both `Prediction` and `Predictors_Combined`). All split-tile pairs (`598570..708650` + `708650..731280` and `598570..724010` + `724010..731280`) partition this exact extent cleanly.
3. **30 m Mysuru District Grid (`4424 × 3390`, `bounds=[598560, 1297080, 731280, 1398780]`):** Shared identically by `mysuru_lst_2024.tif`, `Mysuru_V3_LandCover_30m.tif`, `Mysuru_V3_Purity_30m.tif`, `Mysuru_Elevation_SRTM_30m.tif`, `Mysuru_LandCover_Aligned_30m.tif`, and `Mysuru_LandCover_Aligned_30m_V2.tif`. Note the 30 m grid is aligned to 30 m multiples (`598560 = 19952×30`, `1297080 = 43236×30`, `731280 = 24376×30`, `1398780 = 46626×30`), enclosing the 10 m grid (`598570..731280`, `1297100..1398770`) with 10 m padding on W/S/N edges.
4. **Valid Pixel Difference (LST vs Land Cover 30 m):** `Mysuru_V3_LandCover_30m.tif` has `7,008,109` valid pixels, whereas `mysuru_lst_2024.tif` has `6,895,939` valid pixels (`112,170` fewer due to Landsat cloud/QA masking gap visible in `Fig_LST.png`). Notice `141528 + 2095569 + 589362 + 4069480 = 6,895,939` in `District_Classwise_LST.csv` & `Mysuru_V3_Classwise_LST.csv`.
5. **Out-of-Study-Area File:** `Bengaluru_District_UHI_2024.tif` (`751920..806700`, `1399630..1463240`) covers Bengaluru, **outside study area, not used**.

---

## 3. Conflicting & Duplicate Versions (For Your Decision)

1. **`landcover_outputs/` vs `landcover_outputs_v2/` vs `Mysuru_V3_LandCover_*`:**
   - Programmatic comparison (`np.array_equal`) confirms **all 4 raster pairs in `landcover_outputs/` and `landcover_outputs_v2/` are 100% pixel-identical (`diff_pixels = 0`)**. Between these two folders alone, there is no pixel difference (`landcover_outputs_v2` was exported 1 day later on 2026-11-22 with band name `LandCover` explicitly set in the mosaic).
   - However, **both `landcover_outputs/` and `landcover_outputs_v2/` differ from `Mysuru_V3_LandCover_Prediction.tif` (13,887,331 pixels differ at 10 m)** and from `Mysuru_V3_LandCover_30m.tif`. `Mysuru_V3_LandCover_30m.tif` + `mysuru_lst_2024.tif` match the V3 CSVs (`District_Classwise_LST.csv`, `Mysuru_V3_Classwise_LST.csv`, 6,895,939 intersection cells), whereas `Mysuru_LandCover_Aligned_30m*.tif` matches the older `Mysuru_XGBoost_Classwise_LST_Results.csv` (V2).
   - **Flagged for your decision:** Confirm `Mysuru_V3_LandCover_Prediction.tif` (10 m) and `Mysuru_V3_LandCover_30m.tif` (30 m) as the FINAL land-cover maps, and confirm archiving `landcover_outputs/` and `landcover_outputs_v2/` as superseded versions.
2. **`Mysuru_V3_SUHI.csv` vs `SUHI_Results_Table.csv` vs `Figure_5_6_SUHI_Results.png`:**
   - `Mysuru_V3_SUHI.csv` (2026-12-03 10:44 UTC): All cells Urban 128,162 px (`115.35 km²`, `42.20 °C`) vs Rural 239,304 px (`215.37 km²`, `45.47 °C`), **SUHI = −3.26 °C** (and `Figure_5_6_SUHI_Results.png` plots `42.20` vs `45.47 °C`, `SUHI = −3.27 °C`); High-purity Urban 87,142 px (`78.43 km²`, `42.15 °C`) vs Rural 181,811 px (`163.63 km²`, `45.83 °C`), **SUHI = −3.68 °C**.
   - `SUHI_Results_Table.csv` (2026-12-03 12:39 UTC, ~2 hours later): All valid cells Urban 87,142 px (`78.4278 km²`, `42.14894 °C`) vs Rural 242,669 px (`218.4021 km²`, `45.43928 °C`), **SUHI = −3.290340 °C**; High-purity Urban 87,142 px (`78.4278 km²`, `42.14894 °C`) vs Rural 184,231 px (`165.8079 km²`, `45.79844 °C`), **SUHI = −3.649498 °C**. Notice `Urban_Rural_Composition.csv` (2026-12-03 12:36 UTC) sums to Urban 87,142 px (`78.4278 km²`) and Rural 242,669 px (`218.4021 km²`), matching `SUHI_Results_Table.csv` AND matching the Section 6 area leads (`78.4 km²`, `218.4 km²`), while the Section 6 SUHI temperature leads (`−3.26 °C`, `−3.68 °C`, `42.20`, `45.47`, `42.15`, `45.83`) match `Mysuru_V3_SUHI.csv`!
   - **Flagged for your decision:** Which SUHI table (`SUHI_Results_Table.csv` vs `Mysuru_V3_SUHI.csv`) should be treated as FINAL?
3. **`training_samples_v2.csv` (×4) & `training_samples_v3.csv` (×2):**
   - `training_samples_v3.csv` (2026-11-27, 8,427 rows) vs earlier `2026-11-26` copy (8,427 rows, different `random` column values).
4. **`validation_points_v3.csv` vs `validation_points_v3 (1).csv`:**
   - `validation_points_v3.csv` (2026-11-30) has `true_class = NaN` (unlabelled). `validation_points_v3 (1).csv` (2026-12-02) has `true_class` populated for all 200 rows.
5. **Predictor stacks:** `Mysuru_V3_Predictors_Combined.tif` (Nov 28 mosaic) vs `Mysuru_V3_XGBoost_Predictors-*` (Nov 27 tiles) vs `Mysuru_XGBoost_Final_Predictors-*` (Nov 22, nodata=-9999) vs `mysuru_xgb_predictors_2024-*` (Nov 20).

---

## 4. Model Security & `.pkl` Provenance (Not Loaded)

Per Section 4.4, **no `.pkl` file has been loaded or unpickled** in Stage 1. Because no Python training script or notebook is present in Drive, creator, creation date, and training script cannot be verified from project files.

| File | Drive Modified Date | Drive Owner | Size (B) | SHA-256 Checksum | Creator / Creation Date / Training Script |
|---|---|---|---|---|---|
| `mysuru_xgboost_landcover_v3.pkl` | 2026-11-27T14:24:42Z | `snehaambiga2006@gmail.com` | 960,974 | `f7fca663b34763a23b5f1e038855a864321c316f525b4de483c38370f51ef064` | **Unknown / Not verified** |
| `mysuru_feature_columns_v3.pkl` | 2026-11-27T14:24:42Z | `snehaambiga2006@gmail.com` | 69 | `db3a00368c48c5d107da5389a6d3844389467c4b1979d2d171d8b863f4c88910` | **Unknown / Not verified** |
| `03_models/mysuru_xgboost_landcover_v2.pkl` | 2026-11-20T10:39:56Z | `snehaambiga2006@gmail.com` | 749,437 | `609bc656d029265027aeec55bc41eae8e767c9dcb687e8039e12ed0cf549ae2c` | **Unknown / Not verified** |
| `03_models/mysuru_feature_columns_v2.pkl` | 2026-11-20T10:39:56Z | `snehaambiga2006@gmail.com` | 69 | `db3a00368c48c5d107da5389a6d3844389467c4b1979d2d171d8b863f4c88910` | **Unknown / Not verified** |
| `03_models/mysuru_xgboost_landcover.pkl` | 2026-11-05T18:57:41Z | `snehaambiga2006@gmail.com` | 795,172 | `8f00551701815b056f37c70cf45ed0ec816b2cfa34c437a0161a254f1bd0ccc5` | **Unknown / Not verified** |
| `03_models/mysuru_feature_columns.pkl` | 2026-11-05T18:57:41Z | `snehaambiga2006@gmail.com` | 69 | `db3a00368c48c5d107da5389a6d3844389467c4b1979d2d171d8b863f4c88910` | **Unknown / Not verified** |

---

## 5. GEE Assets

Per user instruction, Earth Engine authentication was skipped; **all GEE assets are marked `inaccessible: authentication not provided`**. `ee.Initialize()` failed with `EEException: Please authorize access to your Earth Engine account by running earthengine authenticate`. Live Earth Engine querying/tiles cannot be used unless Earth Engine OAuth (`earthengine authenticate`) or a GCP service account JSON key + Cloud Project ID with asset read permissions is provided.

| Asset ID | Asset Type | Status | Permissions / Sharing | Dates / Bands / CRS (from local `.docx` script only; unverified on EE) |
|---|---|---|---|---|
| *(None accessible)* | — | **inaccessible: authentication not provided** | No EE credentials present | — |

## 6. Inaccessible GEE Assets

| Asset ID / Reference | Asset Type | Reason Inaccessible | Notes / Source Reference |
|---|---|---|---|
| `FAO/GAUL/2015/level2` | FeatureCollection (Study-Area Boundary: `Karnataka` / `Mysore`) | **inaccessible: authentication not provided** | Referenced in local `MYSURU URBAN HEAT ISLAND PROJECT_GEE_Code.docx` |
| `COPERNICUS/S2_SR_HARMONIZED` | ImageCollection (Sentinel-2 optical) | **inaccessible: authentication not provided** | Referenced in local `.docx` (`2024-03-01` to `2024-06-01`, cloud < 30%) |
| `LANDSAT/LC08/C02/T1_L2` | ImageCollection (Landsat 8 LST) | **inaccessible: authentication not provided** | Referenced in local `.docx` (`ST_B10`) |
| `LANDSAT/LC09/C02/T1_L2` | ImageCollection (Landsat 9 LST) | **inaccessible: authentication not provided** | Referenced in local `.docx` (`ST_B10`) |
| `USGS/SRTMGL1_003` (inferred from `Mysuru_Elevation_SRTM_30m.tif`) | Image (SRTM 30 m elevation) | **inaccessible: authentication not provided** | Inferred only; script not in Drive |
| User training polygon imports (`water`, `vegetation`, `builtup`, `baresoil`) | FeatureCollections (undocumented asset IDs) | **inaccessible: authentication not provided** (and asset IDs not stated in `.docx`) | Referenced as GEE Code Editor imports in `.docx` |

---

## 7. Missing Items

1. **GEE scripts in Drive:** `UHI_Mini_Proj` contains **zero** GEE scripts. Only an earlier Random Forest + `Mysuru_XGBoost_Training_Samples` export script exists locally in `Downloads\MYSURU URBAN HEAT ISLAND PROJECT_GEE_Code.docx`. Missing: V2/V3 GEE scripts for `Mysuru_V3_Predictors_Combined.tif`, `mysuru_lst_2024.tif`, `Mysuru_Elevation_SRTM_30m.tif`, and `Mysuru_V3_Purity_30m.tif`.
2. **Python/Colab training & analysis notebooks/scripts:** None found in Drive. Missing: the script/notebook that trained `mysuru_xgboost_landcover_v3.pkl`, computed the polygon-based test results (confusion matrix, classification report, 97.65% accuracy / 97.21% Macro F1 / 0.9681 Kappa), computed the 183-point independent validation metrics, and generated the SUHI / urban-rural zone masks.
3. **Saved evaluation files for polygon-based test:** No confusion matrix CSV/JSON or classification report file exists in Drive (only `model_comparison_v2.csv` for V2 and `validation_points_v3 (1).csv` for the 200 independent validation points, of which 183 may be valid after filtering — to be verified in Stage 2).
4. **Urban / Rural zone mask raster or vector file:** No `Urban_Rural_Zones.tif` or `.geojson` exists in Drive (`Figure_5_5_Urban_Rural_Masks.png` and `Mysuru_V3_SUHI_zones.png` show the zones visually, and `SUHI_Results_Table.csv` / `Mysuru_V3_SUHI.csv` report tabular summaries, but the zone raster/polygons themselves are missing!).
5. **Study-area boundary vector file (`.geojson` / `.shp`):** Not present in Drive (currently only derivable from the valid-pixel footprint of the 30 m / 10 m rasters, unless exported/provided).
6. **Two UI reference images (`design/`):** Not provided in Drive or local workspace yet (needed before Stage 5 layout implementation).
7. **Project team details & Mysuru Palace decorative image (optional):** Only slide deck in Downloads lists team names (`Shreya Bhat`, `Sneha G A`, `Yukta Gowda`); not confirmed in prompt (`About & Downloads` will keep an editable config marked `"to be provided"` unless confirmed).
8. **Project Report PDF (`About & Downloads`):** Not in Drive; can be generated from verified data in Stage 8 unless you supply an existing academic report PDF.
