"""Upload web-optimized COGs and core COGs to GitHub Release v1.0-rasters,
then verify HTTP Range requests and GDAL/rasterio/rio-tiler /vsicurl/ reads.
"""
from __future__ import annotations

import json
import subprocess
import sys
import time
from pathlib import Path
import httpx
import rasterio
from pyproj import Transformer
from rio_tiler.io import Reader

ROOT = Path(__file__).resolve().parent.parent
COGS = ROOT / "data" / "processed" / "cogs"
WEB_COGS = ROOT / "data" / "processed" / "cogs_web"
REPO = "shreya15bhat/mysuru-heat-explorer"
TAG = "v1.0-rasters"


def get_github_token() -> str:
    proc = subprocess.run(
        ["git", "credential", "fill"],
        input="protocol=https\nhost=github.com\n\n",
        text=True,
        capture_output=True,
        check=True,
    )
    for line in proc.stdout.splitlines():
        if line.startswith("password="):
            return line.split("=", 1)[1].strip()
    raise RuntimeError("No GitHub credential found in git credential manager")


def ensure_release(client: httpx.Client) -> dict:
    r = client.get(f"https://api.github.com/repos/{REPO}/releases/tags/{TAG}")
    if r.status_code == 200:
        return r.json()
    cr = client.post(
        f"https://api.github.com/repos/{REPO}/releases",
        json={
            "tag_name": TAG,
            "name": "Mysuru Heat Explorer Raster Assets (COG)",
            "body": "Native EPSG:32643 Cloud Optimized GeoTIFFs (both web-optimized COGs and untouched originals for academic download).",
            "draft": False,
            "prerelease": False,
        },
    )
    cr.raise_for_status()
    return cr.json()


def upload_assets(paths: list[Path]) -> dict[str, str]:
    token = get_github_token()
    headers = {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "User-Agent": "MysuruHeatExplorer",
    }
    with httpx.Client(headers=headers, timeout=httpx.Timeout(900.0, connect=30.0)) as client:
        rel = ensure_release(client)
        upload_base = rel["upload_url"].split("{")[0]
        existing = {a["name"]: a for a in rel.get("assets", [])}
        urls: dict[str, str] = {}

        for p in paths:
            if p.name in existing and existing[p.name]["size"] == p.stat().st_size and existing[p.name].get("state") == "uploaded":
                print(f"Already uploaded: {p.name} ({p.stat().st_size / 1048576:.2f} MB)", flush=True)
                urls[p.name] = existing[p.name]["browser_download_url"]
                continue

            size_mb = p.stat().st_size / 1048576
            last_err = None
            for attempt in range(1, 4):
                rel = ensure_release(client)
                existing = {a["name"]: a for a in rel.get("assets", [])}
                if p.name in existing:
                    if existing[p.name]["size"] == p.stat().st_size and existing[p.name].get("state") == "uploaded":
                        urls[p.name] = existing[p.name]["browser_download_url"]
                        last_err = None
                        break
                    client.delete(existing[p.name]["url"]).raise_for_status()

                print(f"Uploading {p.name} ({size_mb:.2f} MB, attempt {attempt}/3)...", flush=True)
                try:
                    file_size = p.stat().st_size

                    def _iter_file(path_obj: Path):
                        with path_obj.open("rb") as fh:
                            while True:
                                chunk = fh.read(256 * 1024)
                                if not chunk:
                                    break
                                yield chunk

                    with httpx.Client(
                        headers={
                            "Authorization": f"Bearer {token}",
                            "Accept": "application/vnd.github+json",
                            "User-Agent": "MysuruHeatExplorer",
                            "Content-Type": "application/octet-stream",
                            "Content-Length": str(file_size),
                            "Connection": "close",
                        },
                        timeout=httpx.Timeout(1800.0, connect=30.0),
                    ) as up_client:
                        up_resp = up_client.post(
                            f"{upload_base}?name={p.name}",
                            content=_iter_file(p),
                        )
                    up_resp.raise_for_status()
                    asset = up_resp.json()
                    urls[p.name] = asset["browser_download_url"]
                    print(f"  -> Uploaded OK: {urls[p.name]}", flush=True)
                    last_err = None
                    break
                except Exception as exc:
                    last_err = exc
                    print(f"  -> Attempt {attempt} failed: {exc}", flush=True)
                    time.sleep(5)
            if last_err is not None:
                raise last_err
        return urls


def verify_remote_range_and_vsicurl(urls: dict[str, str]) -> None:
    print("\n=== VERIFYING GITHUB RELEASE HTTP RANGE & GDAL /vsicurl/ + RIO-TILER ===")
    test_names = [
        "mysuru_s2_optical_10m_web_cog.tif",
        "mysuru_ndvi_10m_web_cog.tif",
        "mysuru_lst_2024_30m_cog.tif",
    ]
    tr = Transformer.from_crs("EPSG:4326", "EPSG:32643", always_xy=True)
    x_utm, y_utm = tr.transform(76.6552, 12.3052)

    with httpx.Client(follow_redirects=True, timeout=20.0) as hc:
        for name in test_names:
            u = urls[name]
            rr = hc.get(u, headers={"Range": "bytes=0-16383"})
            print(f"HTTP Range {name}: status={rr.status_code}, accept-ranges={rr.headers.get('accept-ranges')}, len={len(rr.content)}")
            assert rr.status_code == 206, f"Expected 206 Partial Content, got {rr.status_code}"

    env_opts = {
        "GDAL_HTTP_MERGE_CONSECUTIVE_RANGES": "YES",
        "GDAL_DISABLE_READDIR_ON_OPEN": "EMPTY_DIR",
        "CPL_VSIL_CURL_ALLOWED_EXTENSIONS": ".tif",
        "VSI_CACHE": "TRUE",
        "VSI_CACHE_SIZE": "25000000",
    }
    with rasterio.Env(**env_opts):
        for name in test_names:
            u = urls[name]
            with rasterio.open(u) as src:
                val = list(src.sample([(x_utm, y_utm)]))[0]
                if src.scales and src.scales[0] != 1.0:
                    val_out = float(val[0]) * src.scales[0] + src.offsets[0]
                else:
                    val_out = [float(v) for v in val]
                print(f"rasterio /vsicurl/ sample {name}: crs={src.crs}, val={val_out}")

            with Reader(u) as rdr:
                tile = rdr.tile(730, 476, 10, resampling_method="bilinear")
                print(f"rio-tiler remote tile z=10/730/476 {name}: shape={tile.data.shape}, valid_px={int((tile.mask > 0).sum())}")
                assert tile.data.shape[1:] == (256, 256) and int((tile.mask > 0).sum()) > 0


if __name__ == "__main__":
    mode = sys.argv[1] if len(sys.argv) > 1 else "runtime"
    runtime_files = [
        COGS / "mysuru_lst_2024_30m_cog.tif",
        COGS / "mysuru_landcover_v3_10m_cog.tif",
        COGS / "mysuru_landcover_v3_30m_cog.tif",
        COGS / "mysuru_purity_v3_30m_cog.tif",
        COGS / "mysuru_elevation_srtm_30m_cog.tif",
        COGS / "mysuru_suhi_zones_approx_30m_cog.tif",
        WEB_COGS / "mysuru_s2_optical_10m_web_cog.tif",
        WEB_COGS / "mysuru_ndvi_10m_web_cog.tif",
        WEB_COGS / "mysuru_ndbi_10m_web_cog.tif",
        WEB_COGS / "mysuru_ndwi_10m_web_cog.tif",
    ]
    orig_large = [
        COGS / "mysuru_s2_optical_10m_cog.tif",
        COGS / "mysuru_ndvi_10m_cog.tif",
        COGS / "mysuru_ndbi_10m_cog.tif",
        COGS / "mysuru_ndwi_10m_cog.tif",
    ]
    selected = runtime_files if mode == "runtime" else (runtime_files + orig_large)
    urls = upload_assets(selected)
    verify_remote_range_and_vsicurl(urls)
