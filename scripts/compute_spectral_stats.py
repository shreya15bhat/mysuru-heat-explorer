"""Compute reproducible spectral index statistics (NDVI, NDBI, NDWI) from native EPSG:32643 10 m COGs.

Updates data/processed/site_data.json['spectral_indices'] and records the
documented calculation method in data_sources.json without altering any existing
approved metrics.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import rasterio

ROOT = Path(__file__).resolve().parent.parent
COGS = ROOT / "data" / "processed" / "cogs"
PROC = ROOT / "data" / "processed"


def compute_index_stats(cog_name: str, label: str, formula: str) -> dict:
    path = COGS / cog_name
    with rasterio.open(path) as src:
        arr = src.read(1)
        crs = str(src.crs)
        res = [abs(float(src.transform.a)), abs(float(src.transform.e))]

    valid = arr[np.isfinite(arr)]
    del arr
    total_valid = int(valid.size)

    bins = np.round(np.linspace(-1.0, 1.0, 41), 2)  # 0.05 width across [-1.0, 1.0]
    counts, edges = np.histogram(np.clip(valid, -1.0, 1.0), bins=bins)
    histogram = [
        {
            "bin_start": float(edges[i]),
            "bin_end": float(edges[i + 1]),
            "label": f"{edges[i]:.2f} to {edges[i+1]:.2f}",
            "pixels": int(counts[i]),
            "percent": round(int(counts[i]) / total_valid * 100.0, 3) if total_valid else 0.0,
        }
        for i in range(len(counts))
        if int(counts[i]) > 0
    ]

    mean_v = float(np.mean(valid))
    std_v = float(np.std(valid))
    min_v = float(np.min(valid))
    max_v = float(np.max(valid))
    p05_v, med_v, p95_v = [float(x) for x in np.percentile(valid, [5, 50, 95])]

    return {
        "index": label,
        "formula": formula,
        "source_file": f"data/processed/cogs/{cog_name}",
        "crs": crs,
        "resolution_m": res[0],
        "status": "computed",
        "method": "Exact full-raster numpy statistics over finite pixels in native EPSG:32643 10 m COG (step 0.05 histogram)",
        "valid_pixels": total_valid,
        "valid_area_km2": round(total_valid * 0.0001, 2),
        "min": round(min_v, 4),
        "max": round(max_v, 4),
        "mean": round(mean_v, 4),
        "median": round(med_v, 4),
        "std": round(std_v, 4),
        "p05": round(p05_v, 4),
        "p95": round(p95_v, 4),
        "histogram": histogram,
    }


def main() -> None:
    site_path = PROC / "site_data.json"
    ds_path = ROOT / "data_sources.json"

    site_data = json.loads(site_path.read_text(encoding="utf-8"))
    data_sources = json.loads(ds_path.read_text(encoding="utf-8"))

    specs = [
        ("ndvi", "mysuru_ndvi_10m_cog.tif", "NDVI", "(B8 - B4) / (B8 + B4)"),
        ("ndbi", "mysuru_ndbi_10m_cog.tif", "NDBI", "(B11 - B8) / (B11 + B8)"),
        ("ndwi", "mysuru_ndwi_10m_cog.tif", "NDWI", "(B3 - B8) / (B3 + B8)"),
    ]

    spectral = {}
    for key, cog, label, formula in specs:
        print(f"Computing full-raster statistics for {label} ({cog})...")
        spectral[key] = compute_index_stats(cog, label, formula)
        print(
            f"  {label}: valid={spectral[key]['valid_pixels']:,}, "
            f"min={spectral[key]['min']}, max={spectral[key]['max']}, "
            f"mean={spectral[key]['mean']}, median={spectral[key]['median']}, std={spectral[key]['std']}"
        )

    site_data["spectral_indices"] = spectral
    site_path.write_text(json.dumps(site_data, indent=2), encoding="utf-8")

    data_sources.setdefault("features", {})["spectral_index_layer_statistics"] = {
        "source_files": {
            "NDVI": "data/processed/cogs/mysuru_ndvi_10m_cog.tif",
            "NDBI": "data/processed/cogs/mysuru_ndbi_10m_cog.tif",
            "NDWI": "data/processed/cogs/mysuru_ndwi_10m_cog.tif",
        },
        "script": "scripts/compute_spectral_stats.py",
        "status": "computed",
        "method": "Full-raster finite-pixel min, max, mean, median, std, P05, P95, and 0.05-bin histogram in native EPSG:32643",
    }
    ds_path.write_text(json.dumps(data_sources, indent=2), encoding="utf-8")
    print("Updated data/processed/site_data.json and data_sources.json cleanly.")


if __name__ == "__main__":
    main()
