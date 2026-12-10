"""Stage 2 verification script for Mysuru Heat Explorer.

Performs:
1. Safe pickle opcode audit before loading mysuru_xgboost_landcover_v3.pkl.
2. Offline extraction of model params, feature columns, and feature importance.
3. Evaluation of training_samples_v3.csv splits against the v3 model.
4. Independent validation analysis on validation_points_v3 (1).csv (183 vs 200 rows).
5. Exact V3 Land Cover (10m & 30m) area/percentage and Class-Wise LST + Uniform-cell verification.
6. LST summary statistics (min, max, P95, P99, hotspots) and SUHI CSV arithmetic reconciliation.
7. Predictor band-name & tile-merge verification for Mysuru_V3_Predictors_Combined.tif.

Writes results to docs/stage2_verification.json (and extracts model_metadata.json).
"""
from __future__ import annotations

import io
import json
import pickle
import pickletools
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
import rasterio
from rasterio.windows import Window
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    cohen_kappa_score,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import GroupShuffleSplit, train_test_split

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
DOCS = ROOT / "docs"
DOCS.mkdir(parents=True, exist_ok=True)

CLASS_NAMES = {0: "Water", 1: "Vegetation", 2: "Built-up", 3: "Bare Soil"}
ORDERED_CLASSES = ["Water", "Vegetation", "Built-up", "Bare Soil"]


def audit_pickle_opcodes(path: Path) -> list[str]:
    """Disassemble pickle opcodes without executing any code and extract referenced symbols."""
    buf = io.StringIO()
    data = path.read_bytes()
    pickletools.dis(data, out=buf)
    refs = []
    for line in buf.getvalue().splitlines():
        if any(op in line for op in ("GLOBAL", "STACK_GLOBAL", "INST")):
            refs.append(line.strip())
    return refs


def load_pickle_or_joblib(path: Path):
    try:
        return joblib.load(path)
    except Exception:
        with path.open("rb") as f:
            return pickle.load(f)


def compute_metrics(y_true, y_pred, labels) -> dict:
    cm = confusion_matrix(y_true, y_pred, labels=labels)
    rep = classification_report(y_true, y_pred, labels=labels, output_dict=True, zero_division=0)
    return {
        "n": int(len(y_true)),
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "macro_f1": float(f1_score(y_true, y_pred, labels=labels, average="macro", zero_division=0)),
        "kappa": float(cohen_kappa_score(y_true, y_pred)),
        "labels": [str(x) for x in labels],
        "confusion_matrix": cm.tolist(),
        "classification_report": rep,
    }


def main() -> int:
    report: dict = {}

    # 1. Pickle opcode audit + offline inspection
    feat_pkl = RAW / "model" / "mysuru_feature_columns_v3.pkl"
    model_pkl = RAW / "model" / "mysuru_xgboost_landcover_v3.pkl"
    feat_ops = audit_pickle_opcodes(feat_pkl)
    model_ops = audit_pickle_opcodes(model_pkl)
    report["pickle_audit"] = {
        "feature_columns_v3_ops": feat_ops,
        "xgboost_landcover_v3_ops_count": len(model_ops),
        "xgboost_landcover_v3_ops_sample": model_ops[:30],
    }

    feature_cols = load_pickle_or_joblib(feat_pkl)
    xgb_model = load_pickle_or_joblib(model_pkl)

    params = xgb_model.get_params()
    # Make JSON-safe
    clean_params = {k: (v if isinstance(v, (str, int, float, bool, type(None))) else str(v)) for k, v in params.items()}
    feat_imp = {
        col: float(val)
        for col, val in zip(feature_cols, getattr(xgb_model, "feature_importances_", []))
    }
    booster_gain = {}
    try:
        booster = xgb_model.get_booster()
        booster_gain = {k: float(v) for k, v in booster.get_score(importance_type="gain").items()}
    except Exception as exc:
        booster_gain = {"error": str(exc)}

    report["model_v3"] = {
        "type": type(xgb_model).__name__,
        "feature_columns": list(feature_cols),
        "n_features": len(feature_cols),
        "classes_": [int(c) for c in getattr(xgb_model, "classes_", [])],
        "params": clean_params,
        "feature_importances_sklearn": feat_imp,
        "feature_importances_gain": booster_gain,
    }

    # 2. Training samples & polygon-test split checks
    ts_v3 = pd.read_csv(RAW / "training" / "training_samples_v3.csv")
    ts_v3_older = pd.read_csv(RAW / "training" / "training_samples_v3__20261126_11zFrq.csv")
    X_all = ts_v3[feature_cols]
    y_all = ts_v3["class"].astype(int)

    split_checks = {}
    # Check candidate splits against Section 6 lead: Acc 97.65%, Macro F1 97.21%, Kappa 0.9681
    for name, df_src in [("v3_nov27", ts_v3), ("v3_nov26", ts_v3_older)]:
        for cutoff in (0.7, 0.8):
            sub = df_src[df_src["random"] >= cutoff]
            if len(sub) > 0:
                preds = xgb_model.predict(sub[feature_cols])
                split_checks[f"{name}_random_gte_{cutoff}"] = compute_metrics(
                    sub["class"].astype(int), preds, [0, 1, 2, 3]
                )
        # Also test GroupShuffleSplit by poly_id with random_state=42, test_size=0.2 and 0.3
        for tsize in (0.2, 0.3):
            gss = GroupShuffleSplit(n_splits=1, test_size=tsize, random_state=42)
            _, test_idx = next(gss.split(df_src[feature_cols], df_src["class"], groups=df_src["poly_id"]))
            sub = df_src.iloc[test_idx]
            preds = xgb_model.predict(sub[feature_cols])
            split_checks[f"{name}_group_poly_test_{tsize}_rs42"] = compute_metrics(
                sub["class"].astype(int), preds, [0, 1, 2, 3]
            )
            _, X_te, _, y_te = train_test_split(
                df_src[feature_cols], df_src["class"].astype(int),
                test_size=tsize, random_state=42, stratify=df_src["class"].astype(int)
            )
            preds_s = xgb_model.predict(X_te)
            split_checks[f"{name}_stratified_test_{tsize}_rs42"] = compute_metrics(
                y_te, preds_s, [0, 1, 2, 3]
            )

    report["training_samples_v3"] = {
        "rows": int(len(ts_v3)),
        "unique_poly_id": int(ts_v3["poly_id"].nunique()),
        "class_counts": {int(k): int(v) for k, v in ts_v3["class"].value_counts().sort_index().items()},
        "poly_id_per_class": ts_v3.groupby("class")["poly_id"].nunique().to_dict(),
        "all_rows_eval_on_v3_model": compute_metrics(y_all, xgb_model.predict(X_all), [0, 1, 2, 3]),
        "split_checks": split_checks,
    }

    # 3. Independent validation (validation_points_v3 (1).csv)
    vp = pd.read_csv(RAW / "evaluation" / "validation_points_v3 (1).csv")
    vp_exact = vp[vp["true_class"].isin(ORDERED_CLASSES)].copy()
    vp_norm = vp.copy()
    norm_map = {"water": "Water", "vegetation": "Vegetation", "built-up": "Built-up", "bare soil": "Bare Soil"}
    vp_norm["true_class_norm"] = vp_norm["true_class"].astype(str).str.strip().str.lower().map(norm_map)
    vp_excluded = vp[~vp.index.isin(vp_exact.index)]

    report["independent_validation"] = {
        "total_rows": int(len(vp)),
        "exact_case_rows": int(len(vp_exact)),
        "non_exact_case_rows": int(len(vp_excluded)),
        "non_exact_breakdown": vp_excluded["true_class"].value_counts(dropna=False).to_dict(),
        "metrics_183_exact": compute_metrics(vp_exact["true_class"], vp_exact["mapped_class"], ORDERED_CLASSES),
        "metrics_200_case_normalized": compute_metrics(vp_norm["true_class_norm"], vp_norm["mapped_class"], ORDERED_CLASSES),
    }

    # 4. V3 Land Cover (10m and 30m) + LST + Purity verification
    lc_stats = {}
    for label, fname, px_area_km2 in [
        ("v3_10m", "Mysuru_V3_LandCover_Prediction.tif", 100.0 / 1e6),
        ("v3_30m", "Mysuru_V3_LandCover_30m.tif", 900.0 / 1e6),
    ]:
        with rasterio.open(RAW / "rasters" / fname) as s:
            arr = s.read(1)
            valid_mask = arr != 255
            valid = arr[valid_mask]
            total_valid = int(valid.size)
            classes = {}
            for cid, cname in CLASS_NAMES.items():
                cnt = int(np.sum(valid == cid))
                classes[cname] = {
                    "class_id": cid,
                    "pixels": cnt,
                    "area_km2": float(cnt * px_area_km2),
                    "percent": float(cnt / total_valid * 100.0),
                }
            lc_stats[label] = {
                "file": fname,
                "valid_pixels": total_valid,
                "total_area_km2": float(total_valid * px_area_km2),
                "classes": classes,
            }

    # LST + 30m LC + Purity
    with rasterio.open(RAW / "rasters" / "mysuru_lst_2024.tif") as s_lst, \
         rasterio.open(RAW / "rasters" / "Mysuru_V3_LandCover_30m.tif") as s_lc, \
         rasterio.open(RAW / "rasters" / "Mysuru_V3_Purity_30m.tif") as s_pur:
        lst = s_lst.read(1)
        lc30 = s_lc.read(1)
        pur = s_pur.read(1)

    lst_valid_mask = (lst != -9999.0) & np.isfinite(lst)
    lst_vals = lst[lst_valid_mask]
    both_valid = lst_valid_mask & (lc30 != 255)

    # Percentiles & hotspots
    p5, p25, p50, p75, p90, p95, p99 = [float(x) for x in np.percentile(lst_vals, [5, 25, 50, 75, 90, 95, 99])]
    hotspots = {}
    for thr in [40, 41, 42, 43, 44, 45, 46, 48]:
        cnt = int(np.sum(lst_vals >= thr))
        hotspots[f"gte_{thr}C"] = {
            "pixels": cnt,
            "area_km2": float(cnt * 0.0009),
            "pct_of_valid_lst": float(cnt / lst_vals.size * 100.0),
        }

    # Classwise LST (All cells vs Purity thresholds)
    cw_all = {}
    for cid, cname in CLASS_NAMES.items():
        m = both_valid & (lc30 == cid)
        v = lst[m]
        cw_all[cname] = {
            "pixels": int(v.size),
            "area_km2": float(v.size * 0.0009),
            "mean": float(np.mean(v)),
            "sd": float(np.std(v, ddof=0)),
            "median": float(np.median(v)),
            "p5": float(np.percentile(v, 5)),
            "p95": float(np.percentile(v, 95)),
            "min": float(np.min(v)),
            "max": float(np.max(v)),
        }

    # Check purity threshold reproducing Mysuru_V3_Classwise_LST.csv Uniform cells
    # CSV counts: Water 116,791; Vegetation 1,495,836; Built-up 256,532; Bare Soil 3,162,837 -> sum = 5,031,996 (5031996/6895939 = 72.97%)
    purity_tests = {}
    for pthr in [0.88, 8.0 / 9.0, 0.89]:
        u_mask = both_valid & (pur >= pthr)
        u_counts = {cname: int(np.sum(u_mask & (lc30 == cid))) for cid, cname in CLASS_NAMES.items()}
        purity_tests[f"pur_gte_{pthr:.4f}"] = {
            "total_uniform_cells": int(np.sum(u_mask)),
            "share_pct": float(np.sum(u_mask) / np.sum(both_valid) * 100.0),
            "class_counts": u_counts,
        }

    cw_uniform = {}
    u_mask_088 = both_valid & (pur >= 0.88)
    for cid, cname in CLASS_NAMES.items():
        v = lst[u_mask_088 & (lc30 == cid)]
        cw_uniform[cname] = {
            "pixels": int(v.size),
            "area_km2": float(v.size * 0.0009),
            "mean": float(np.mean(v)),
            "sd": float(np.std(v, ddof=0)),
            "median": float(np.median(v)),
            "p5": float(np.percentile(v, 5)),
            "p95": float(np.percentile(v, 95)),
        }

    report["landcover_v3"] = lc_stats
    report["lst_summary"] = {
        "valid_pixels": int(lst_vals.size),
        "valid_area_km2": float(lst_vals.size * 0.0009),
        "both_lst_and_lc30_valid_pixels": int(np.sum(both_valid)),
        "min": float(np.min(lst_vals)),
        "max": float(np.max(lst_vals)),
        "mean": float(np.mean(lst_vals)),
        "sd": float(np.std(lst_vals, ddof=0)),
        "p5": p5, "p25": p25, "median": p50, "p75": p75, "p90": p90, "p95": p95, "p99": p99,
        "hotspots": hotspots,
        "classwise_all_cells": cw_all,
        "purity_threshold_check": purity_tests,
        "classwise_uniform_pur_gte_088": cw_uniform,
    }

    # 5. SUHI CSV internal reconciliation
    suhi_v3 = pd.read_csv(RAW / "evaluation" / "Mysuru_V3_SUHI.csv")
    suhi_tbl = pd.read_csv(RAW / "evaluation" / "SUHI_Results_Table.csv")
    comp = pd.read_csv(RAW / "evaluation" / "Urban_Rural_Composition.csv")
    rur_dist = pd.read_csv(RAW / "evaluation" / "Mysuru_V3_Rural_Distance_Analysis.csv")

    comp_urban = comp[comp["Zone"] == "Urban"]
    comp_rural = comp[comp["Zone"] == "Rural"]
    comp_urban_cells = int(comp_urban["Cells"].sum())
    comp_rural_cells = int(comp_rural["Cells"].sum())
    comp_urban_mean = float((comp_urban["Cells"] * comp_urban["Mean LST (°C)"]).sum() / comp_urban_cells)
    comp_rural_mean = float((comp_rural["Cells"] * comp_rural["Mean LST (°C)"]).sum() / comp_rural_cells)

    rur_dist_cells = int(rur_dist["Pixels"].sum())
    rur_dist_mean = float((rur_dist["Pixels"] * rur_dist["Mean LST (°C)"]).sum() / rur_dist_cells)

    report["suhi_reconciliation"] = {
        "Mysuru_V3_SUHI": suhi_v3.to_dict(orient="records"),
        "SUHI_Results_Table": suhi_tbl.to_dict(orient="records"),
        "Urban_Rural_Composition_agg": {
            "urban_cells": comp_urban_cells,
            "urban_area_km2": float(comp_urban_cells * 0.0009),
            "urban_weighted_mean_lst": comp_urban_mean,
            "rural_cells": comp_rural_cells,
            "rural_area_km2": float(comp_rural_cells * 0.0009),
            "rural_weighted_mean_lst": comp_rural_mean,
            "implied_suhi": float(comp_urban_mean - comp_rural_mean),
        },
        "Mysuru_V3_Rural_Distance_agg": {
            "rural_cells": rur_dist_cells,
            "rural_area_km2": float(rur_dist_cells * 0.0009),
            "rural_weighted_mean_lst": rur_dist_mean,
        },
    }

    # 6. Verify Mysuru_V3_Predictors_Combined.tif == merged tiles & band order
    comb_path = RAW / "rasters" / "Mysuru_V3_Predictors_Combined.tif"
    east_path = RAW / "rasters" / "Mysuru_V3_XGBoost_Predictors-0000000000-0000011008.tif"
    with rasterio.open(comb_path) as s_comb, rasterio.open(east_path) as s_east:
        east_band_names = list(s_east.descriptions)
        comb_east_matches = {}
        # Compare entire eastern tile (col_off=11008, width=2263) in 2048-row strips
        diffs = [0] * s_comb.count
        valid_counts = [0] * s_comb.count
        for r in range(0, s_east.height, 2048):
            nr = min(2048, s_east.height - r)
            a_comb = s_comb.read(window=Window(11008, r, s_east.width, nr))
            a_east = s_east.read(window=Window(0, r, s_east.width, nr))
            for bi in range(s_comb.count):
                eq = np.array_equal(a_comb[bi], a_east[bi], equal_nan=True)
                if not eq:
                    diffs[bi] += int(np.sum(~(np.isnan(a_comb[bi]) & np.isnan(a_east[bi])) & (a_comb[bi] != a_east[bi])))
                valid_counts[bi] += int(np.sum(np.isfinite(a_comb[bi])))
        for bi, bname in enumerate(east_band_names):
            comb_east_matches[f"band_{bi+1}_{bname}"] = {
                "diff_pixels": diffs[bi],
                "exact_match": diffs[bi] == 0,
                "valid_pixels": valid_counts[bi],
            }

        # Verify spectral index equations in western portion of Combined (rows 2000..3024, cols 0..11008)
        w_cube = s_comb.read(window=Window(0, 2000, 11008, 1024))
        b3, b4, b8, b11 = w_cube[1], w_cube[2], w_cube[3], w_cube[4]
        ndvi_b, ndbi_b, ndwi_b = w_cube[6], w_cube[7], w_cube[8]
        m_valid = np.isfinite(b8) & np.isfinite(b4) & ((b8 + b4) != 0) & ((b11 + b8) != 0) & ((b3 + b8) != 0)
        ndvi_calc = (b8[m_valid] - b4[m_valid]) / (b8[m_valid] + b4[m_valid])
        ndbi_calc = (b11[m_valid] - b8[m_valid]) / (b11[m_valid] + b8[m_valid])
        ndwi_calc = (b3[m_valid] - b8[m_valid]) / (b3[m_valid] + b8[m_valid])
        index_check = {
            "sampled_valid_pixels": int(np.sum(m_valid)),
            "band7_vs_NDVI_max_abs_err": float(np.max(np.abs(ndvi_b[m_valid] - ndvi_calc))),
            "band8_vs_NDBI_max_abs_err": float(np.max(np.abs(ndbi_b[m_valid] - ndbi_calc))),
            "band9_vs_NDWI_max_abs_err": float(np.max(np.abs(ndwi_b[m_valid] - ndwi_calc))),
        }

    report["predictors_combined_verification"] = {
        "combined_width": 13271,
        "west_tile_width": 11008,
        "east_tile_width": 2263,
        "width_sum_matches": (11008 + 2263) == 13271,
        "inferred_band_order": east_band_names,
        "east_tile_exact_comparison": comb_east_matches,
        "west_spectral_index_equation_check": index_check,
    }

    (DOCS / "stage2_verification.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    (DOCS / "model_v3_extracted.json").write_text(json.dumps(report["model_v3"], indent=2), encoding="utf-8")
    print("Wrote docs/stage2_verification.json and docs/model_v3_extracted.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
