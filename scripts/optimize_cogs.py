"""Create optimized Cloud Optimized GeoTIFF (COG) copies for free-tier web rendering.

Reads native-CRS COGs from data/processed/cogs/ (read-only; originals remain
100% untouched) and writes web-optimized COGs to data/processed/cogs_web/:
- mysuru_s2_optical_10m_web_cog.tif: 4-band uint8 RGBA (WEBP quality=92) matching
  tiles.py true-color stretch (reflectance 0..0.30, gamma 1.15).
- mysuru_ndvi_10m_web_cog.tif, mysuru_ndbi_10m_web_cog.tif, mysuru_ndwi_10m_web_cog.tif:
  int16 with scale=0.0001, nodata=-32768 (ZSTD level=9, predictor=2), preserving
  0.0001 precision (matching /api/pixel 4-decimal output).
"""
from __future__ import annotations

import shutil
from pathlib import Path
import numpy as np
import rasterio
from rasterio.enums import Resampling
from rasterio.shutil import copy as rio_copy
from rasterio.windows import Window

ROOT = Path(__file__).resolve().parent.parent
SRC_COGS = ROOT / "data" / "processed" / "cogs"
WEB_COGS = ROOT / "data" / "processed" / "cogs_web"
WEB_COGS.mkdir(parents=True, exist_ok=True)


def build_s2_web_cog() -> Path:
    src_path = SRC_COGS / "mysuru_s2_optical_10m_cog.tif"
    tmp_path = WEB_COGS / "_tmp_s2_web.tif"
    out_path = WEB_COGS / "mysuru_s2_optical_10m_web_cog.tif"
    if out_path.exists():
        return out_path

    with rasterio.open(src_path) as src:
        profile = {
            "driver": "GTiff",
            "height": src.height,
            "width": src.width,
            "count": 4,
            "dtype": "uint8",
            "crs": src.crs,
            "transform": src.transform,
            "tiled": True,
            "blockxsize": 512,
            "blockysize": 512,
            "compress": "webp",
            "webp_level": 92,
            "interleave": "pixel",
            "BIGTIFF": "IF_NEEDED",
        }
        with rasterio.open(tmp_path, "w", **profile) as dst:
            dst.set_band_description(1, "Red_B4_uint8")
            dst.set_band_description(2, "Green_B3_uint8")
            dst.set_band_description(3, "Blue_B2_uint8")
            dst.set_band_description(4, "Alpha")
            for row in range(0, src.height, 1024):
                h = min(1024, src.height - row)
                win = Window(0, row, src.width, h)
                arr = src.read((3, 2, 1), window=win)  # B4, B3, B2
                rgb = np.transpose(arr, (1, 2, 0)).astype(np.float32)
                valid = (
                    np.all(np.isfinite(rgb) & (rgb > -9000.0), axis=2)
                    & (np.sum(np.abs(rgb), axis=2) > 0.0)
                )
                scaled = np.power(np.clip(rgb / 0.30, 0.0, 1.0), 1.0 / 1.15)
                rgba = np.zeros((4, h, src.width), dtype=np.uint8)
                rgba[:3] = np.transpose((scaled * 255.0).astype(np.uint8), (2, 0, 1))
                rgba[3] = np.where(valid, 255, 0).astype(np.uint8)
                dst.write(rgba, window=win)

    with rasterio.open(tmp_path, "r+") as ds:
        ds.build_overviews([2, 4, 8, 16, 32], Resampling.average)
        ds.update_tags(ns="rio_overview", resampling="average")

    # Convert to strict COG layout with overviews before image data
    if out_path.exists():
        out_path.unlink()
    rio_copy(
        tmp_path,
        out_path,
        driver="COG",
        compress="webp",
        quality=92,
        blocksize=512,
        overview_resampling="average",
        BIGTIFF="IF_NEEDED",
    )
    tmp_path.unlink(missing_ok=True)
    return out_path


def build_scaled_spectral_cog(layer_name: str) -> Path:
    src_path = SRC_COGS / f"mysuru_{layer_name}_10m_cog.tif"
    tmp_path = WEB_COGS / f"_tmp_{layer_name}_web.tif"
    out_path = WEB_COGS / f"mysuru_{layer_name}_10m_web_cog.tif"
    if out_path.exists():
        return out_path

    scale = 0.0001
    nodata_i16 = -32768

    with rasterio.open(src_path) as src:
        profile = {
            "driver": "GTiff",
            "height": src.height,
            "width": src.width,
            "count": 1,
            "dtype": "int16",
            "nodata": nodata_i16,
            "crs": src.crs,
            "transform": src.transform,
            "tiled": True,
            "blockxsize": 512,
            "blockysize": 512,
            "compress": "zstd",
            "zstd_level": 9,
            "predictor": 2,
        }
        with rasterio.open(tmp_path, "w", **profile) as dst:
            dst.scales = (scale,)
            dst.offsets = (0.0,)
            for row in range(0, src.height, 1024):
                h = min(1024, src.height - row)
                win = Window(0, row, src.width, h)
                arr = src.read(1, window=win).astype(np.float32)
                valid = np.isfinite(arr)
                if src.nodata is not None:
                    valid &= (arr != src.nodata)
                scaled = np.full(arr.shape, nodata_i16, dtype=np.int16)
                q = np.clip(np.round(arr[valid] / scale), -32767, 32767).astype(np.int16)
                scaled[valid] = q
                dst.write(scaled, 1, window=win)

    with rasterio.open(tmp_path, "r+") as ds:
        ds.build_overviews([2, 4, 8, 16, 32], Resampling.average)

    if out_path.exists():
        out_path.unlink()
    rio_copy(
        tmp_path,
        out_path,
        driver="COG",
        compress="zstd",
        level=9,
        predictor=2,
        blocksize=512,
        overview_resampling="average",
    )
    tmp_path.unlink(missing_ok=True)
    return out_path


def verify_outputs() -> None:
    print("\n=== SIZE COMPARISON (ORIGINAL vs WEB-OPTIMIZED) ===")
    total_orig = 0.0
    total_web = 0.0
    pairs = [
        ("mysuru_s2_optical_10m_cog.tif", "mysuru_s2_optical_10m_web_cog.tif"),
        ("mysuru_ndvi_10m_cog.tif", "mysuru_ndvi_10m_web_cog.tif"),
        ("mysuru_ndbi_10m_cog.tif", "mysuru_ndbi_10m_web_cog.tif"),
        ("mysuru_ndwi_10m_cog.tif", "mysuru_ndwi_10m_web_cog.tif"),
    ]
    for orig_n, web_n in pairs:
        om = (SRC_COGS / orig_n).stat().st_size / 1048576
        wm = (WEB_COGS / web_n).stat().st_size / 1048576
        total_orig += om
        total_web += wm
        print(f"  {orig_n:32s}: {om:7.2f} MB -> {web_n:34s}: {wm:7.2f} MB ({wm/om*100:.1f}%)")
    print(f"  4 large COGs total: {total_orig:.2f} MB -> {total_web:.2f} MB")

    # Numerical precision audit across 500 random valid coordinates for ndvi, ndbi, ndwi
    rng = np.random.default_rng(42)
    for lyr in ("ndvi", "ndbi", "ndwi"):
        p_orig = SRC_COGS / f"mysuru_{lyr}_10m_cog.tif"
        p_web = WEB_COGS / f"mysuru_{lyr}_10m_web_cog.tif"
        with rasterio.open(p_orig) as so, rasterio.open(p_web) as sw:
            xs = rng.uniform(so.bounds.left + 1000, so.bounds.right - 1000, 1000)
            ys = rng.uniform(so.bounds.bottom + 1000, so.bounds.top - 1000, 1000)
            pts = list(zip(xs, ys))
            vo = np.array([v[0] for v in so.sample(pts)], dtype=np.float32)
            vw_raw = np.array([v[0] for v in sw.sample(pts)], dtype=np.float32)
            valid = np.isfinite(vo) & (vw_raw != sw.nodata)
            vw = vw_raw[valid] * sw.scales[0] + sw.offsets[0]
            max_err = float(np.max(np.abs(vo[valid] - vw)))
            round_match = float(np.mean(np.round(vo[valid], 4) == np.round(vw, 4)) * 100.0)
            print(f"  [{lyr.upper()}] valid={int(np.sum(valid))}/1000 | max_abs_err={max_err:.6f} | exact_4dec_match={round_match:.2f}%")
            assert max_err <= 0.000051, f"{lyr} quantization error exceeded 0.00005: {max_err}"


if __name__ == "__main__":
    print("Building optimized Sentinel-2 RGBA WEBP COG...")
    build_s2_web_cog()
    for idx_name in ("ndvi", "ndbi", "ndwi"):
        print(f"Building scaled int16 ZSTD COG for {idx_name.upper()}...")
        build_scaled_spectral_cog(idx_name)
    verify_outputs()
