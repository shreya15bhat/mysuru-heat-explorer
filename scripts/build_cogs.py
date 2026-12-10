"""Stage 4 reproducible COG & derived boundary builder for Mysuru Heat Explorer.

Converts approved V3 source rasters from data/raw/rasters/ into lossless
Cloud Optimized GeoTIFFs (COGs) in data/processed/cogs/ while strictly
preserving native CRS (EPSG:32643) and native resolution (10m or 30m).
Also splits Mysuru_V3_Predictors_Combined.tif into optical (6-band) and
single-band index COGs (NDVI, NDBI, NDWI) with explicit band names, and
derives mysuru_boundary_derived.geojson from the V3 valid-pixel footprint.
"""
from __future__ import annotations

import json
from pathlib import Path

import geopandas as gpd
import numpy as np
import rasterio
from rasterio.features import shapes
from rasterio.windows import Window
from rio_cogeo.cogeo import cog_translate, cog_validate
from rio_cogeo.profiles import cog_profiles
from shapely.geometry import shape
from shapely.ops import unary_union

ROOT = Path(__file__).resolve().parent.parent
RAW_RASTERS = ROOT / "data" / "raw" / "rasters"
PROC_DIR = ROOT / "data" / "processed"
COG_DIR = PROC_DIR / "cogs"
TMP_DIR = PROC_DIR / "_tmp"


def make_cog(src_path: Path, dst_path: Path, resampling: str, nodata=None, is_categorical: bool = False) -> dict:
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    profile = cog_profiles.get("deflate")
    if is_categorical:
        profile["predictor"] = 1
    config = {"GDAL_TIFF_OVR_BLOCKSIZE": "512", "BIGTIFF": "IF_SAFER"}
    cog_translate(
        str(src_path),
        str(dst_path),
        profile,
        overview_level=5,
        overview_resampling=resampling,
        nodata=nodata,
        config=config,
        quiet=True,
    )
    valid, errors, warnings = cog_validate(str(dst_path), quiet=True)
    with rasterio.open(src_path) as s_src, rasterio.open(dst_path) as s_dst:
        return {
            "source": str(src_path.relative_to(ROOT)).replace("\\", "/"),
            "cog": str(dst_path.relative_to(ROOT)).replace("\\", "/"),
            "cog_valid": bool(valid),
            "cog_errors": errors,
            "cog_warnings": warnings,
            "overview_resampling": resampling,
            "crs": str(s_dst.crs),
            "resolution": [float(s_dst.res[0]), float(s_dst.res[1])],
            "width": s_dst.width,
            "height": s_dst.height,
            "count": s_dst.count,
            "bounds_native": [float(x) for x in s_dst.bounds],
            "nodata": s_dst.nodata,
            "descriptions": list(s_dst.descriptions),
            "matches_source_grid": (
                str(s_src.crs) == str(s_dst.crs)
                and tuple(s_src.res) == tuple(s_dst.res)
                and s_src.width == s_dst.width
                and s_src.height == s_dst.height
                and tuple(s_src.bounds) == tuple(s_dst.bounds)
            ),
            "size_bytes": dst_path.stat().st_size,
        }


def split_predictors_to_cogs() -> list[dict]:
    """Extract optical (B2,B3,B4,B8,B11,B12) and indices (NDVI,NDBI,NDWI) from Combined TIF."""
    src_path = RAW_RASTERS / "Mysuru_V3_Predictors_Combined.tif"
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    opt_tmp = TMP_DIR / "optical_tmp.tif"
    idx_tmps = {
        "ndvi": (7, "NDVI", TMP_DIR / "ndvi_tmp.tif"),
        "ndbi": (8, "NDBI", TMP_DIR / "ndbi_tmp.tif"),
        "ndwi": (9, "NDWI", TMP_DIR / "ndwi_tmp.tif"),
    }

    with rasterio.open(src_path) as src:
        base_meta = src.meta.copy()
        opt_meta = base_meta.copy()
        opt_meta.update(count=6, compress="deflate", tiled=True, blockxsize=512, blockysize=512, bigtiff="YES")

        idx_meta = base_meta.copy()
        idx_meta.update(count=1, compress="deflate", tiled=True, blockxsize=512, blockysize=512, bigtiff="IF_SAFER")

        with rasterio.open(opt_tmp, "w", **opt_meta) as d_opt, \
             rasterio.open(idx_tmps["ndvi"][2], "w", **idx_meta) as d_ndvi, \
             rasterio.open(idx_tmps["ndbi"][2], "w", **idx_meta) as d_ndbi, \
             rasterio.open(idx_tmps["ndwi"][2], "w", **idx_meta) as d_ndwi:
            d_opt.descriptions = ("B2", "B3", "B4", "B8", "B11", "B12")
            d_ndvi.descriptions = ("NDVI",)
            d_ndbi.descriptions = ("NDBI",)
            d_ndwi.descriptions = ("NDWI",)

            strip = 1024
            for r in range(0, src.height, strip):
                nr = min(strip, src.height - r)
                win = Window(0, r, src.width, nr)
                cube = src.read(window=win)
                d_opt.write(cube[0:6], window=win)
                d_ndvi.write(cube[6], 1, window=win)
                d_ndbi.write(cube[7], 1, window=win)
                d_ndwi.write(cube[8], 1, window=win)

    results = []
    results.append(make_cog(opt_tmp, COG_DIR / "mysuru_s2_optical_10m_cog.tif", "bilinear"))
    for key, (_, _, tmp_p) in idx_tmps.items():
        results.append(make_cog(tmp_p, COG_DIR / f"mysuru_{key}_10m_cog.tif", "bilinear"))
        if tmp_p.exists():
            tmp_p.unlink()
    if opt_tmp.exists():
        opt_tmp.unlink()
    try:
        TMP_DIR.rmdir()
    except OSError:
        pass
    return results


def derive_boundary() -> dict:
    """Derive Mysuru study-area boundary from Mysuru_V3_LandCover_30m.tif valid footprint."""
    src_path = RAW_RASTERS / "Mysuru_V3_LandCover_30m.tif"
    with rasterio.open(src_path) as src:
        arr = src.read(1)
        mask = (arr != 255).astype(np.uint8)
        geoms = [shape(g) for g, v in shapes(mask, mask=mask, transform=src.transform) if v == 1]
        union_geom = unary_union(geoms)
        # Clean tiny topology slivers while preserving outer district footprint
        union_geom = union_geom.buffer(0)
        area_km2 = float(union_geom.area / 1e6)

    gdf_utm = gpd.GeoDataFrame(
        [
            {
                "name": "Mysuru District (Derived from V3 LandCover Footprint)",
                "source_raster": "data/raw/rasters/Mysuru_V3_LandCover_30m.tif",
                "status": "derived",
                "area_km2_utm43n": round(area_km2, 4),
            }
        ],
        geometry=[union_geom],
        crs="EPSG:32643",
    )
    gdf_wgs84 = gdf_utm.to_crs("EPSG:4326")
    out_wgs = PROC_DIR / "mysuru_boundary_derived.geojson"
    out_utm = PROC_DIR / "mysuru_boundary_derived_utm43n.geojson"
    gdf_wgs84.to_file(out_wgs, driver="GeoJSON")
    gdf_utm.to_file(out_utm, driver="GeoJSON")
    return {
        "geojson_wgs84": str(out_wgs.relative_to(ROOT)).replace("\\", "/"),
        "geojson_utm43n": str(out_utm.relative_to(ROOT)).replace("\\", "/"),
        "status": "derived",
        "polygon_parts_unioned": len(geoms),
        "area_km2_utm43n": area_km2,
        "bounds_wgs84": [float(x) for x in gdf_wgs84.total_bounds],
    }


def main() -> int:
    PROC_DIR.mkdir(parents=True, exist_ok=True)
    COG_DIR.mkdir(parents=True, exist_ok=True)

    cog_records = []
    # Single-band V3 rasters
    specs = [
        ("Mysuru_V3_LandCover_Prediction.tif", "mysuru_landcover_v3_10m_cog.tif", "nearest", 255, True),
        ("Mysuru_V3_LandCover_30m.tif", "mysuru_landcover_v3_30m_cog.tif", "nearest", 255, True),
        ("mysuru_lst_2024.tif", "mysuru_lst_2024_30m_cog.tif", "bilinear", -9999.0, False),
        ("Mysuru_V3_Purity_30m.tif", "mysuru_purity_v3_30m_cog.tif", "bilinear", None, False),
        ("Mysuru_Elevation_SRTM_30m.tif", "mysuru_elevation_srtm_30m_cog.tif", "bilinear", None, False),
    ]
    for src_name, dst_name, resamp, nd, is_cat in specs:
        print(f"Building COG: {dst_name} ({resamp})...", flush=True)
        cog_records.append(make_cog(RAW_RASTERS / src_name, COG_DIR / dst_name, resamp, nodata=nd, is_categorical=is_cat))

    print("Splitting Mysuru_V3_Predictors_Combined.tif into optical + index COGs...", flush=True)
    cog_records.extend(split_predictors_to_cogs())

    print("Deriving study-area boundary GeoJSON...", flush=True)
    boundary_info = derive_boundary()

    summary = {"cogs": cog_records, "boundary": boundary_info}
    (ROOT / "docs" / "stage4_cogs_summary.json").write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("Wrote docs/stage4_cogs_summary.json", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
