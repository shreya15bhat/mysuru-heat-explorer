"""COG tile rendering via rio-tiler for Mysuru Heat Explorer.

Reads native-CRS (EPSG:32643) master COGs and reprojects display tiles
to Web Mercator (EPSG:3857) at request time only. Uses nearest-neighbour
resampling for categorical layers (land cover, zones) and bilinear for
continuous layers (optical imagery, LST, spectral indices).
"""
from __future__ import annotations

import io
from functools import lru_cache

import numpy as np
import rasterio
from PIL import Image
from rio_tiler.errors import TileOutsideBounds
from rio_tiler.io import Reader

from backend.cog_store import GDAL_CLOUD_ENV, get_cog_uri


@lru_cache(maxsize=1)
def _transparent_tile_png() -> bytes:
    img = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return buf.getvalue()


def _interpolate_ramp(norm: np.ndarray, stops: list[tuple[float, tuple[int, int, int]]]) -> np.ndarray:
    """Linearly interpolate a [0, 1] array across RGB color stops -> (H, W, 3) uint8."""
    norm_c = np.clip(norm, 0.0, 1.0)
    rgb = np.zeros((*norm_c.shape, 3), dtype=np.float32)
    for i in range(len(stops) - 1):
        t0, c0 = stops[i]
        t1, c1 = stops[i + 1]
        if i == 0:
            mask = norm_c <= t1
        elif i == len(stops) - 2:
            mask = norm_c > t0
        else:
            mask = (norm_c > t0) & (norm_c <= t1)
        if not np.any(mask):
            continue
        frac = np.clip((norm_c[mask] - t0) / max(t1 - t0, 1e-6), 0.0, 1.0)
        for ch in range(3):
            rgb[mask, ch] = c0[ch] + frac * (c1[ch] - c0[ch])
    return rgb.astype(np.uint8)


# Scientific color ramps (NOT themed)
LST_STOPS = [
    (0.00, (37, 99, 235)),    # Blue (coolest ~28 C)
    (0.20, (6, 182, 212)),    # Cyan
    (0.40, (34, 197, 94)),    # Green
    (0.60, (250, 204, 21)),   # Yellow
    (0.80, (249, 115, 22)),   # Orange
    (1.00, (220, 38, 38)),    # Red (hottest ~52 C)
]

NDVI_STOPS = [
    (0.00, (120, 68, 33)),    # Brown
    (0.35, (234, 179, 8)),    # Yellow
    (1.00, (22, 163, 74)),    # Green
]

NDBI_STOPS = [
    (0.00, (37, 99, 235)),    # Blue
    (0.50, (245, 245, 244)),  # Off-white
    (1.00, (220, 38, 38)),    # Red
]

NDWI_STOPS = [
    (0.00, (139, 90, 43)),    # Brown
    (0.50, (245, 245, 244)),  # Off-white
    (1.00, (37, 99, 235)),    # Blue
]

ELEV_STOPS = [
    (0.00, (22, 101, 52)),
    (0.45, (202, 138, 4)),
    (1.00, (185, 28, 28)),
]


def render_tile_png(
    layer: str,
    z: int,
    x: int,
    y: int,
    threshold: float | None = None,
) -> bytes:
    uri = get_cog_uri(layer, prefer_web=True)

    is_cat = layer in ("landcover", "landcover_30m", "zones")
    resamp = "nearest" if is_cat else "bilinear"

    is_uint8_sat = False
    scale_f = 1.0
    offset_f = 0.0
    src_nodata = None

    try:
        with rasterio.Env(**GDAL_CLOUD_ENV):
            with Reader(uri) as src:
                ds_dtype = str(src.dataset.dtypes[0]) if src.dataset.dtypes else ""
                src_nodata = src.dataset.nodata
                if src.dataset.scales and src.dataset.scales[0] is not None:
                    scale_f = float(src.dataset.scales[0])
                if src.dataset.offsets and src.dataset.offsets[0] is not None:
                    offset_f = float(src.dataset.offsets[0])
                if layer == "satellite":
                    if ds_dtype == "uint8":
                        is_uint8_sat = True
                        img = src.tile(x, y, z, indexes=(1, 2, 3), resampling_method=resamp)
                    else:
                        img = src.tile(x, y, z, indexes=(3, 2, 1), resampling_method=resamp)
                else:
                    img = src.tile(x, y, z, indexes=(1,), resampling_method=resamp)
    except TileOutsideBounds:
        return _transparent_tile_png()

    data = img.data
    mask = img.mask  # 255 = valid, 0 = masked
    valid = (mask > 0)

    h, w = data.shape[1], data.shape[2]
    rgba = np.zeros((h, w, 4), dtype=np.uint8)

    if layer == "satellite":
        if is_uint8_sat:
            rgb = np.transpose(data, (1, 2, 0)).astype(np.uint8)
            valid_sat = valid & (np.sum(rgb, axis=2) > 0)
            rgba[..., :3] = rgb
            rgba[..., 3] = np.where(valid_sat, 255, 0).astype(np.uint8)
        else:
            # Sentinel-2 reflectance [0, 0.30] with gentle gamma 1.15
            rgb = np.transpose(data, (1, 2, 0)).astype(np.float32)
            valid_sat = valid & np.all(np.isfinite(rgb) & (rgb > -9000.0), axis=2) & (np.sum(np.abs(rgb), axis=2) > 0.0)
            scaled = np.clip(rgb / 0.30, 0.0, 1.0)
            scaled = np.power(scaled, 1.0 / 1.15)
            rgba[..., :3] = (scaled * 255.0).astype(np.uint8)
            rgba[..., 3] = np.where(valid_sat, 255, 0).astype(np.uint8)
    elif layer in ("landcover", "landcover_30m"):
        arr = data[0]
        valid_lc = valid & (arr != 255)
        lut = {
            0: (37, 99, 235),   # Water = Blue
            1: (22, 163, 74),   # Vegetation = Green
            2: (220, 38, 38),   # Built-up = Red
            3: (234, 179, 8),   # Bare Soil = Yellow
        }
        for cid, col in lut.items():
            m = valid_lc & (arr == cid)
            rgba[m, 0], rgba[m, 1], rgba[m, 2], rgba[m, 3] = col[0], col[1], col[2], 230
    elif layer == "zones":
        arr = data[0]
        m_u = valid & (arr == 1)
        m_r = valid & (arr == 2)
        rgba[m_u] = [220, 38, 38, 200]    # Urban Core (approx)
        rgba[m_r] = [56, 189, 248, 175]   # Rural Ring (approx)
    elif layer == "lst":
        arr = data[0].astype(np.float32)
        valid_lst = valid & np.isfinite(arr) & (arr != -9999.0)
        norm = (arr - 28.0) / (52.0 - 28.0)
        rgba[..., :3] = _interpolate_ramp(norm, LST_STOPS)
        rgba[..., 3] = np.where(valid_lst, 235, 0).astype(np.uint8)
    elif layer == "hotspots":
        thr = 43.0 if threshold is None else float(threshold)
        arr = data[0].astype(np.float32)
        valid_lst = valid & np.isfinite(arr) & (arr != -9999.0)
        hot = valid_lst & (arr >= thr)
        # Stronger orange-red above threshold
        norm = np.clip((arr - thr) / 8.0, 0.0, 1.0)
        rgba[hot, 0] = 239
        rgba[hot, 1] = np.clip(115 - (norm[hot] * 85), 25, 130).astype(np.uint8)
        rgba[hot, 2] = 35
        rgba[hot, 3] = 215
    elif layer in ("ndvi", "ndbi", "ndwi", "elevation", "purity"):
        raw = data[0].astype(np.float32)
        valid_f = valid & np.isfinite(raw)
        if src_nodata is not None:
            valid_f &= (raw != float(src_nodata))
        arr = raw * scale_f + offset_f if (scale_f != 1.0 or offset_f != 0.0) else raw
        if layer == "ndvi":
            norm = (arr - (-0.2)) / (0.8 - (-0.2))
            stops = NDVI_STOPS
        elif layer == "ndbi":
            norm = (arr - (-0.5)) / (0.5 - (-0.5))
            stops = NDBI_STOPS
        elif layer == "ndwi":
            norm = (arr - (-0.5)) / (0.5 - (-0.5))
            stops = NDWI_STOPS
        elif layer == "elevation":
            norm = (arr - 600.0) / (1100.0 - 600.0)
            stops = ELEV_STOPS
        else:
            norm = arr
            stops = NDBI_STOPS
        rgba[..., :3] = _interpolate_ramp(norm, stops)
        rgba[..., 3] = np.where(valid_f, 230, 0).astype(np.uint8)

    out = Image.fromarray(rgba, mode="RGBA")
    buf = io.BytesIO()
    out.save(buf, format="PNG", optimize=False)
    return buf.getvalue()
