"""Rebuild mysuru_s2_optical_10m_cog.tif with explicit nodata=-9999.0 so multi-band overviews render crisp RGB."""
from __future__ import annotations

from pathlib import Path
import numpy as np
import rasterio
from rasterio.windows import Window
from rio_cogeo.cogeo import cog_translate, cog_validate
from rio_cogeo.profiles import cog_profiles

ROOT = Path(__file__).resolve().parent.parent
RAW_SRC = ROOT / "data" / "raw" / "rasters" / "Mysuru_V3_Predictors_Combined.tif"
TMP_DIR = ROOT / "data" / "processed" / "_tmp"
OUT_COG = ROOT / "data" / "processed" / "cogs" / "mysuru_s2_optical_10m_cog.tif"


def main() -> None:
    TMP_DIR.mkdir(parents=True, exist_ok=True)
    tmp_tif = TMP_DIR / "s2_opt_nodata_tmp.tif"

    with rasterio.open(RAW_SRC) as src:
        meta = src.meta.copy()
        meta.update(
            count=6,
            nodata=-9999.0,
            compress="deflate",
            tiled=True,
            blockxsize=512,
            blockysize=512,
            bigtiff="YES",
        )
        with rasterio.open(tmp_tif, "w", **meta) as dst:
            dst.descriptions = ("B2", "B3", "B4", "B8", "B11", "B12")
            strip = 1024
            for r in range(0, src.height, strip):
                nr = min(strip, src.height - r)
                win = Window(0, r, src.width, nr)
                cube = src.read((1, 2, 3, 4, 5, 6), window=win)
                cube = np.where(np.isfinite(cube), cube, np.float32(-9999.0))
                dst.write(cube, window=win)

    profile = cog_profiles.get("deflate")
    cog_translate(
        str(tmp_tif),
        str(OUT_COG),
        profile,
        overview_level=5,
        overview_resampling="bilinear",
        nodata=-9999.0,
        config={"GDAL_TIFF_OVR_BLOCKSIZE": "512", "BIGTIFF": "YES"},
        quiet=False,
    )
    if tmp_tif.exists():
        tmp_tif.unlink()

    valid, errs, warns = cog_validate(str(OUT_COG), quiet=True)
    with rasterio.open(OUT_COG) as check:
        arr = check.read((3, 2, 1), out_shape=(3, 400, 500))
        fin = arr[arr != -9999.0]
        print("COG valid:", valid, "errs:", errs, "nodata:", check.nodata)
        print("Overview valid px:", int(fin.size), "min/p50/p98/max:", float(fin.min()), float(np.median(fin)), float(np.percentile(fin, 98)), float(fin.max()))


if __name__ == "__main__":
    main()
