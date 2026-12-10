"""FastAPI backend for Mysuru Heat Explorer."""
from __future__ import annotations

import asyncio
import csv
import json
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, RedirectResponse
from pydantic import BaseModel

from backend.analysis import (
    compute_hotspots,
    compute_polygon_stats,
    geocode_query,
    load_osm_context,
    query_pixel,
    resolve_magic_key,
    reverse_geocode_location_details,
    warm_geocoder,
)
from backend.cog_store import LAYER_SPEC, cog_availability, get_remote_download_url, warm_core_cogs
from backend.reports import (
    DIRECT_COG_DOWNLOADS,
    DOWNLOADS,
    build_area_pdf,
    build_hotspot_geotiff,
    build_project_pdf,
    prepare_downloads_catalog,
    render_chart_png,
    render_map_export_png,
)
from backend.tiles import render_tile_png

ROOT = Path(__file__).resolve().parent.parent
PROC = ROOT / "data" / "processed"

app = FastAPI(
    title="Mysuru Heat Explorer API",
    description="Thermal-Optical Remote Sensing & XGBoost UHI API (V3 verified data, no runtime pickle loading)",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _load_site_data() -> dict[str, Any]:
    return json.loads((PROC / "site_data.json").read_text(encoding="utf-8"))


def _load_data_sources() -> dict[str, Any]:
    return json.loads((ROOT / "data_sources.json").read_text(encoding="utf-8"))


@app.on_event("startup")
async def _startup() -> None:
    prepare_downloads_catalog()
    landmarks = _load_site_data().get("reference_landmarks", [])
    asyncio.create_task(warm_geocoder(landmarks))
    asyncio.create_task(asyncio.to_thread(warm_core_cogs))


@app.get("/api/health")
def health() -> dict[str, Any]:
    return {"status": "ok", "cogs": cog_availability(), "pkl_loaded_on_server": False}


@app.get("/api/summary")
def get_summary() -> dict[str, Any]:
    return {"data": _load_site_data(), "data_sources": _load_data_sources()}


@app.get("/api/boundary")
def get_boundary() -> JSONResponse:
    path = PROC / "mysuru_boundary_derived.geojson"
    if not path.exists():
        raise HTTPException(404, "Derived boundary GeoJSON not found")
    return JSONResponse(json.loads(path.read_text(encoding="utf-8")))


@app.get("/api/zones")
def get_zones() -> JSONResponse:
    path = PROC / "mysuru_suhi_zones_approx.geojson"
    if not path.exists():
        raise HTTPException(404, "Approximate reconstruction zones GeoJSON not found")
    return JSONResponse(json.loads(path.read_text(encoding="utf-8")))


@app.get("/api/validation-points")
def get_validation_points() -> dict[str, Any]:
    """Return the 200 stratified independent validation points from validation_points_v3 (1).csv."""
    csv_path = ROOT / "data" / "raw" / "evaluation" / "validation_points_v3 (1).csv"
    if not csv_path.exists():
        raise HTTPException(404, "Validation points CSV not found")
    exact_labels = {"Water", "Vegetation", "Built-up", "Bare Soil"}
    points = []
    with csv_path.open("r", encoding="utf-8") as fh:
        for row in csv.DictReader(fh):
            mapped = row["mapped_class"].strip()
            true_raw = row["true_class"].strip()
            exact_valid = mapped in exact_labels and true_raw in exact_labels
            true_norm = "Bare Soil" if true_raw.lower() == "bare soil" else true_raw.title() if true_raw.lower() == "water" else true_raw
            points.append(
                {
                    "point_id": int(row["point_id"]),
                    "lon": float(row["longitude"]),
                    "lat": float(row["latitude"]),
                    "mapped_class": mapped,
                    "true_class": true_raw,
                    "true_class_normalized": true_norm,
                    "exact_valid": exact_valid,
                    "exact_match": exact_valid and (mapped == true_raw),
                    "case_normalized_match": mapped == true_norm,
                    "excluded_reason": None if exact_valid else f"Non-title-case label ('{true_raw}') excluded from 183-point report metric",
                }
            )
    return {
        "source_file": "data/raw/evaluation/validation_points_v3 (1).csv",
        "total_points": len(points),
        "exact_valid_points": sum(1 for p in points if p["exact_valid"]),
        "excluded_points": sum(1 for p in points if not p["exact_valid"]),
        "points": points,
    }


@app.get("/api/tiles/{layer}/{z}/{x}/{y}.png")
def get_tile(
    layer: str,
    z: int,
    x: int,
    y: int,
    threshold: float | None = Query(default=None),
) -> Response:
    if layer not in LAYER_SPEC:
        raise HTTPException(404, f"Unknown layer '{layer}'")
    try:
        png = render_tile_png(layer, z, x, y, threshold=threshold)
    except FileNotFoundError as exc:
        raise HTTPException(404, str(exc))
    return Response(
        content=png,
        media_type="image/png",
        headers={"Cache-Control": "public, max-age=3600"},
    )


@app.get("/api/hotspot-context")
def get_hotspot_context() -> dict[str, Any]:
    """Return cached OpenStreetMap administrative boundaries and verified places for Hotspot Analysis."""
    ctx = load_osm_context()
    return {
        "admin_boundaries": ctx["admin_boundaries"],
        "places": ctx["places"],
    }


@app.get("/api/pixel")
async def get_pixel(lat: float = Query(...), lon: float = Query(...)) -> dict[str, Any]:
    res = query_pixel(lat, lon)
    landmarks = _load_site_data().get("reference_landmarks", [])
    loc_details = await reverse_geocode_location_details(lat, lon, landmarks)
    res["area_name"] = loc_details.get("area_name")
    res["location_details"] = loc_details
    return res


@app.get("/api/hotspots")
def get_hotspots(
    mode: str = Query(default="threshold", pattern="^(threshold|percentile)$"),
    value: float = Query(default=43.0),
) -> dict[str, Any]:
    return compute_hotspots(mode=mode, value=value)


class PolygonRequest(BaseModel):
    geometry: dict[str, Any]


@app.post("/api/polygon-stats")
def post_polygon_stats(req: PolygonRequest) -> dict[str, Any]:
    try:
        return compute_polygon_stats(req.geometry)
    except Exception as exc:
        raise HTTPException(400, f"Invalid polygon geometry: {exc}")


@app.get("/api/geocode")
async def get_geocode(q: str = Query(..., min_length=1), fast: bool = False) -> dict[str, Any]:
    site_data = _load_site_data()
    results = await geocode_query(q, site_data.get("reference_landmarks", []), fast=fast)
    return {"query": q, "results": results}


@app.get("/api/geocode/resolve")
async def get_geocode_resolve(
    magic_key: str = Query(..., min_length=1),
    text: str = Query(..., min_length=1),
) -> dict[str, Any]:
    item = await resolve_magic_key(magic_key, text)
    if not item:
        raise HTTPException(404, "Could not resolve selected place coordinates")
    return {"result": item}


@app.get("/api/downloads/list")
def list_downloads() -> dict[str, Any]:
    return {"items": prepare_downloads_catalog()}


@app.get("/api/downloads/file/{filename}")
def download_file(filename: str) -> Response:
    # Block path traversal and disallowed files
    if "/" in filename or "\\" in filename or filename == "INVENTORY.md":
        raise HTTPException(403, "Forbidden file")
    if filename in DIRECT_COG_DOWNLOADS:
        cog_path = DIRECT_COG_DOWNLOADS[filename][0]
        if cog_path.exists():
            return FileResponse(cog_path, filename=filename)
        remote_url = get_remote_download_url(filename)
        if remote_url:
            return RedirectResponse(url=remote_url, status_code=302)
        raise HTTPException(404, "File not found")
    path = (DOWNLOADS / filename).resolve()
    if path.parent == DOWNLOADS.resolve() and path.exists():
        return FileResponse(path, filename=filename)
    remote_url = get_remote_download_url(filename)
    if remote_url:
        return RedirectResponse(url=remote_url, status_code=302)
    raise HTTPException(404, "File not found")


@app.get("/api/charts/{chart_id}.png")
def download_chart(chart_id: str) -> Response:
    try:
        png = render_chart_png(chart_id, _load_site_data())
    except ValueError as exc:
        raise HTTPException(404, str(exc))
    return Response(
        content=png,
        media_type="image/png",
        headers={"Content-Disposition": f'attachment; filename="mysuru_{chart_id}.png"'},
    )


@app.get("/api/downloads/hotspot-geotiff")
def download_hotspot_geotiff(threshold: float = Query(default=43.0)) -> Response:
    tif = build_hotspot_geotiff(threshold=threshold)
    safe_t = f"{threshold:.1f}".replace(".", "p")
    return Response(
        content=tif,
        media_type="image/tiff",
        headers={"Content-Disposition": f'attachment; filename="Mysuru_Hotspots_gte_{safe_t}C_Derived_30m.tif"'},
    )


@app.get("/api/export-map/{layer}.png")
def export_map(layer: str, threshold: float = Query(default=43.0)) -> Response:
    supported = ("satellite", "landcover", "lst", "zones", "ndvi", "ndbi", "ndwi", "hotspots")
    if layer not in supported:
        raise HTTPException(404, f"Supported map exports: {', '.join(supported)}")
    png = render_map_export_png(layer, _load_site_data(), threshold=threshold)
    return Response(
        content=png,
        media_type="image/png",
        headers={"Content-Disposition": f'attachment; filename="mysuru_{layer}_map.png"'},
    )


@app.get("/api/reports/project.pdf")
def download_project_pdf() -> Response:
    pdf = build_project_pdf(_load_site_data())
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="Mysuru_Heat_Explorer_Report.pdf"'},
    )


@app.post("/api/reports/area.pdf")
def download_area_pdf(payload: dict[str, Any]) -> Response:
    pdf = build_area_pdf(payload, _load_site_data())
    return Response(
        content=pdf,
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="Mysuru_Selected_Area_Report.pdf"'},
    )
