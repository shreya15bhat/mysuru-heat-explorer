"""Download catalog, chart PNG export, map snapshot export, and PDF report generator.

Uses ONLY verified project data from data/processed/site_data.json,
data_sources.json, and native master COGs. Never includes Drive owner emails
or INVENTORY.md.
"""
from __future__ import annotations

import io
import json
import threading
from pathlib import Path
from typing import Any

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import rasterio
from matplotlib.colors import LinearSegmentedColormap, ListedColormap
from matplotlib.patches import Patch
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Image as RLImage, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from backend.cog_store import (
    GDAL_CLOUD_ENV,
    REMOTE_DOWNLOAD_SIZES,
    get_cog_uri,
)

ROOT = Path(__file__).resolve().parent.parent
PROC = ROOT / "data" / "processed"
COGS = PROC / "cogs"
RAW = ROOT / "data" / "raw"
DOWNLOADS = ROOT / "data" / "downloads"

# Large master COGs served directly from data/processed/cogs without duplicating 2+ GB
DIRECT_COG_DOWNLOADS = {
    "Mysuru_Sentinel2_Optical_10m_COG.tif": (
        COGS / "mysuru_s2_optical_10m_cog.tif",
        "Sentinel-2 Harmonized Optical Composite (B2-B4, B8, B11, B12, 10 m, EPSG:32643 COG)",
    ),
    "Mysuru_NDVI_10m_COG.tif": (
        COGS / "mysuru_ndvi_10m_cog.tif",
        "Normalized Difference Vegetation Index (10 m, EPSG:32643 COG)",
    ),
    "Mysuru_NDBI_10m_COG.tif": (
        COGS / "mysuru_ndbi_10m_cog.tif",
        "Normalized Difference Built-up Index (10 m, EPSG:32643 COG)",
    ),
    "Mysuru_NDWI_10m_COG.tif": (
        COGS / "mysuru_ndwi_10m_cog.tif",
        "Normalized Difference Water Index (10 m, EPSG:32643 COG)",
    ),
    "Mysuru_SUHI_Zones_Approx_DisplayOnly_30m_COG.tif": (
        COGS / "mysuru_suhi_zones_approx_30m_cog.tif",
        "Urban & Rural SUHI Zones (Approximate Reconstruction — Display Only, 30 m EPSG:32643 COG)",
    ),
}


_CATALOG_LOCK = threading.Lock()


def _sync_derived_catalog_summaries() -> list[tuple[str, Path, str]]:
    """Write Land-Cover Area CSV and Model Evaluation JSON into data/downloads from site_data.json."""
    import csv

    site_path = PROC / "site_data.json"
    if not site_path.exists():
        return []
    site = json.loads(site_path.read_text(encoding="utf-8"))
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    extra: list[tuple[str, Path, str]] = []

    lc_csv = DOWNLOADS / "Land_Cover_V3_Area_Summary.csv"
    c10 = site.get("landcover_v3_10m", {}).get("classes", [])
    c30 = {c["class_id"]: c for c in site.get("landcover_v3_30m", {}).get("classes", [])}
    if c10:
        buf = io.StringIO()
        w = csv.writer(buf)
        w.writerow(["Class_ID", "Class_Name", "Pixels_10m", "Area_10m_km2", "Share_10m_pct", "Pixels_30m", "Area_30m_km2", "Share_30m_pct", "Source"])
        for row10 in c10:
            row30 = c30.get(row10["class_id"], {})
            w.writerow([
                row10["class_id"],
                row10["name"],
                row10["pixels"],
                row10["area_km2"],
                row10["percent"],
                row30.get("pixels", ""),
                row30.get("area_km2", ""),
                row30.get("percent", ""),
                "Computed from mysuru_landcover_v3_10m_cog.tif & mysuru_landcover_v3_30m_cog.tif",
            ])
        csv_text = buf.getvalue()
        if not lc_csv.exists() or lc_csv.read_text(encoding="utf-8") != csv_text:
            lc_csv.write_text(csv_text, encoding="utf-8", newline="")
        extra.append(("Land_Cover_V3_Area_Summary.csv", lc_csv, "Computed V3 Land-Cover Area & Share Summary (10 m & 30 m)"))

    mod_json = DOWNLOADS / "Model_V3_Evaluation_Summary.json"
    if site.get("model"):
        mod_text = json.dumps(site["model"], indent=2)
        if not mod_json.exists() or mod_json.read_text(encoding="utf-8") != mod_text:
            mod_json.write_text(mod_text, encoding="utf-8")
        extra.append(("Model_V3_Evaluation_Summary.json", mod_json, "XGBoost V3 Evaluation Summary (Polygon Test n=2,427 & Independent Validation 183 vs 200)"))

    return extra


def prepare_downloads_catalog() -> list[dict[str, Any]]:
    """Populate data/downloads/ with curated CSVs, maps, and metadata (thread-safe, no emails)."""
    with _CATALOG_LOCK:
        return _build_catalog_locked()


def _build_catalog_locked() -> list[dict[str, Any]]:
    DOWNLOADS.mkdir(parents=True, exist_ok=True)
    items = [
        ("Mysuru_V3_LandCover_10m_COG.tif", COGS / "mysuru_landcover_v3_10m_cog.tif", "Classified Land Cover (V3, 10 m, EPSG:32643 COG)"),
        ("Mysuru_V3_LandCover_30m_COG.tif", COGS / "mysuru_landcover_v3_30m_cog.tif", "Classified Land Cover (V3, 30 m, EPSG:32643 COG)"),
        ("Mysuru_LST_2024_30m_COG.tif", COGS / "mysuru_lst_2024_30m_cog.tif", "Landsat 8/9 Land Surface Temperature (30 m, °C, EPSG:32643 COG)"),
        ("Mysuru_Boundary_Derived.geojson", PROC / "mysuru_boundary_derived.geojson", "Mysuru Study-Area Boundary (derived from V3 footprint, WGS84)"),
        ("Mysuru_SUHI_Zones_Approx_DisplayOnly.geojson", PROC / "mysuru_suhi_zones_approx.geojson", "Urban & Rural SUHI Zones (Approximate Reconstruction — Display Only, WGS84)"),
        ("Mysuru_V3_Classwise_LST.csv", RAW / "evaluation" / "Mysuru_V3_Classwise_LST.csv", "Class-Wise LST Summary (All & Uniform cells, V3)"),
        ("Mysuru_V3_SUHI_FINAL.csv", RAW / "evaluation" / "Mysuru_V3_SUHI.csv", "Final SUHI Results Table (Authoritative Source; All & High-purity cells)"),
        ("Mysuru_V3_Rural_Distance_Analysis.csv", RAW / "evaluation" / "Mysuru_V3_Rural_Distance_Analysis.csv", "Rural Reference Ring Distance & Elevation Analysis"),
        ("Validation_Points_V3_Labelled.csv", RAW / "evaluation" / "validation_points_v3 (1).csv", "Independent Stratified Validation Points (200 rows; 183 exact-case)"),
        ("Training_Samples_V3.csv", RAW / "training" / "training_samples_v3.csv", "V3 Polygon Training & Test Samples (8,427 pixels)"),
        ("Alternate_Run_SUHI_Results_Table.csv", RAW / "evaluation" / "SUHI_Results_Table.csv", "Archived Alternate Run — Reference Only (not used for headline SUHI metrics)"),
        ("Data_Sources_Provenance.json", ROOT / "data_sources.json", "Feature-to-Source File Provenance Map"),
    ]
    catalog = []
    for dl_name, src, desc in items:
        if src.exists():
            dst = DOWNLOADS / dl_name
            if not dst.exists() or dst.stat().st_size != src.stat().st_size:
                dst.write_bytes(src.read_bytes())
            size_b = dst.stat().st_size
        elif (DOWNLOADS / dl_name).exists():
            size_b = (DOWNLOADS / dl_name).stat().st_size
        elif dl_name in REMOTE_DOWNLOAD_SIZES:
            size_b = REMOTE_DOWNLOAD_SIZES[dl_name]
        else:
            continue
        catalog.append(
            {
                "filename": dl_name,
                "description": desc,
                "size_bytes": size_b,
                "url": f"/api/downloads/file/{dl_name}",
            }
        )
    for dl_name, dst, desc in _sync_derived_catalog_summaries():
        catalog.append(
            {
                "filename": dl_name,
                "description": desc,
                "size_bytes": dst.stat().st_size,
                "url": f"/api/downloads/file/{dl_name}",
            }
        )
    for dl_name, (src, desc) in DIRECT_COG_DOWNLOADS.items():
        if src.exists():
            size_b = src.stat().st_size
        elif dl_name in REMOTE_DOWNLOAD_SIZES:
            size_b = REMOTE_DOWNLOAD_SIZES[dl_name]
        else:
            continue
        catalog.append(
            {
                "filename": dl_name,
                "description": desc,
                "size_bytes": size_b,
                "url": f"/api/downloads/file/{dl_name}",
            }
        )
    return catalog


def render_chart_png(chart_id: str, site_data: dict[str, Any]) -> bytes:
    """Render publication-quality PNG charts from verified site_data."""
    fig, ax = plt.subplots(figsize=(7.5, 4.6), dpi=160)
    fig.patch.set_facecolor("#FAF6F0")
    ax.set_facecolor("#FAF6F0")

    if chart_id == "landcover":
        classes = site_data["landcover_v3_10m"]["classes"]
        names = [c["name"] for c in classes]
        pcts = [c["percent"] for c in classes]
        cols = [c["color"] for c in classes]
        bars = ax.bar(names, pcts, color=cols, edgecolor="#291C17", linewidth=0.8)
        ax.set_ylabel("Share of Study Area (%)")
        ax.set_title("Mysuru Land-Cover Distribution (V3 10 m, Computed)", fontweight="bold", color="#291C17")
        for b, p in zip(bars, pcts):
            ax.text(b.get_x() + b.get_width() / 2, p + 1.0, f"{p:.2f}%", ha="center", fontsize=9, fontweight="bold")
        ax.set_ylim(0, max(pcts) + 8)
    elif chart_id == "classwise_lst":
        cw = site_data["lst_summary"]["class_boxplots_all_cells"]
        names = [c["class_name"] for c in cw]
        means = [c["mean"] for c in cw]
        cols = [c["color"] for c in cw]
        bars = ax.bar(names, means, color=cols, edgecolor="#291C17", linewidth=0.8)
        ax.set_ylabel("Mean LST (°C)")
        ax.set_title("Class-Wise Mean Land Surface Temperature (30 m, All Valid Cells)", fontweight="bold", color="#291C17")
        for b, m in zip(bars, means):
            ax.text(b.get_x() + b.get_width() / 2, m + 0.6, f"{m:.2f} °C", ha="center", fontsize=9, fontweight="bold")
        ax.set_ylim(0, 52)
    elif chart_id == "suhi":
        rows = site_data["suhi_final"]["rows"]
        labels = ["All cells", "High-purity cells"]
        urban = [rows[0]["Urban mean LST (°C)"], rows[1]["Urban mean LST (°C)"]]
        rural = [rows[0]["Rural mean LST (°C)"], rows[1]["Rural mean LST (°C)"]]
        x = np.arange(len(labels))
        w = 0.34
        ax.bar(x - w / 2, urban, w, label="Urban Core", color="#DC2626")
        ax.bar(x + w / 2, rural, w, label="Rural Reference Ring", color="#A95732")
        ax.set_xticks(x)
        ax.set_xticklabels(labels)
        ax.set_ylabel("Mean LST (°C)")
        ax.set_title("SUHI Comparison (Mysuru_V3_SUHI.csv)", fontweight="bold", color="#291C17")
        ax.legend()
        ax.set_ylim(30, 50)
    elif chart_id == "lst_histogram":
        hist = site_data["lst_summary"]["histogram"]
        xs = [h["bin_start"] + 0.5 for h in hist]
        ys = [h["percent"] for h in hist]
        ax.bar(xs, ys, width=0.9, color="#A95732", edgecolor="#291C17", linewidth=0.4)
        ax.set_xlabel("Land Surface Temperature (°C)")
        ax.set_ylabel("Share of Valid Pixels (%)")
        ax.set_title("Mysuru LST Distribution (30 m, Landsat 8/9 March–May 2024)", fontweight="bold", color="#291C17")
    elif chart_id == "feature_importance":
        fi = site_data["model"]["feature_importances"][::-1]
        ax.barh([x["feature"] for x in fi], [x["importance"] for x in fi], color="#A95732")
        ax.set_xlabel("Relative Gain Importance (%)")
        ax.set_title("XGBoost V3 Predictor Importance (LST Excluded)", fontweight="bold", color="#291C17")
    elif chart_id in ("ndvi_histogram", "ndbi_histogram", "ndwi_histogram"):
        key = chart_id.split("_")[0]
        spec = site_data["spectral_indices"][key]
        hist = spec["histogram"]
        xs = [(h["bin_start"] + h["bin_end"]) / 2.0 for h in hist]
        ys = [h["percent"] for h in hist]
        bar_col = {"ndvi": "#16A34A", "ndbi": "#DC2626", "ndwi": "#2563EB"}[key]
        ax.bar(xs, ys, width=0.044, color=bar_col, edgecolor="#291C17", linewidth=0.35)
        ax.axvline(spec["mean"], color="#291C17", linestyle="--", linewidth=1.2, label=f"Mean: {spec['mean']:.3f}")
        ax.set_xlabel(f"{spec['index']} Value")
        ax.set_ylabel("Share of Valid 10 m Pixels (%)")
        ax.set_title(f"Mysuru {spec['index']} Distribution (10 m, Computed)", fontweight="bold", color="#291C17")
        ax.legend()
    elif chart_id == "rural_distance":
        rd = site_data["suhi_final"]["rural_distance_analysis"]
        zones = [f"{r['Distance']}\n({r['Land cover']})" for r in rd]
        lsts = [r["Mean LST (°C)"] for r in rd]
        cols = ["#16A34A" if r["Land cover"] == "Vegetation" else "#EAB308" for r in rd]
        bars = ax.bar(zones, lsts, color=cols, edgecolor="#291C17", linewidth=0.8)
        ax.set_ylabel("Mean LST (°C)")
        ax.set_title("Rural Ring Distance & Land-Cover LST (Mysuru_V3_Rural_Distance_Analysis.csv)", fontweight="bold", color="#291C17", fontsize=10)
        for b, v in zip(bars, lsts):
            ax.text(b.get_x() + b.get_width() / 2, v + 0.35, f"{v:.2f} °C", ha="center", fontsize=8.5, fontweight="bold")
        ax.set_ylim(35, 50)
        plt.xticks(fontsize=8)
    else:
        plt.close(fig)
        raise ValueError(f"Unknown chart_id: {chart_id}")

    ax.grid(axis="y", alpha=0.25)
    fig.text(0.01, 0.01, "Source: Mysuru Heat Explorer V3 | Landsat LST (~100m native, 30m delivered) != air temperature", fontsize=7, color="#5C4A3E")
    plt.tight_layout(rect=[0, 0.03, 1, 1])
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=160)
    plt.close(fig)
    return buf.getvalue()


def render_map_export_png(
    layer: str,
    site_data: dict[str, Any] | None = None,
    threshold: float = 43.0,
) -> bytes:
    """Export a publication map PNG with legend, scale note, and provenance metadata."""
    fig, ax = plt.subplots(figsize=(8.2, 6.4), dpi=180)
    fig.patch.set_facecolor("#FFFFFF")

    if layer == "satellite":
        with rasterio.Env(**GDAL_CLOUD_ENV):
            with rasterio.open(get_cog_uri("satellite")) as src:
                b = src.bounds
                if src.dtypes and src.dtypes[0] == "uint8":
                    arr = src.read((1, 2, 3, 4), out_shape=(4, 850, 1106), resampling=rasterio.enums.Resampling.bilinear)
                    rgba = np.transpose(arr, (1, 2, 0)).astype(np.float32) / 255.0
                else:
                    arr = src.read((3, 2, 1), out_shape=(3, 850, 1106), resampling=rasterio.enums.Resampling.bilinear)
                    rgb = np.transpose(arr, (1, 2, 0)).astype(np.float32)
                    valid = np.all(np.isfinite(rgb) & (rgb > -9000.0), axis=2) & (np.sum(np.abs(rgb), axis=2) > 0.0)
                    scaled = np.power(np.clip(rgb / 0.30, 0.0, 1.0), 1.0 / 1.15)
                    rgba = np.zeros((scaled.shape[0], scaled.shape[1], 4), dtype=np.float32)
                    rgba[..., :3] = scaled
                    rgba[..., 3] = np.where(valid, 1.0, 0.0)
        ax.imshow(rgba, extent=[b.left, b.right, b.bottom, b.top])
        ax.set_title("Mysuru Sentinel-2 True-Colour Composite (B4, B3, B2 · 10 m · EPSG:32643)", fontweight="bold", fontsize=10.5)
    elif layer == "landcover":
        with rasterio.Env(**GDAL_CLOUD_ENV):
            with rasterio.open(get_cog_uri("landcover_30m")) as src:
                arr = src.read(1, out_shape=(1, 850, 1106), resampling=rasterio.enums.Resampling.nearest)
                b = src.bounds
        masked = np.ma.masked_where(arr == 255, arr)
        cmap = ListedColormap(["#2563EB", "#16A34A", "#DC2626", "#EAB308"])
        ax.imshow(masked, cmap=cmap, vmin=0, vmax=3, extent=[b.left, b.right, b.bottom, b.top])
        ax.set_title("Mysuru V3 XGBoost Land-Cover Classification (EPSG:32643)", fontweight="bold")
        lc_classes = (site_data or {}).get("landcover_v3_10m", {}).get("classes", [])
        if lc_classes:
            patches = [Patch(color=c["color"], label=f"{c['class_id']} {c['name']} ({c['percent']:.2f}% @10m)") for c in lc_classes]
        else:
            patches = [
                Patch(color="#2563EB", label="0 Water"),
                Patch(color="#16A34A", label="1 Vegetation"),
                Patch(color="#DC2626", label="2 Built-up"),
                Patch(color="#EAB308", label="3 Bare Soil"),
            ]
        ax.legend(handles=patches, loc="lower left", frameon=True, fontsize=8)
    elif layer == "lst":
        with rasterio.Env(**GDAL_CLOUD_ENV):
            with rasterio.open(get_cog_uri("lst")) as src:
                arr = src.read(1, out_shape=(1, 850, 1106), resampling=rasterio.enums.Resampling.bilinear)
                b = src.bounds
        masked = np.ma.masked_where((arr == -9999.0) | (~np.isfinite(arr)), arr)
        cmap = LinearSegmentedColormap.from_list("lst", ["#2563EB", "#06B6D4", "#22C55E", "#FACC15", "#F97316", "#DC2626"])
        im = ax.imshow(masked, cmap=cmap, vmin=28, vmax=52, extent=[b.left, b.right, b.bottom, b.top])
        cbar = fig.colorbar(im, ax=ax, shrink=0.75)
        cbar.set_label("LST (°C)")
        ax.set_title("Mysuru Daytime Land Surface Temperature (March–May 2024)", fontweight="bold")
    elif layer in ("ndvi", "ndbi", "ndwi"):
        spec_map = {
            "ndvi": (["#784421", "#EAB308", "#16A34A"], -0.2, 0.8, "NDVI", "Mysuru NDVI (10 m, Sentinel-2 Mar–May 2024)"),
            "ndbi": (["#2563EB", "#F5F5F4", "#DC2626"], -0.5, 0.5, "NDBI", "Mysuru NDBI (10 m, Sentinel-2 Mar–May 2024)"),
            "ndwi": (["#8B5A2B", "#F5F5F4", "#2563EB"], -0.5, 0.5, "NDWI", "Mysuru NDWI (10 m, Sentinel-2 Mar–May 2024)"),
        }
        cols_list, vmin, vmax, lbl, title = spec_map[layer]
        with rasterio.Env(**GDAL_CLOUD_ENV):
            with rasterio.open(get_cog_uri(layer)) as src:
                raw = src.read(1, out_shape=(1, 850, 1106), resampling=rasterio.enums.Resampling.bilinear).astype(np.float32)
                b = src.bounds
                nd = src.nodata
                sc = float(src.scales[0]) if (src.scales and src.scales[0] is not None) else 1.0
                off = float(src.offsets[0]) if (src.offsets and src.offsets[0] is not None) else 0.0
        invalid = ~np.isfinite(raw)
        if nd is not None:
            invalid |= (raw == float(nd))
        arr = raw * sc + off if (sc != 1.0 or off != 0.0) else raw
        masked = np.ma.masked_where(invalid, arr)
        cmap = LinearSegmentedColormap.from_list(layer, cols_list)
        im = ax.imshow(masked, cmap=cmap, vmin=vmin, vmax=vmax, extent=[b.left, b.right, b.bottom, b.top])
        cbar = fig.colorbar(im, ax=ax, shrink=0.75)
        cbar.set_label(lbl)
        ax.set_title(title, fontweight="bold")
    elif layer == "hotspots":
        with rasterio.Env(**GDAL_CLOUD_ENV):
            with rasterio.open(get_cog_uri("lst")) as src:
                arr = src.read(1, out_shape=(1, 850, 1106), resampling=rasterio.enums.Resampling.nearest)
                b = src.bounds
        valid = (arr != -9999.0) & np.isfinite(arr)
        cls_arr = np.full(arr.shape, 255, dtype=np.uint8)
        cls_arr[valid & (arr < threshold)] = 0
        cls_arr[valid & (arr >= threshold)] = 1
        masked = np.ma.masked_where(cls_arr == 255, cls_arr)
        cmap = ListedColormap(["#D6CEC4", "#DC2626"])
        ax.imshow(masked, cmap=cmap, vmin=0, vmax=1, extent=[b.left, b.right, b.bottom, b.top])
        ax.set_title(f"Derived Thermal Hotspots (LST >= {threshold:.1f} °C · EPSG:32643)", fontweight="bold")
        patches = [
            Patch(color="#DC2626", label=f"Hotspot (>= {threshold:.1f} °C)"),
            Patch(color="#D6CEC4", label=f"Below Threshold (< {threshold:.1f} °C)"),
        ]
        ax.legend(handles=patches, loc="lower left", frameon=True, fontsize=8)
    else:
        with rasterio.Env(**GDAL_CLOUD_ENV):
            with rasterio.open(get_cog_uri("zones")) as src:
                arr = src.read(1, out_shape=(1, 850, 1106), resampling=rasterio.enums.Resampling.nearest)
                b = src.bounds
        masked = np.ma.masked_where(arr == 0, arr)
        cmap = ListedColormap(["#DC2626", "#38BDF8"])
        ax.imshow(masked, cmap=cmap, vmin=1, vmax=2, extent=[b.left, b.right, b.bottom, b.top])
        ax.set_title("Urban & Rural Zones — Approximate Reconstruction (Display Only)", fontweight="bold")
        patches = [
            Patch(color="#DC2626", label="Urban Core (approx. display only)"),
            Patch(color="#38BDF8", label="Rural Ring 2–10 km (approx. display only)"),
        ]
        ax.legend(handles=patches, loc="lower left", frameon=True, fontsize=8)

    ax.set_xlabel("Easting (m, EPSG:32643)")
    ax.set_ylabel("Northing (m, EPSG:32643)")
    fig.text(
        0.02, 0.01,
        "Mysuru Heat Explorer | Native CRS: EPSG:32643 | Landsat LST (~100m native, 30m delivered) != air temperature",
        fontsize=7.5, color="#444444",
    )
    plt.tight_layout(rect=[0, 0.03, 1, 1])
    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=180)
    plt.close(fig)
    return buf.getvalue()


def build_project_pdf(site_data: dict[str, Any]) -> bytes:
    """Generate the full academic project PDF report from verified data."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title="Mysuru Heat Explorer Report")
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("H1", parent=styles["Heading1"], textColor=colors.HexColor("#291C17"))
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], textColor=colors.HexColor("#A95732"))
    body = styles["BodyText"]

    story = [
        Paragraph("Mysuru Heat Explorer — Research Report", h1),
        Paragraph(site_data["project"]["full_title"], body),
        Spacer(1, 8),
        Paragraph(f"<b>Study Area:</b> {site_data['project']['study_area']} | <b>Period:</b> {site_data['project']['date_window']}", body),
        Paragraph(f"<b>Team:</b> {', '.join(site_data['project']['team'])} | <b>Guide:</b> {site_data['project']['guide']}", body),
        Spacer(1, 12),
        Paragraph("1. V3 Land-Cover Distribution (Computed from Master 10 m & 30 m COGs)", h2),
    ]

    lc_rows = [["Class", "10 m Area (km²)", "10 m Share (%)", "30 m Area (km²)", "30 m Mean LST (°C)"]]
    cw_map = {r["Class"]: r for r in site_data["classwise_lst_csv"] if r["Cells"] == "All cells"}
    for c10, c30 in zip(site_data["landcover_v3_10m"]["classes"], site_data["landcover_v3_30m"]["classes"]):
        lc_rows.append([
            c10["name"],
            f"{c10['area_km2']:.2f}",
            f"{c10['percent']:.2f}%",
            f"{c30['area_km2']:.2f}",
            f"{cw_map[c10['name']]['Mean LST (°C)']:.2f}",
        ])
    t_lc = Table(lc_rows, hAlign="LEFT")
    t_lc.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#291C17")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#F5EBDD")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
    ]))
    story.extend([t_lc, Spacer(1, 12)])

    story.append(Paragraph("2. SUHI Results (Source: Mysuru_V3_SUHI.csv — FINAL)", h2))
    suhi_rows = [["Cells", "Urban Mean (°C)", "Rural Mean (°C)", "SUHI (°C)", "Urban Area (km²)", "Rural Area (km²)"]]
    for r in site_data["suhi_final"]["rows"]:
        suhi_rows.append([
            r["Cells"],
            f"{r['Urban mean LST (°C)']:.2f}",
            f"{r['Rural mean LST (°C)']:.2f}",
            f"{r['SUHI (°C)']:.2f}",
            f"{r['Urban area (km2)']:.2f}",
            f"{r['Rural area (km2)']:.2f}",
        ])
    t_suhi = Table(suhi_rows, hAlign="LEFT")
    t_suhi.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#A95732")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
    ]))
    story.extend([t_suhi, Spacer(1, 8), Paragraph(site_data["suhi_final"]["negative_suhi_explanation"], body), Spacer(1, 12)])

    story.append(Paragraph("3. XGBoost Model & Validation Summary", h2))
    pt = site_data["model"]["polygon_test"]
    iv = site_data["model"]["independent_validation"]["headline_183"]
    story.append(Paragraph(
        f"<b>Polygon-based test (reproduced from model + training_samples_v3.csv, n={pt['n']}):</b> "
        f"Accuracy {pt['accuracy']*100:.2f}%, Macro F1 {pt['macro_f1']*100:.2f}%, Kappa {pt['kappa']:.4f}.",
        body,
    ))
    story.append(Paragraph(
        f"<b>Independent validation (validation_points_v3 (1).csv, n={iv['n']} exact-case):</b> "
        f"Accuracy {iv['accuracy']*100:.2f}%, Macro F1 {iv['macro_f1']*100:.2f}%, Kappa {iv['kappa']:.3f}. "
        f"{site_data['model']['independent_validation']['excluded_note']}",
        body,
    ))
    story.append(Spacer(1, 10))
    chart_png = render_chart_png("classwise_lst", site_data)
    story.append(RLImage(io.BytesIO(chart_png), width=420, height=258))
    story.append(Spacer(1, 10))
    story.append(Paragraph("4. Scientific Limitations & Provenance", h2))
    for lim in site_data["project"]["limitations"]:
        story.append(Paragraph(f"• {lim}", body))

    doc.build(story)
    return buf.getvalue()


def build_area_pdf(area_payload: dict[str, Any], site_data: dict[str, Any]) -> bytes:
    """Generate a PDF report for a selected area / hotspot query."""
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=A4, title="Mysuru Selected Area Heat Report")
    styles = getSampleStyleSheet()
    h1 = ParagraphStyle("H1", parent=styles["Heading1"], textColor=colors.HexColor("#291C17"))
    body = styles["BodyText"]

    story = [
        Paragraph("Mysuru Heat Explorer — Selected Area / Hotspot Report", h1),
        Spacer(1, 8),
        Paragraph("Generated from native EPSG:32643 master COGs (mysuru_lst_2024_30m_cog.tif, mysuru_landcover_v3_10m_cog.tif).", body),
        Spacer(1, 10),
    ]
    rows = [["Metric", "Value"]]
    for k, v in area_payload.items():
        if isinstance(v, (dict, list)):
            continue
        rows.append([str(k), str(v)])
    t = Table(rows, hAlign="LEFT")
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#291C17")),
        ("TEXTCOLOR", (0, 0), (-1, 0), colors.HexColor("#F5EBDD")),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
        ("FONTSIZE", (0, 0), (-1, -1), 9),
    ]))
    story.extend([t, Spacer(1, 12)])
    if isinstance(area_payload.get("land_cover_breakdown"), list):
        lc_rows = [["Class", "10 m Pixels", "Area (km²)", "Share (%)"]]
        for item in area_payload["land_cover_breakdown"]:
            lc_rows.append([item["class_name"], str(item["pixels_10m"]), str(item["area_km2"]), f"{item['percent']}%"])
        t2 = Table(lc_rows, hAlign="LEFT")
        t2.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#A95732")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
        ]))
        story.extend([t2, Spacer(1, 10)])

    story.append(Paragraph("Note: LST represents daytime surface temperature, not air temperature (Landsat ~100 m native thermal band delivered at 30 m).", body))
    doc.build(story)
    return buf.getvalue()


def build_hotspot_geotiff(threshold: float = 43.0) -> bytes:
    """Generate a documented derived binary GeoTIFF (EPSG:32643, 30 m) from mysuru_lst_2024_30m_cog.tif."""
    from rasterio.io import MemoryFile

    with rasterio.Env(**GDAL_CLOUD_ENV):
        with rasterio.open(get_cog_uri("lst")) as src:
            lst = src.read(1)
            profile = src.profile.copy()

    valid = (lst != -9999.0) & np.isfinite(lst)
    out = np.full(lst.shape, 255, dtype=np.uint8)
    out[valid & (lst < threshold)] = 0
    out[valid & (lst >= threshold)] = 1

    profile.update(driver="GTiff", dtype="uint8", count=1, nodata=255, compress="DEFLATE", tiled=True)
    with MemoryFile() as mem:
        with mem.open(**profile) as dst:
            dst.write(out, 1)
            dst.update_tags(
                DERIVED_FROM="data/processed/cogs/mysuru_lst_2024_30m_cog.tif",
                THRESHOLD_C=f"{threshold:.2f}",
                VALUES="1=Hotspot (>=threshold), 0=Below threshold, 255=Nodata",
            )
        return mem.read()
