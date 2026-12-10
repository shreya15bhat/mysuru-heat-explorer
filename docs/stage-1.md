# Stage 1 Report — Drive & Asset Inventory

- **Date:** 2026-12-07
- **Project Folder:** `C:\Users\shrey\.gemini\antigravity\scratch\mysuru-heat-explorer`
- **Deliverable:** [INVENTORY.md](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/INVENTORY.md)

## Files Inspected
- **Google Drive (`UHI_Mini_Proj`, ID `1_ziOTiwBWDarlDnDkCHZGHEnjI7dk5Q1`):** All 66 entries (4 subfolders + 62 files) cataloged in `docs/drive_manifest.json`.
- **Downloaded in full to `data/raw/`:** 57 files (all 15 CSVs, all 6 `.pkl` files, all 14 PNG figures, all 19 rasters `<= 150 MB` plus `Bengaluru_District_UHI_2024.tif` [574 MB] and `Mysuru_V3_Predictors_Combined.tif` [2.33 GB]).
- **Inspected via ~35–43 MB header+prefix reads (not downloaded in full per Stage 1 guidance):** The 5 remaining `> 1.5 GB` tiled rasters (`Mysuru_District_UHI_2024-...0000.tif`, `Mysuru_District_UHI_2024_v1-...0000.tif`, `Mysuru_V3_XGBoost_Predictors-...0000.tif`, `mysuru_xgb_predictors_2024-...0000.tif`, `Mysuru_XGBoost_Final_Predictors-...0000.tif`).
- **Local files checked (outside Drive):** `Downloads\MYSURU URBAN HEAT ISLAND PROJECT_GEE_Code.docx`, `Downloads\Friend_Water_Builtup.geojson`, and the two local `.pptx` slide decks.

## Data Verified
- Full raster headers (CRS, resolution, extent, bands, nodata) verified for all 24 GeoTIFFs (`EPSG:32643`).
- Exact full-pass band statistics and class pixel counts verified for 19 rasters including `Mysuru_V3_LandCover_Prediction.tif`, `Mysuru_V3_LandCover_30m.tif`, `mysuru_lst_2024.tif`, `Mysuru_V3_Purity_30m.tif`, `Mysuru_Elevation_SRTM_30m.tif`, `Mysuru_V3_Predictors_Combined.tif`, and all `landcover_outputs/` & `landcover_outputs_v2/` files.
- Pixel-by-pixel equality check confirmed `landcover_outputs/` and `landcover_outputs_v2/` are 100% identical (`diff_pixels = 0` on all 4 pairs), while `Mysuru_V3_LandCover_Prediction.tif` differs on `13,887,331` pixels.
- SHA-256 checksums recorded for all 6 `.pkl` files **without loading/unpickling** any `.pkl` file.

## Incomplete / Pending User Decisions & Stage 2+
1. **Stage 1 Stop Gate:** Waiting for user `"APPROVED"` and decisions on:
   - Confirming `Mysuru_V3_LandCover_Prediction.tif` (10 m) & `Mysuru_V3_LandCover_30m.tif` (30 m) as FINAL over `landcover_outputs` / `landcover_outputs_v2`.
   - Confirming which SUHI CSV (`SUHI_Results_Table.csv` vs `Mysuru_V3_SUHI.csv`) is FINAL.
2. **Missing inputs requested from user (if available):**
   - Both UI reference images (for `design/` before Stage 5).
   - Python/Colab XGBoost training & evaluation scripts/notebooks (for `.pkl` provenance, polygon-test confusion matrix, and urban/rural zone definition).
   - V3 GEE script and urban/rural zone mask raster or polygons (if exported elsewhere).

## Limitations
- **Earth Engine:** Unauthenticated (`ee.Initialize()` requires `earthengine authenticate`); all GEE assets marked `inaccessible: authentication not provided` per user instruction. The app will use the exported Drive rasters via local COGs/tile server.
- **No `.pkl` provenance:** Training script/creator/date cannot be verified from Drive files, so all `.pkl` entries are marked `Unknown / Not verified`.
- **5 `> 1.5 GB` tiled rasters:** Value ranges are prefix-sampled (`~35–43 MB`) or deferred to Stage 4; full downloads were paused per user instruction.
