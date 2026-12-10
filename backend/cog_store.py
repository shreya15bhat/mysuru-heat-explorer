"""Hybrid local / GitHub-Release COG resolver for zero-cost stateless hosting.

Priority for runtime map/analysis layers:
1. Local web-optimized COG in data/processed/cogs_web/ (if present locally).
2. Local original COG in data/processed/cogs/ (if present locally).
3. Cloud / Render mode (no 2 GB persistent disk assumed):
   - Compact core COGs (~72 MB total across 7 files) are downloaded once
     into ephemeral cache (/tmp/mysuru_cogs) for low-latency hotspots & sampling.
   - Larger 10 m spectral COGs (ndvi, ndbi, ndwi ~125 MB each) stream directly
     via GDAL /vsicurl/ HTTP Range requests from GitHub Releases.
"""
from __future__ import annotations

import os
import threading
import time
from pathlib import Path
import httpx

ROOT = Path(__file__).resolve().parent.parent
COGS_DIR = ROOT / "data" / "processed" / "cogs"
WEB_COGS_DIR = ROOT / "data" / "processed" / "cogs_web"
CACHE_DIR = Path(os.environ.get("COG_CACHE_DIR", str(ROOT / "data" / "processed" / "_cache_cogs")))

RASTER_RELEASE_BASE = os.environ.get(
    "RASTER_RELEASE_BASE",
    "https://github.com/shreya15bhat/mysuru-heat-explorer/releases/download/v1.0-rasters",
).rstrip("/")

GDAL_CLOUD_ENV: dict[str, str] = {
    "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
    "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
    "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif",
    "VSI_CACHE": "TRUE",
    "VSI_CACHE_SIZE": "25000000",
    "GDAL_HTTP_TIMEOUT": "20",
}

# Maps backend layer key -> (local_web_name, local_orig_name, release_web_name, cache_locally)
LAYER_SPEC: dict[str, tuple[str | None, str, str, bool]] = {
    "satellite": ("mysuru_s2_optical_10m_web_cog.tif", "mysuru_s2_optical_10m_cog.tif", "mysuru_s2_optical_10m_web_cog.tif", True),
    "landcover": (None, "mysuru_landcover_v3_10m_cog.tif", "mysuru_landcover_v3_10m_cog.tif", True),
    "landcover_30m": (None, "mysuru_landcover_v3_30m_cog.tif", "mysuru_landcover_v3_30m_cog.tif", True),
    "lst": (None, "mysuru_lst_2024_30m_cog.tif", "mysuru_lst_2024_30m_cog.tif", True),
    "hotspots": (None, "mysuru_lst_2024_30m_cog.tif", "mysuru_lst_2024_30m_cog.tif", True),
    "zones": (None, "mysuru_suhi_zones_approx_30m_cog.tif", "mysuru_suhi_zones_approx_30m_cog.tif", True),
    "ndvi": ("mysuru_ndvi_10m_web_cog.tif", "mysuru_ndvi_10m_cog.tif", "mysuru_ndvi_10m_web_cog.tif", False),
    "ndbi": ("mysuru_ndbi_10m_web_cog.tif", "mysuru_ndbi_10m_cog.tif", "mysuru_ndbi_10m_web_cog.tif", False),
    "ndwi": ("mysuru_ndwi_10m_web_cog.tif", "mysuru_ndwi_10m_cog.tif", "mysuru_ndwi_10m_web_cog.tif", False),
    "elevation": (None, "mysuru_elevation_srtm_30m_cog.tif", "mysuru_elevation_srtm_30m_cog.tif", True),
    "purity": (None, "mysuru_purity_v3_30m_cog.tif", "mysuru_purity_v3_30m_cog.tif", True),
}

# Maps public download catalog filename -> untouched original release asset name
DOWNLOAD_RELEASE_ASSETS: dict[str, str] = {
    "Mysuru_Sentinel2_Optical_10m_COG.tif": "mysuru_s2_optical_10m_cog.tif",
    "Mysuru_NDVI_10m_COG.tif": "mysuru_ndvi_10m_cog.tif",
    "Mysuru_NDBI_10m_COG.tif": "mysuru_ndbi_10m_cog.tif",
    "Mysuru_NDWI_10m_COG.tif": "mysuru_ndwi_10m_cog.tif",
    "Mysuru_V3_LandCover_10m_COG.tif": "mysuru_landcover_v3_10m_cog.tif",
    "Mysuru_V3_LandCover_30m_COG.tif": "mysuru_landcover_v3_30m_cog.tif",
    "Mysuru_LST_2024_30m_COG.tif": "mysuru_lst_2024_30m_cog.tif",
    "Mysuru_SUHI_Zones_Approx_DisplayOnly_30m_COG.tif": "mysuru_suhi_zones_approx_30m_cog.tif",
}

# Known file sizes for remote catalog items when local raster files aren't on ephemeral disk
REMOTE_DOWNLOAD_SIZES: dict[str, int] = {
    "Mysuru_Sentinel2_Optical_10m_COG.tif": 1235154526,
    "Mysuru_NDVI_10m_COG.tif": 293080500,
    "Mysuru_NDBI_10m_COG.tif": 301175276,
    "Mysuru_NDWI_10m_COG.tif": 290325463,
    "Mysuru_V3_LandCover_10m_COG.tif": 9563918,
    "Mysuru_V3_LandCover_30m_COG.tif": 1415864,
    "Mysuru_LST_2024_30m_COG.tif": 25164312,
    "Mysuru_SUHI_Zones_Approx_DisplayOnly_30m_COG.tif": 88388,
}

_DL_LOCKS: dict[str, threading.Lock] = {}
_LOCK_GUARD = threading.Lock()


def _lock_for(name: str) -> threading.Lock:
    with _LOCK_GUARD:
        if name not in _DL_LOCKS:
            _DL_LOCKS[name] = threading.Lock()
        return _DL_LOCKS[name]


def _ensure_cached(release_filename: str) -> str:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    target = CACHE_DIR / release_filename
    if target.exists() and target.stat().st_size > 1024:
        return str(target)

    url = f"{RASTER_RELEASE_BASE}/{release_filename}"
    with _lock_for(release_filename):
        if target.exists() and target.stat().st_size > 1024:
            return str(target)
        tmp = CACHE_DIR / f".{release_filename}.part"
        for attempt in range(3):
            try:
                if tmp.exists():
                    tmp.unlink()
                with httpx.Client(
                    follow_redirects=True,
                    headers={"Connection": "close"},
                    timeout=httpx.Timeout(120.0, connect=20.0),
                ) as client:
                    with client.stream("GET", url) as resp:
                        resp.raise_for_status()
                        with tmp.open("wb") as fh:
                            for chunk in resp.iter_bytes(chunk_size=1024 * 256):
                                fh.write(chunk)
                tmp.replace(target)
                return str(target)
            except Exception:
                tmp.unlink(missing_ok=True)
                if attempt < 2:
                    time.sleep(1.5 * (attempt + 1))
        # Fall back to direct /vsicurl/ HTTP Range streaming if ephemeral download failed transiently
        return url


def get_cog_uri(layer: str, prefer_web: bool = True) -> str:
    """Return a local path (disk or ephemeral cache) or remote /vsicurl/ HTTPS URL for layer."""
    spec = LAYER_SPEC.get(layer)
    if spec is None:
        raise FileNotFoundError(f"Unknown raster layer '{layer}'")
    web_name, orig_name, rel_name, cache_locally = spec

    if prefer_web and web_name:
        wp = WEB_COGS_DIR / web_name
        if wp.exists():
            return str(wp)
    op = COGS_DIR / orig_name
    if op.exists():
        return str(op)

    if cache_locally:
        return _ensure_cached(rel_name)
    return f"{RASTER_RELEASE_BASE}/{rel_name}"


def warm_core_cogs() -> None:
    """Download the ~72 MB compact core COGs into ephemeral cache when running without local COGs."""
    for layer in ("lst", "landcover", "landcover_30m", "zones", "elevation", "purity", "satellite"):
        try:
            get_cog_uri(layer, prefer_web=True)
        except Exception:
            # Startup warm-up is best-effort; on-demand requests retry cleanly
            pass


def get_remote_download_url(filename: str) -> str | None:
    rel_name = DOWNLOAD_RELEASE_ASSETS.get(filename)
    if not rel_name:
        return None
    return f"{RASTER_RELEASE_BASE}/{rel_name}"


def cog_availability() -> dict[str, bool]:
    """Report availability per layer without blocking on remote HTTP downloads."""
    out: dict[str, bool] = {}
    for layer, (web_name, orig_name, rel_name, _) in LAYER_SPEC.items():
        local_ok = (web_name and (WEB_COGS_DIR / web_name).exists()) or (COGS_DIR / orig_name).exists()
        cached_ok = (CACHE_DIR / rel_name).exists()
        remote_configured = bool(RASTER_RELEASE_BASE)
        out[layer] = bool(local_ok or cached_ok or remote_configured)
    return out
