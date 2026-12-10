"""Generate verified static JSON data and data_sources.json for the web backend.

Reads ONLY from verified V3 raw/processed files (never loads .pkl at runtime,
never exposes Drive owner emails or INVENTORY.md). Computes LST histogram and
percentile thresholds from mysuru_lst_2024_30m_cog.tif, packages CSV tables,
and records complete provenance in data_sources.json.
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd
import rasterio

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
PROC = ROOT / "data" / "processed"
COGS = PROC / "cogs"
DOCS = ROOT / "docs"

CLASS_NAMES = {0: "Water", 1: "Vegetation", 2: "Built-up", 3: "Bare Soil"}
CLASS_COLORS = {
    "Water": "#2563EB",
    "Vegetation": "#16A34A",
    "Built-up": "#DC2626",
    "Bare Soil": "#EAB308",
}


def main() -> int:
    stage2 = json.loads((DOCS / "stage2_verification.json").read_text(encoding="utf-8"))
    model_meta = json.loads((DOCS / "model_v3_extracted.json").read_text(encoding="utf-8"))

    # Compute exact LST histogram (1 C bins) & quantiles from master LST COG
    with rasterio.open(COGS / "mysuru_lst_2024_30m_cog.tif") as s_lst, \
         rasterio.open(COGS / "mysuru_landcover_v3_30m_cog.tif") as s_lc:
        lst = s_lst.read(1)
        lc30 = s_lc.read(1)

    valid_mask = (lst != -9999.0) & np.isfinite(lst) & (lc30 != 255)
    vals = lst[valid_mask]

    bin_edges = np.arange(26, 58, 1, dtype=float)
    counts, edges = np.histogram(vals, bins=bin_edges)
    lst_histogram = [
        {
            "bin_start": float(edges[i]),
            "bin_end": float(edges[i + 1]),
            "label": f"{int(edges[i])}–{int(edges[i+1])} °C",
            "pixels": int(counts[i]),
            "area_km2": round(float(counts[i] * 0.0009), 4),
            "percent": round(float(counts[i] / vals.size * 100.0), 3),
        }
        for i in range(len(counts))
    ]

    # Boxplot / distribution stats per class from real 30m raster
    class_boxplots = []
    for cid, cname in CLASS_NAMES.items():
        v = lst[valid_mask & (lc30 == cid)]
        q5, q25, q50, q75, q95 = [float(x) for x in np.percentile(v, [5, 25, 50, 75, 95])]
        class_boxplots.append(
            {
                "class_id": cid,
                "class_name": cname,
                "color": CLASS_COLORS[cname],
                "pixels": int(v.size),
                "area_km2": round(float(v.size * 0.0009), 2),
                "min": round(float(np.min(v)), 2),
                "p5": round(q5, 2),
                "q25": round(q25, 2),
                "median": round(q50, 2),
                "mean": round(float(np.mean(v)), 2),
                "sd": round(float(np.std(v, ddof=0)), 2),
                "q75": round(q75, 2),
                "p95": round(q95, 2),
                "max": round(float(np.max(v)), 2),
            }
        )

    # Read official CSVs
    suhi_df = pd.read_csv(RAW / "evaluation" / "Mysuru_V3_SUHI.csv")
    cw_df = pd.read_csv(RAW / "evaluation" / "Mysuru_V3_Classwise_LST.csv")
    rur_dist_df = pd.read_csv(RAW / "evaluation" / "Mysuru_V3_Rural_Distance_Analysis.csv")
    ref_pts_df = pd.read_csv(RAW / "training" / "reference_points_v1.csv")

    # Parse reference points coordinates
    ref_points = []
    for _, row in ref_pts_df.iterrows():
        geo = json.loads(row[".geo"])
        lon, lat = geo["coordinates"]
        ref_points.append(
            {
                "name": str(row["name"]),
                "class": str(row["class"]),
                "lon": float(lon),
                "lat": float(lat),
                "lst_csv": round(float(row["LST_Celsius"]), 2),
            }
        )

    poly_test = stage2["training_samples_v3"]["split_checks"]["v3_nov27_random_gte_0.7"]
    indep_183 = stage2["independent_validation"]["metrics_183_exact"]
    indep_200 = stage2["independent_validation"]["metrics_200_case_normalized"]

    site_data = {
        "project": {
            "title": "Mysuru Heat Explorer",
            "full_title": "Thermal-Optical Remote Sensing for Urban Heat Island (UHI) Identification using XGBoost",
            "subtitle": "Urban Heat Island Analysis using Remote Sensing",
            "study_area": "Mysuru, Karnataka, India",
            "date_window": "2024-03-01 to 2024-06-01 (March–May 2024)",
            "team": ["Shreya Bhat", "Sneha G A", "Yukta Gowda"],
            "guide": "Janardhana Bhat K (Assistant Professor, Dept. of CSE)",
            "limitations": [
                "LST represents daytime Land Surface Temperature, not ambient air temperature.",
                "Landsat 8/9 TIRS thermal band ST_B10 has ~100 m native spatial resolution (delivered at 30 m via USGS resampling).",
                "Sentinel-2 optical bands and spectral indices are at 10 m resolution; Landsat LST is at 30 m.",
                "Google Earth Engine live queries are unavailable (authentication not provided); all maps and pixel queries use exported V3 COGs.",
                "Urban & Rural zones overlay is an approximate reconstruction (display only); all reported SUHI figures come directly from Mysuru_V3_SUHI.csv.",
            ],
            "pixel_sampling_convention": "Point-in-pixel containment (rasterio.sample at exact query coordinate transformed from EPSG:4326 to native EPSG:32643 without interpolation).",
        },
        "study_area_stats": {
            "derived_footprint_area_km2": 6307.30,
            "valid_lst_area_km2": round(stage2["lst_summary"]["valid_area_km2"], 2),
            "bounds_wgs84": [75.90669, 11.73029, 77.12587, 12.64979],
            "center_wgs84": [76.6394, 12.2958],
        },
        "landcover_v3_10m": {
            "status": "computed",
            "source_file": "data/processed/cogs/mysuru_landcover_v3_10m_cog.tif",
            "valid_pixels": stage2["landcover_v3"]["v3_10m"]["valid_pixels"],
            "total_area_km2": round(stage2["landcover_v3"]["v3_10m"]["total_area_km2"], 2),
            "classes": [
                {
                    "class_id": v["class_id"],
                    "name": k,
                    "color": CLASS_COLORS[k],
                    "pixels": v["pixels"],
                    "area_km2": round(v["area_km2"], 2),
                    "percent": round(v["percent"], 2),
                }
                for k, v in stage2["landcover_v3"]["v3_10m"]["classes"].items()
            ],
        },
        "landcover_v3_30m": {
            "status": "computed",
            "source_file": "data/processed/cogs/mysuru_landcover_v3_30m_cog.tif",
            "valid_pixels": stage2["landcover_v3"]["v3_30m"]["valid_pixels"],
            "total_area_km2": round(stage2["landcover_v3"]["v3_30m"]["total_area_km2"], 2),
            "classes": [
                {
                    "class_id": v["class_id"],
                    "name": k,
                    "color": CLASS_COLORS[k],
                    "pixels": v["pixels"],
                    "area_km2": round(v["area_km2"], 2),
                    "percent": round(v["percent"], 2),
                }
                for k, v in stage2["landcover_v3"]["v3_30m"]["classes"].items()
            ],
        },
        "lst_summary": {
            "status": "computed from mysuru_lst_2024_30m_cog.tif",
            "valid_pixels": int(vals.size),
            "valid_area_km2": round(float(vals.size * 0.0009), 2),
            "min_c": round(stage2["lst_summary"]["min"], 2),
            "max_c": round(stage2["lst_summary"]["max"], 2),
            "max_label": "single-pixel maximum (30 m)",
            "p99_c": round(stage2["lst_summary"]["p99"], 2),
            "p95_c": round(stage2["lst_summary"]["p95"], 2),
            "p90_c": round(stage2["lst_summary"]["p90"], 2),
            "mean_c": round(stage2["lst_summary"]["mean"], 2),
            "median_c": round(stage2["lst_summary"]["median"], 2),
            "sd_c": round(stage2["lst_summary"]["sd"], 2),
            "hotspots_precomputed": stage2["lst_summary"]["hotspots"],
            "histogram": lst_histogram,
            "class_boxplots_all_cells": class_boxplots,
        },
        "classwise_lst_csv": cw_df.to_dict(orient="records"),
        "uniform_cells_summary": {
            "csv_share_pct": 73.0,
            "csv_exact_pct": round(5031996 / 6895939 * 100, 2),
            "csv_uniform_pixels": 5031996,
            "recomputed_both_conditions_pct": 72.97,
            "recomputed_both_conditions_pixels": 5031984,
            "rule": "purity >= 0.88 AND sub-pixel valid share >= 0.99",
        },
        "suhi_final": {
            "source_file": "Mysuru_V3_SUHI.csv",
            "rows": suhi_df.to_dict(orient="records"),
            "rural_distance_analysis": rur_dist_df.to_dict(orient="records"),
            "zone_layer_label": "approximate reconstruction (display only)",
            "negative_suhi_explanation": (
                "In the selected analysis zones, the urban mean surface temperature is lower than the rural mean. "
                "This does not mean the whole city is cooler than all surrounding rural land. "
                "Supporting data from Mysuru_V3_Rural_Distance_Analysis.csv shows the 2–10 km rural reference ring "
                "during March–May 2024 (pre-monsoon dry season) is overwhelmingly dominated by Bare Soil "
                "(195,435 of 239,304 pixels = 81.67%, mean LST 46.03–46.53 °C), whereas the urban core includes "
                "shaded urban tree canopy, parks, lakes, and building shadows."
            ),
        },
        "model": {
            "status": "reproduced from model + training_samples_v3.csv",
            "algorithm": model_meta["type"],
            "feature_columns": model_meta["feature_columns"],
            "lst_is_predictor": False,
            "hyperparameters": {
                "n_estimators": model_meta["params"]["n_estimators"],
                "max_depth": model_meta["params"]["max_depth"],
                "learning_rate": model_meta["params"]["learning_rate"],
                "subsample": model_meta["params"]["subsample"],
                "colsample_bytree": model_meta["params"]["colsample_bytree"],
                "objective": model_meta["params"]["objective"],
                "num_class": model_meta["params"]["num_class"],
                "eval_metric": model_meta["params"]["eval_metric"],
                "random_state": model_meta["params"]["random_state"],
            },
            "feature_importances": [
                {"feature": k, "importance": round(v * 100, 2), "gain": round(model_meta["feature_importances_gain"][k], 2)}
                for k, v in sorted(model_meta["feature_importances_sklearn"].items(), key=lambda x: -x[1])
            ],
            "training_dataset": {
                "source_file": "training_samples_v3.csv",
                "total_samples": stage2["training_samples_v3"]["rows"],
                "total_polygons": stage2["training_samples_v3"]["unique_poly_id"],
                "train_samples": 6000,
                "test_samples": 2427,
                "split_rule": "random < 0.7 (train) / random >= 0.7 (test)",
                "class_distribution": [
                    {"class_id": 0, "name": "Water", "samples": 1843, "polygons": 149},
                    {"class_id": 1, "name": "Vegetation", "samples": 2472, "polygons": 200},
                    {"class_id": 2, "name": "Built-up", "samples": 1729, "polygons": 150},
                    {"class_id": 3, "name": "Bare Soil", "samples": 2383, "polygons": 190},
                ],
            },
            "polygon_test": poly_test,
            "independent_validation": {
                "source_file": "validation_points_v3 (1).csv",
                "total_rows": 200,
                "excluded_lowercase_rows": 17,
                "excluded_note": (
                    "17 of 200 rows contain lowercase/mixed-case true_class labels ('water' x 16, 'bare Soil' x 1) "
                    "and were excluded in the 183-point report metric. Case-normalizing all 200 rows gives 73.50% accuracy (Kappa 0.647)."
                ),
                "headline_183": indep_183,
                "case_normalized_200": indep_200,
                "difference_explanation": (
                    "Polygon-based test samples (97.65%) are drawn from homogeneous interior training polygons, "
                    "whereas independent validation points (71.58%, n=183) are stratified across the full 6,307 km² district "
                    "and encounter mixed 10 m boundary pixels, fallow agricultural fields, and built-up vs bare-soil spectral overlap "
                    "(24 true Bare Soil points classified as Built-up; Water has only 30 exact-case validation points)."
                ),
            },
        },
        "reference_landmarks": ref_points,
    }

    (PROC / "site_data.json").write_text(json.dumps(site_data, indent=2), encoding="utf-8")

    # Write data_sources.json mapping every website feature to exact source files & methods
    data_sources = {
        "project_metadata": {
            "version": "V3",
            "crs_native": "EPSG:32643",
            "display_tile_crs": "EPSG:3857",
            "gee_live_access": "inaccessible (authentication not provided)",
        },
        "features": {
            "home_stat_study_area": {
                "value": "6,307.30 km² (Mysuru, Karnataka)",
                "source_file": "data/processed/mysuru_boundary_derived.geojson",
                "derived_from": "data/raw/rasters/Mysuru_V3_LandCover_30m.tif",
                "status": "derived",
                "method": "Polygonized valid (!= 255) 30 m footprint via rasterio.features.shapes",
            },
            "home_stat_landcover_classes": {
                "value": "4 classes (Water, Vegetation, Built-up, Bare Soil)",
                "source_file": "data/processed/cogs/mysuru_landcover_v3_10m_cog.tif",
                "raw_source": "data/raw/rasters/Mysuru_V3_LandCover_Prediction.tif",
                "status": "original V3 prediction",
            },
            "home_stat_max_lst": {
                "value": "56.12 °C (single-pixel maximum, 30 m); P99 = 51.15 °C",
                "source_file": "data/processed/cogs/mysuru_lst_2024_30m_cog.tif",
                "raw_source": "data/raw/rasters/mysuru_lst_2024.tif",
                "band": "LST_Celsius",
                "status": "computed",
                "method": "np.max and np.percentile(99) over valid pixels (LST != -9999 and finite) in mysuru_lst_2024_30m_cog.tif",
            },
            "home_stat_suhi": {
                "value": "-3.26 °C (All cells); -3.68 °C (High-purity cells)",
                "source_file": "data/raw/evaluation/Mysuru_V3_SUHI.csv",
                "status": "reported original output (FINAL)",
            },
            "landcover_class_areas_and_percentages": {
                "source_file_10m": "data/processed/cogs/mysuru_landcover_v3_10m_cog.tif",
                "source_file_30m": "data/processed/cogs/mysuru_landcover_v3_30m_cog.tif",
                "status": "computed",
                "method": "Exact pixel counts per class (0..3) excluding nodata (255); area_km2 = pixels * pixel_area_m2 / 1e6; percent = pixels / valid_pixels * 100",
            },
            "map_layer_satellite_optical": {
                "source_file": "data/processed/cogs/mysuru_s2_optical_10m_cog.tif",
                "raw_source": "data/raw/rasters/Mysuru_V3_Predictors_Combined.tif",
                "bands": ["B2", "B3", "B4", "B8", "B11", "B12"],
                "date_range": "2024-03-01 to 2024-06-01",
                "resolution_m": 10,
                "native_crs": "EPSG:32643",
                "overview_resampling": "bilinear",
            },
            "map_layer_indices": {
                "source_files": {
                    "NDVI": "data/processed/cogs/mysuru_ndvi_10m_cog.tif",
                    "NDBI": "data/processed/cogs/mysuru_ndbi_10m_cog.tif",
                    "NDWI": "data/processed/cogs/mysuru_ndwi_10m_cog.tif",
                },
                "raw_source": "data/raw/rasters/Mysuru_V3_Predictors_Combined.tif",
                "resolution_m": 10,
                "native_crs": "EPSG:32643",
                "overview_resampling": "bilinear",
            },
            "map_layer_landcover": {
                "source_file": "data/processed/cogs/mysuru_landcover_v3_10m_cog.tif",
                "raw_source": "data/raw/rasters/Mysuru_V3_LandCover_Prediction.tif",
                "resolution_m": 10,
                "native_crs": "EPSG:32643",
                "overview_resampling": "nearest",
            },
            "map_layer_lst": {
                "source_file": "data/processed/cogs/mysuru_lst_2024_30m_cog.tif",
                "raw_source": "data/raw/rasters/mysuru_lst_2024.tif",
                "resolution_m": 30,
                "native_resolution_note": "Landsat 8/9 ST_B10 ~100 m native thermal band resampled to 30 m by USGS",
                "native_crs": "EPSG:32643",
                "overview_resampling": "bilinear",
            },
            "map_layer_urban_rural_zones": {
                "source_file": "data/processed/cogs/mysuru_suhi_zones_approx_30m_cog.tif",
                "vector_file": "data/processed/mysuru_suhi_zones_approx.geojson",
                "status": "approximate reconstruction (display only)",
                "method": "330 m circular focal built-up density >= 0.50 (largest 8-connected component + hole fill) + 2-10 km rural Veg/Bare ring within +/-50 m of urban mean SRTM elevation (755.95 m); SUHI numbers are NOT recomputed from this layer",
            },
            "pixel_query_tool": {
                "source_files": [
                    "mysuru_landcover_v3_10m_cog.tif",
                    "mysuru_lst_2024_30m_cog.tif",
                    "mysuru_ndvi_10m_cog.tif",
                    "mysuru_ndbi_10m_cog.tif",
                    "mysuru_ndwi_10m_cog.tif",
                    "mysuru_elevation_srtm_30m_cog.tif",
                ],
                "method": "Transform WGS84 (EPSG:4326) click coordinate to EPSG:32643 and sample containing pixel via rasterio.sample (no interpolation)",
            },
            "hotspot_analysis": {
                "source_file": "data/processed/cogs/mysuru_lst_2024_30m_cog.tif",
                "status": "computed",
                "method": "Threshold (>= °C) or percentile mask over valid LST pixels (LST != -9999 and finite); area_km2 = count * 0.0009",
            },
            "polygon_summary_tool": {
                "source_files": [
                    "data/processed/cogs/mysuru_lst_2024_30m_cog.tif",
                    "data/processed/cogs/mysuru_landcover_v3_10m_cog.tif",
                ],
                "status": "computed",
                "method": "Reproject GeoJSON polygon to EPSG:32643 (UTM 43N equal-area metric CRS), mask raster pixels inside polygon via rasterio.mask.mask, return geodesic/UTM area, mean LST, and dominant land-cover class",
            },
            "classwise_lst_table_and_uniform": {
                "source_file": "data/raw/evaluation/Mysuru_V3_Classwise_LST.csv",
                "cross_checked_rasters": [
                    "mysuru_lst_2024_30m_cog.tif",
                    "mysuru_landcover_v3_30m_cog.tif",
                    "mysuru_purity_v3_30m_cog.tif",
                ],
                "status": "reported original output (verified)",
            },
            "lst_histogram_and_boxplots": {
                "source_file": "data/processed/cogs/mysuru_lst_2024_30m_cog.tif",
                "status": "computed",
                "method": "1 °C histogram bins and per-class percentiles over valid intersection of mysuru_lst_2024_30m_cog.tif and mysuru_landcover_v3_30m_cog.tif",
            },
            "suhi_analysis_metrics": {
                "source_file": "data/raw/evaluation/Mysuru_V3_SUHI.csv",
                "supporting_file": "data/raw/evaluation/Mysuru_V3_Rural_Distance_Analysis.csv",
                "status": "reported original output (FINAL)",
            },
            "model_overview_and_polygon_test": {
                "source_files": [
                    "docs/model_v3_extracted.json",
                    "data/raw/training/training_samples_v3.csv",
                ],
                "offline_model_sha256": "f7fca663b34763a23b5f1e038855a864321c316f525b4de483c38370f51ef064",
                "status": "reproduced from model + training_samples_v3.csv (static JSON only; no .pkl loaded by server)",
            },
            "model_independent_validation": {
                "source_file": "data/raw/evaluation/validation_points_v3 (1).csv",
                "status": "computed from validation_points_v3 (1).csv",
                "method": "183 exact-case rows headline (71.58%, Kappa 0.617) plus 17 excluded lowercase-label rows documented (200-row case-normalized = 73.50%, Kappa 0.647)",
            },
        },
    }
    (ROOT / "data_sources.json").write_text(json.dumps(data_sources, indent=2), encoding="utf-8")
    print("Wrote data/processed/site_data.json and data_sources.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
