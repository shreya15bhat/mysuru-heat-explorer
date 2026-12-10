# Mysuru Heat Explorer

**Thermal-Optical Remote Sensing for Urban Heat Island (UHI) Identification using XGBoost**  
**Study Area:** Mysuru, Karnataka, India (`EPSG:32643`, `6,307.30 km²` derived footprint) | **Period:** Pre-monsoon 2024 (`2024-03-01` to `2024-06-01`)  
**Team:** Shreya Bhat, Sneha G A, Yukta Gowda | **Guide:** Janardhana Bhat K (Assistant Professor, Dept. of CSE)

---

## Application Architecture (4 Main Nav Items, 15 Verified Routes)

- **Main Navigation (`Header.jsx`):**
  1. **Home** (`/`) — Minimal landing view with verified Mysuru LST study-area footprint visual, `Explore Map`, and `View Results`.
  2. **Map Explorer** (`/map`) — Full-viewport interactive GIS hub (`Select Layers`, `Compare Layers`, `Compare Locations`, `Hotspot Analysis`) with place/coordinate search, Map/Satellite basemap switch, zoom, locate-me, distance measurement, equal-area polygon draw summary, and fullscreen.
     - **Individual Layer Detail Views (`/map/layer/:layerId`):** `satellite`, `landcover`, `lst`, `zones`, `ndvi`, `ndbi`, `ndwi`, `suhi`.
     - **Compare Layers (`/map/compare-layers`):** Synchronized Side-by-Side dual maps and Swipe Slider with independent visibility, opacity, and scientific legends.
     - **Compare Locations (`/map/compare-locations`):** Map click + manual coordinate input, ΔLST (`A − B`), `"Data not available"` nodata handling, comparison charts, and CSV download.
     - **Hotspot Analysis (`/map/hotspots`):** Dynamic threshold (`°C`) and percentile (`%`) hotspot identification over `mysuru_lst_2024_30m_cog.tif`, area/share curve, derived PNG/GeoTIFF/PDF downloads.
  3. **Model Performance** (`/model`) — `XGBClassifier` V3 overview (`9` predictors: `B2, B3, B4, B8, B11, B12, NDVI, NDBI, NDWI`; LST excluded), `8,427` samples across `689` populated polygons (`6,000 / 2,427` split), separated Polygon Test (`97.65%`) vs Independent Validation (`183` exact-case `71.58%` vs `200` case-normalised `73.50%`), confusion matrices, feature importance, and `200`-point spatial validation map.
  4. **About Project** (`/about`) — Abstract, objectives, study-area summary, data sources, technologies, workflow, scientific limitations, Project Report PDF, and `19`-item download catalog.

---

## Project Structure

```
mysuru-heat-explorer/
├── backend/              # FastAPI API, rio-tiler PNG tiles, pixel/polygon/hotspot stats, PNG/PDF/GeoTIFF exports
├── frontend/             # React 18 + Vite 6 + Tailwind + Leaflet + Recharts application
├── data/
│   ├── raw/              # Untouched downloaded source rasters, CSVs, models, GEE reference
│   ├── processed/        # Verified static site_data.json, native EPSG:32643 COGs, derived GeoJSON layers
│   └── downloads/        # Curated public download assets (served safely via /api/downloads)
├── scripts/              # Offline verification, COG builder, spectral stats, zone reconstruction
├── docs/                 # Stage 1–9 inspection, alignment, and verification reports
├── VERIFICATION.md       # Cross-checked numbers & model/SUHI reconciliation
└── data_sources.json     # Feature -> source file provenance mapping
```

---

## Running Locally (Development)

> **Port Note:** Port `8010` is configured in `frontend/vite.config.js` as the default FastAPI proxy target (`VITE_API_TARGET` overrides it if needed). Start both processes from `mysuru-heat-explorer/`.

### 1. Start the FastAPI Backend

```powershell
cd C:\Users\shrey\.gemini\antigravity\scratch\mysuru-heat-explorer
.\.venv\Scripts\uvicorn.exe backend.main:app --host 127.0.0.1 --port 8010
```

Verify health: `http://127.0.0.1:8010/api/health` (`11` COGs ready, `pkl_loaded_on_server: false`).

### 2. Start the Frontend Dev Server

```powershell
cd C:\Users\shrey\.gemini\antigravity\scratch\mysuru-heat-explorer\frontend
npm run dev -- --host 127.0.0.1 --port 5180
```

Open **`http://127.0.0.1:5180/`** in your browser.
