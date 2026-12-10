# Stage 4 Geospatial Alignment & Zone Reconstruction Report

- **Date:** 2026-12-07
- **Scripts:**
  - [build_cogs.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/scripts/build_cogs.py)
  - [derive_zones.py](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/scripts/derive_zones.py)
- **Machine-readable summaries:** [stage4_cogs_summary.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/docs/stage4_cogs_summary.json), [stage4_zones_summary.json](file:///C:/Users/shrey/.gemini/antigravity/scratch/mysuru-heat-explorer/docs/stage4_zones_summary.json)

---

## 1. Master Cloud Optimized GeoTIFFs (Native CRS & Resolution Preserved)

All 10 master COGs in `data/processed/cogs/` preserve the **native CRS (`EPSG:32643`)** and **native resolution (`10 m` or `30 m`)** of their source rasters with lossless DEFLATE compression and zero reprojection or resampling of native pixel values. Web-map display tiles (`EPSG:3857`) will be reprojected on the fly by the tile server (`rio-tiler`) at request time only; all scientific queries and statistics read directly from the native-CRS master COGs.

| Master COG | Source Raster | CRS | Res (m) | Dimensions | Bounds (`EPSG:32643`) | Nodata | Overview Resampling | `rio-cogeo` Valid | 20-Pt Source Equality |
|---|---|---|---|---|---|---|---|---|---|
| `mysuru_landcover_v3_10m_cog.tif` | `Mysuru_V3_LandCover_Prediction.tif` | `EPSG:32643` | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `255` | `nearest` | Valid (`0` err) | Exact (`True`) |
| `mysuru_s2_optical_10m_cog.tif` | `Mysuru_V3_Predictors_Combined.tif` (b1–6) | `EPSG:32643` | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `None` (NaN) | `bilinear` | Valid (`0` err) | Exact (`True`) |
| `mysuru_ndvi_10m_cog.tif` | `Mysuru_V3_Predictors_Combined.tif` (b7) | `EPSG:32643` | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `None` (NaN) | `bilinear` | Valid (`0` err) | Exact (`True`) |
| `mysuru_ndbi_10m_cog.tif` | `Mysuru_V3_Predictors_Combined.tif` (b8) | `EPSG:32643` | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `None` (NaN) | `bilinear` | Valid (`0` err) | Exact (`True`) |
| `mysuru_ndwi_10m_cog.tif` | `Mysuru_V3_Predictors_Combined.tif` (b9) | `EPSG:32643` | 10×10 | 13271×10167 | `[598570, 1297100, 731280, 1398770]` | `None` (NaN) | `bilinear` | Valid (`0` err) | Exact (`True`) |
| `mysuru_landcover_v3_30m_cog.tif` | `Mysuru_V3_LandCover_30m.tif` | `EPSG:32643` | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `255` | `nearest` | Valid (`0` err) | Exact (`True`) |
| `mysuru_lst_2024_30m_cog.tif` | `mysuru_lst_2024.tif` | `EPSG:32643` | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `-9999.0` | `bilinear` | Valid (`0` err) | Exact (`True`) |
| `mysuru_purity_v3_30m_cog.tif` | `Mysuru_V3_Purity_30m.tif` | `EPSG:32643` | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `None` | `bilinear` | Valid (`0` err) | Exact (`True`) |
| `mysuru_elevation_srtm_30m_cog.tif` | `Mysuru_Elevation_SRTM_30m.tif` | `EPSG:32643` | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `None` | `bilinear` | Valid (`0` err) | Exact (`True`) |
| `mysuru_suhi_zones_approx_30m_cog.tif` | Derived (`Mysuru_V3_LandCover_30m` + `SRTM`) | `EPSG:32643` | 30×30 | 4424×3390 | `[598560, 1297080, 731280, 1398780]` | `0` | `nearest` | Valid (`0` err) | Derived (`approx`) |

---

## 2. Derived Study-Area Boundary (`status: "derived"`)

- **Files:** `data/processed/mysuru_boundary_derived.geojson` (`EPSG:4326`) and `data/processed/mysuru_boundary_derived_utm43n.geojson` (`EPSG:32643`).
- **Method:** Polygonized all valid (`!= 255`) 30 m pixels in `Mysuru_V3_LandCover_30m.tif` via `rasterio.features.shapes`, unioned into a single district polygon (`polygon_parts_unioned = 1`), validated (`buffer(0)`).
- **Area:** `6,307.2981 km²` (exact match to `7,008,109 × 900 m² = 6,307.2981 km²`).
- **WGS84 Extent:** `[75.90669, 11.73029, 77.12587, 12.64979]`.

---

## 3. Uniform-Cell Purity Check (`purity >= 0.88 AND valid_share >= 0.99`)

Using `Mysuru_V3_Purity_30m.tif` (`>= 0.88`) **and** sub-pixel valid fraction computed from the aligned 3×3 blocks of `Mysuru_V3_LandCover_Prediction.tif` (`!= 255`, `valid_share >= 0.99`):
- **Valid LST + LC 30 m intersection:** `6,895,939` pixels.
- **With `purity >= 0.88` only:** `5,044,756` pixels (`73.16%`, matches `Fig_LST_Boxplot.png` counts exactly).
- **With BOTH `purity >= 0.88` AND `valid_share >= 0.99`:** **`5,031,984` pixels (`72.97%` → `73.0%`)** — matches `Mysuru_V3_Classwise_LST.csv` (`5,031,996` pixels = `72.97%`, 12-pixel sub-pixel border alignment difference only; Water `116,791` exact, Built-up `256,532` exact, Vegetation `1,495,826` vs `1,495,836`, Bare Soil `3,162,835` vs `3,162,837`).

---

## 4. Urban / Rural Zone Definitions & Reconstructed Layer (`approximate reconstruction`)

### Comparison of Both Published SUHI Tables (No Mixing)

| Aspect | `Mysuru_V3_SUHI.csv` (**FINAL**) | `SUHI_Results_Table.csv` (**Alternate Run — Downloads Only**) |
|---|---|---|
| **Timestamp** | `2026-12-03 10:44 UTC` | `2026-12-03 12:39 UTC` |
| **Urban Zone (All cells)** | `128,162` cells (`115.35 km²`), Mean LST `42.20 °C`. Includes all valid-LST pixels inside the continuous built-up urban core polygon (built-up + interspersed urban vegetation/bare soil/water). | `87,142` cells (`78.4278 km²`), Mean LST `42.14894 °C`. Identical to `High-purity` Urban (`Urban_Rural_Composition.csv`: `72,744` Built-up + `8,019` Veg + `6,379` Bare Soil = `87,142`; Water excluded and high-purity applied to both rows). |
| **Urban Zone (High-purity)** | `87,142` cells (`78.43 km²`), Mean LST `42.15 °C`. | `87,142` cells (`78.4278 km²`), Mean LST `42.14894 °C`. |
| **Rural Zone (All cells)** | `239,304` cells (`215.37 km²`), Mean LST `45.47 °C` (matches `Mysuru_V3_Rural_Distance_Analysis.csv`: `2–5 km` `95,289` + `5–10 km` `144,015` = `239,304`, Vegetation + Bare Soil only, elevation ~`737–751 m`). | `242,669` cells (`218.4021 km²`), Mean LST `45.43928 °C` (matches `Urban_Rural_Composition.csv`: `45,209` Veg + `197,460` Bare Soil = `242,669`). Differs from `Mysuru_V3_SUHI.csv` by `+3,365` cells (`+1.4%`). |
| **Rural Zone (High-purity)** | `181,811` cells (`163.63 km²`), Mean LST `45.83 °C`. | `184,231` cells (`165.8079 km²`), Mean LST `45.79844 °C`. |
| **SUHI (All / High-purity)** | **`−3.26 °C` / `−3.68 °C`** | **`−3.2903 °C` / `−3.6495 °C`** |

### Documented Reconstruction Rule & Test Results (`derive_zones.py`)
- **Rule:**
  1. **Urban Core:** Circular `330 m` radius (`11 px`) focal Built-up (`class == 2`) density `>= 0.50` on `Mysuru_V3_LandCover_30m.tif`, taking the largest 8-connected component (Mysuru city) and filling interior holes.
  2. **Rural Reference Ring:** `2,000–10,000 m` Euclidean distance buffer outside the Urban Core inside Mysuru district, restricted to Vegetation (`1`) and Bare Soil (`3`) with SRTM elevation within `±50 m` of the Urban Core mean (`755.95 m`, i.e., `705.95–805.95 m`).
- **Test vs `Mysuru_V3_SUHI.csv` (FINAL):**
  - Reconstructed All-valid: Urban `128,477` cells (`42.21 °C`) vs published `128,162` (`+0.25%`); Rural `243,372` cells (`45.41 °C`) vs published `239,304` (`+1.70%`); SUHI `−3.20 °C` vs `−3.26 °C`.
  - Reconstructed High-purity (`purity >= 0.88 & valid_share >= 0.99`): Urban `87,731` cells (`42.15 °C`) vs published `87,142` (`+0.68%`); Rural `184,827` cells (`45.78 °C`) vs published `181,811` (`+1.66%`); SUHI `−3.63 °C` vs `−3.68 °C`.
- **Label:** Because reconstructed counts are close (`0.25%–1.70%`) but not 0-pixel exact to `Mysuru_V3_SUHI.csv`, the spatial zone layer (`mysuru_suhi_zones_approx_30m_cog.tif` and `mysuru_suhi_zones_approx.geojson`) is explicitly labelled **`"approximate reconstruction"`** in metadata and the UI, while all headline SUHI statistics use the exact published `Mysuru_V3_SUHI.csv` values.
