"""Stage 1 inventory inspector for Mysuru Heat Explorer.

Safely inspects downloaded CSVs, PKL checksums (without loading pickle!),
and GeoTIFF metadata/statistics using rasterio windowed reads, outputting
a JSON report to docs/stage1_inspection.json for INVENTORY.md generation.
"""
from __future__ import annotations

import hashlib
import json
from pathlib import Path

import numpy as np
import pandas as pd
import rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import Window

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_PATH = ROOT / "docs" / "stage1_inspection.json"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def inspect_raster(path: Path) -> dict:
    with rasterio.open(path) as src:
        wgs84_bounds = None
        if src.crs:
            try:
                wgs84_bounds = list(transform_bounds(src.crs, "EPSG:4326", *src.bounds))
            except Exception as exc:
                wgs84_bounds = f"error: {exc}"

        bands_info = []
        is_categorical = (
            "landcover" in path.name.lower()
            or all(np.issubdtype(np.dtype(dt), np.integer) for dt in src.dtypes)
        )
        strip_rows = 1024
        band_stats = [
            {
                "valid_count": 0,
                "b_min": None,
                "b_max": None,
                "b_sum": 0.0,
                "uniq_counts": {},
            }
            for _ in range(src.count)
        ]

        for row_off in range(0, src.height, strip_rows):
            nrows = min(strip_rows, src.height - row_off)
            win = Window(0, row_off, src.width, nrows)
            cube = src.read(window=win, masked=True)
            for b_idx in range(src.count):
                arr = cube[b_idx]
                valid = arr.compressed()
                if np.issubdtype(valid.dtype, np.floating):
                    valid = valid[np.isfinite(valid)]
                if valid.size == 0:
                    continue
                st = band_stats[b_idx]
                st["valid_count"] += int(valid.size)
                c_min = float(np.min(valid))
                c_max = float(np.max(valid))
                st["b_min"] = c_min if st["b_min"] is None else min(st["b_min"], c_min)
                st["b_max"] = c_max if st["b_max"] is None else max(st["b_max"], c_max)
                st["b_sum"] += float(np.sum(valid, dtype=np.float64))

                if is_categorical and len(st["uniq_counts"]) <= 50:
                    vals, cnts = np.unique(valid, return_counts=True)
                    for k, v in zip(vals.tolist(), cnts.tolist()):
                        sk = str(k)
                        st["uniq_counts"][sk] = st["uniq_counts"].get(sk, 0) + int(v)

        total_count = int(src.width * src.height)
        for b_idx in range(src.count):
            b = b_idx + 1
            st = band_stats[b_idx]
            valid_count = st["valid_count"]
            info: dict = {
                "band": b,
                "name": src.descriptions[b_idx] if src.descriptions else None,
                "dtype": src.dtypes[b_idx],
                "nodata": src.nodatavals[b_idx],
                "valid_pixels": valid_count,
                "total_pixels": total_count,
                "tags": src.tags(b),
            }
            if valid_count > 0:
                info["min"] = st["b_min"]
                info["max"] = st["b_max"]
                info["mean"] = st["b_sum"] / valid_count
                if is_categorical and 0 < len(st["uniq_counts"]) <= 30:
                    info["unique_values"] = st["uniq_counts"]
            bands_info.append(info)

        return {
            "rel_path": str(path.relative_to(ROOT)).replace("\\", "/"),
            "size_bytes": path.stat().st_size,
            "crs": str(src.crs) if src.crs else None,
            "resolution": [float(src.res[0]), float(src.res[1])],
            "width": src.width,
            "height": src.height,
            "band_count": src.count,
            "bounds_native": [float(x) for x in src.bounds],
            "bounds_wgs84": wgs84_bounds,
            "nodata": src.nodata,
            "driver": src.driver,
            "tags": src.tags(),
            "bands": bands_info,
        }


def inspect_csv(path: Path) -> dict:
    df = pd.read_csv(path)
    return {
        "rel_path": str(path.relative_to(ROOT)).replace("\\", "/"),
        "size_bytes": path.stat().st_size,
        "sha256": sha256_file(path),
        "rows": int(len(df)),
        "columns": list(df.columns),
        "head": df.head(5).to_dict(orient="records"),
    }


def main() -> int:
    rasters = []
    csvs = []
    pkls = []
    images = []

    for path in sorted(RAW_DIR.rglob("*")):
        if not path.is_file():
            continue
        suffix = path.suffix.lower()
        if suffix in (".tif", ".tiff"):
            print(f"Inspecting raster: {path.relative_to(RAW_DIR)}", flush=True)
            rasters.append(inspect_raster(path))
        elif suffix == ".csv":
            print(f"Inspecting csv: {path.relative_to(RAW_DIR)}", flush=True)
            csvs.append(inspect_csv(path))
        elif suffix == ".pkl":
            print(f"Checksumming pkl (NO LOAD): {path.relative_to(RAW_DIR)}", flush=True)
            pkls.append(
                {
                    "rel_path": str(path.relative_to(ROOT)).replace("\\", "/"),
                    "size_bytes": path.stat().st_size,
                    "sha256": sha256_file(path),
                }
            )
        elif suffix in (".png", ".jpg", ".jpeg"):
            images.append(
                {
                    "rel_path": str(path.relative_to(ROOT)).replace("\\", "/"),
                    "size_bytes": path.stat().st_size,
                    "sha256": sha256_file(path),
                }
            )

    report = {
        "rasters": rasters,
        "csvs": csvs,
        "pkls": pkls,
        "images": images,
    }
    OUT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
