"""Stage 4 reproducible Urban/Rural SUHI zone reconstruction (approximate).

Reconstructs the Mysuru Urban Core and 2-10 km Rural Reference Ring on the
30 m V3 grid (EPSG:32643) using a documented, transparent rule, validates pixel
counts and mean LSTs against Mysuru_V3_SUHI.csv, labels the outputs
"approximate reconstruction", and exports both a native-CRS COG and WGS84 GeoJSON.
"""
from __future__ import annotations

import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from rasterio.features import shapes
from rio_cogeo.cogeo import cog_translate, cog_validate
from rio_cogeo.profiles import cog_profiles
from scipy import ndimage
from shapely.geometry import shape
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
RAW_RASTERS = ROOT / "data" / "raw" / "rasters"
PROC_DIR = ROOT / "data" / "processed"
COG_DIR = PROC_DIR / "cogs"


def main() -> int:
    lc30_path = RAW_RASTERS / "Mysuru_V3_LandCover_30m.tif"
    lc10_path = RAW_RASTERS / "Mysuru_V3_LandCover_Prediction.tif"
    pur_path = RAW_RASTERS / "Mysuru_V3_Purity_30m.tif"
    lst_path = RAW_RASTERS / "mysuru_lst_2024.tif"
    elev_path = RAW_RASTERS / "Mysuru_Elevation_SRTM_30m.tif"

    with rasterio.open(lc30_path) as s30, \
         rasterio.open(pur_path) as spur, \
         rasterio.open(lst_path) as slst, \
         rasterio.open(elev_path) as selv, \
         rasterio.open(lc10_path) as s10:
        lc30 = s30.read(1)
        pur = spur.read(1)
        lst = slst.read(1)
        elev = selv.read(1)
        lc10 = s10.read(1)
        meta30 = s30.meta.copy()
        transform30 = s30.transform

    # Sub-pixel valid share from 10m footprint
    pad10 = np.full((3390 * 3, 4424 * 3), 255, dtype=np.uint8)
    pad10[1:1 + lc10.shape[0], 1:1 + lc10.shape[1]] = lc10
    valid_share = (
        np.sum(
            pad10.reshape(3390, 3, 4424, 3).transpose(0, 2, 1, 3).reshape(3390, 4424, 9) != 255,
            axis=2,
        )
        / 9.0
    )

    valid_lst = (lst != -9999.0) & np.isfinite(lst) & (lc30 != 255)
    hp_mask = valid_lst & (pur >= 0.88) & (valid_share >= 0.99)
    built = (lc30 == 2).astype(np.float32)

    # Rule: circular focal built-up density r=11 px (330 m) >= 0.50 -> largest component + hole fill
    r_px = 11
    yy, xx = np.ogrid[-r_px:r_px + 1, -r_px:r_px + 1]
    kern = ((xx * xx + yy * yy) <= r_px * r_px).astype(np.float32)
    kern /= kern.sum()
    dens = ndimage.convolve(built, kern, mode="constant")
    lbl, _ = ndimage.label(dens >= 0.50, structure=np.ones((3, 3)))
    sizes = np.bincount(lbl.ravel())
    sizes[0] = 0
    urban_core = ndimage.binary_fill_holes(lbl == np.argmax(sizes)) & (lc30 != 255)

    u_all = urban_core & valid_lst
    u_hp = urban_core & hp_mask
    u_elev_mean = float(elev[u_all].mean())

    dist_m = ndimage.distance_transform_edt(~urban_core) * 30.0
    rural_ring = (
        (dist_m >= 2000.0)
        & (dist_m <= 10000.0)
        & (lc30 != 255)
        & np.isin(lc30, [1, 3])
        & (np.abs(elev - u_elev_mean) <= 50.0)
    )
    r_all = rural_ring & valid_lst
    r_hp = rural_ring & hp_mask

    zone_arr = np.zeros_like(lc30, dtype=np.uint8)
    zone_arr[urban_core] = 1
    zone_arr[rural_ring] = 2

    tmp_tif = PROC_DIR / "_tmp_zones.tif"
    out_meta = meta30.copy()
    out_meta.update(dtype="uint8", count=1, nodata=0, compress="deflate")
    with rasterio.open(tmp_tif, "w", **out_meta) as dst:
        dst.write(zone_arr, 1)
        dst.descriptions = ("SUHI_Zone_Approx",)

    cog_path = COG_DIR / "mysuru_suhi_zones_approx_30m_cog.tif"
    profile = cog_profiles.get("deflate")
    profile["predictor"] = 1
    cog_translate(
        str(tmp_tif),
        str(cog_path),
        profile,
        overview_level=5,
        overview_resampling="nearest",
        nodata=0,
        quiet=True,
    )
    if tmp_tif.exists():
        tmp_tif.unlink()
    cog_ok, cog_errs, _ = cog_validate(str(cog_path), quiet=True)

    # Polygonize into WGS84 GeoJSON
    records = []
    for zval, zlabel in [
        (1, "Urban Core (approximate reconstruction)"),
        (2, "Rural Reference Ring 2-10 km (approximate reconstruction)"),
    ]:
        zmask = (zone_arr == zval).astype(np.uint8)
        geoms = [shape(g) for g, v in shapes(zmask, mask=zmask, transform=transform30) if v == 1]
        u_geom = unary_union(geoms).buffer(0)
        records.append({"zone_id": zval, "zone": zlabel, "status": "approximate reconstruction", "geometry": u_geom})

    gdf_utm = gpd.GeoDataFrame(records, crs="EPSG:32643")
    gdf_wgs = gdf_utm.to_crs("EPSG:4326")
    geojson_path = PROC_DIR / "mysuru_suhi_zones_approx.geojson"
    gdf_wgs.to_file(geojson_path, driver="GeoJSON")

    summary = {
        "status": "approximate reconstruction",
        "rule": {
            "urban_core": "330 m radius (11 px) circular focal built-up density >= 0.50 on Mysuru_V3_LandCover_30m, largest 8-connected component + hole fill",
            "rural_ring": f"2000-10000 m Euclidean buffer outside urban_core, Vegetation (1) + Bare Soil (3) only, SRTM elevation within +/-50 m of urban mean ({u_elev_mean:.2f} m)",
            "high_purity_filter": "purity >= 0.88 AND valid_10m_share >= 0.99",
        },
        "reconstructed_counts": {
            "all_valid_lst": {
                "urban_cells": int(u_all.sum()),
                "urban_area_km2": float(u_all.sum() * 0.0009),
                "urban_mean_lst": float(lst[u_all].mean()),
                "rural_cells": int(r_all.sum()),
                "rural_area_km2": float(r_all.sum() * 0.0009),
                "rural_mean_lst": float(lst[r_all].mean()),
                "suhi_c": float(lst[u_all].mean() - lst[r_all].mean()),
            },
            "high_purity": {
                "urban_cells": int(u_hp.sum()),
                "urban_area_km2": float(u_hp.sum() * 0.0009),
                "urban_mean_lst": float(lst[u_hp].mean()),
                "rural_cells": int(r_hp.sum()),
                "rural_area_km2": float(r_hp.sum() * 0.0009),
                "rural_mean_lst": float(lst[r_hp].mean()),
                "suhi_c": float(lst[u_hp].mean() - lst[r_hp].mean()),
            },
        },
        "published_Mysuru_V3_SUHI_csv": {
            "all_cells": {"urban_cells": 128162, "rural_cells": 239304, "urban_mean_lst": 42.20, "rural_mean_lst": 45.47, "suhi_c": -3.26},
            "high_purity": {"urban_cells": 87142, "rural_cells": 181811, "urban_mean_lst": 42.15, "rural_mean_lst": 45.83, "suhi_c": -3.68},
        },
        "cog_path": str(cog_path.relative_to(ROOT)).replace("\\", "/"),
        "cog_valid": bool(cog_ok),
        "cog_errors": cog_errs,
        "geojson_path": str(geojson_path.relative_to(ROOT)).replace("\\", "/"),
    }
    (ROOT / "docs" / "stage4_zones_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Wrote docs/stage4_zones_summary.json", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
