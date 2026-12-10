"""Inspect metadata and sampled band ranges of >1.5 GB Drive GeoTIFFs via prefix read.

Uses `gdrive readonly download` into a temporary file, terminates the process tree
once ~35 MB (enough for the BigTIFF IFD header at offset 16 plus leading strips/tiles)
has been written, inspects CRS/resolution/extent/bands/nodata/sampled ranges via rasterio,
and removes the temporary prefix file.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import time
from pathlib import Path

import numpy as np
import rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import Window

ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = ROOT / "docs" / "drive_manifest.json"
OUT_PATH = ROOT / "docs" / "stage1_large_prefix_inspection.json"
TMP_DIR = ROOT / "docs" / "_prefix_tmp"

TARGET_NAMES = [
    "Mysuru_District_UHI_2024-0000000000-0000000000.tif",
    "Mysuru_District_UHI_2024_v1-0000000000-0000000000.tif",
    "Mysuru_V3_XGBoost_Predictors-0000000000-0000000000.tif",
    "mysuru_xgb_predictors_2024-0000000000-0000000000.tif",
    "Mysuru_XGBoost_Final_Predictors-0000000000-0000000000.tif",
]


def download_prefix(file_id: str, dest: Path, min_bytes: int = 35 * 1024 * 1024) -> bool:
    gdrive_bin = shutil.which("gdrive") or "gdrive"
    for attempt in range(1, 5):
        if dest.exists():
            dest.unlink()
        proc = subprocess.Popen(
            [gdrive_bin, "readonly", "download", file_id, "--out", str(dest)],
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            shell=gdrive_bin.lower().endswith((".cmd", ".bat")),
        )
        start = time.monotonic()
        reached = False
        while time.monotonic() - start < 90:
            if dest.exists() and dest.stat().st_size >= min_bytes:
                reached = True
                break
            if proc.poll() is not None:
                break
            time.sleep(0.5)

        if proc.poll() is None:
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                capture_output=True,
            )
            proc.wait(timeout=10)

        if reached or (dest.exists() and dest.stat().st_size >= 15 * 1024 * 1024):
            return True

        err = ""
        if proc.stderr:
            err = proc.stderr.read().decode(errors="ignore")
        print(f"[RETRY {attempt}] {dest.name} prefix failed ({err.strip()[:160]})", flush=True)
        time.sleep(5 * attempt)
    return False


def inspect_prefix(path: Path, full_size: int) -> dict:
    with rasterio.open(path) as src:
        wgs84_bounds = None
        if src.crs:
            wgs84_bounds = list(transform_bounds(src.crs, "EPSG:4326", *src.bounds))

        bands_info = []
        # Read first ~2000 rows in 256-row strips to sample valid pixels from prefix
        for b in range(1, src.count + 1):
            sample_vals = []
            for r in range(0, min(src.height, 2560), 256):
                nrows = min(256, src.height - r)
                try:
                    arr = src.read(b, window=Window(0, r, src.width, nrows), masked=True)
                    v = arr.compressed()
                    if np.issubdtype(v.dtype, np.floating):
                        v = v[np.isfinite(v)]
                    if v.size > 0:
                        sample_vals.append(v)
                except Exception:
                    break

            info: dict = {
                "band": b,
                "name": src.descriptions[b - 1] if src.descriptions else None,
                "dtype": src.dtypes[b - 1],
                "nodata": src.nodatavals[b - 1],
            }
            if sample_vals:
                cat = np.concatenate(sample_vals)
                info["sampled_valid_pixels"] = int(cat.size)
                info["sampled_min"] = float(np.min(cat))
                info["sampled_max"] = float(np.max(cat))
                info["sampled_mean"] = float(np.mean(cat))
                info["value_range_note"] = "sampled (first ~35 MB prefix)"
            else:
                info["sampled_valid_pixels"] = 0
                info["value_range_note"] = "no valid pixels in leading prefix strips (masked/nodata border)"
            bands_info.append(info)

        return {
            "name": path.name,
            "full_size_bytes": full_size,
            "prefix_bytes_read": path.stat().st_size,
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


def main() -> int:
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    by_name = {m["name"]: m for m in manifest if m.get("name") in TARGET_NAMES}

    results = []
    for name in TARGET_NAMES:
        item = by_name[name]
        tmp_path = TMP_DIR / name
        print(f"Fetching ~35 MB prefix for {name}...", flush=True)
        ok = download_prefix(item["id"], tmp_path)
        if not ok:
            results.append({"name": name, "error": "Failed to fetch prefix"})
            continue
        print(f"Inspecting prefix ({tmp_path.stat().st_size:,} bytes)...", flush=True)
        try:
            results.append(inspect_prefix(tmp_path, int(item["size"])))
        except Exception as exc:
            results.append({"name": name, "error": str(exc)})
        finally:
            if tmp_path.exists():
                tmp_path.unlink()
        time.sleep(2.0)

    if TMP_DIR.exists():
        try:
            TMP_DIR.rmdir()
        except OSError:
            pass

    OUT_PATH.write_text(json.dumps(results, indent=2), encoding="utf-8")
    print(f"Wrote {OUT_PATH}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
