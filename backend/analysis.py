"""Geospatial point, hotspot, polygon, and geocoding queries for Mysuru Heat Explorer.

All pixel queries and polygon statistics operate directly on the native-CRS
(EPSG:32643) master COGs in data/processed/cogs/ without interpolation or
reprojection of raster values.
"""
from __future__ import annotations

import asyncio
import json
import math
import re
import time
import unicodedata
from pathlib import Path
from typing import Any

import httpx
import numpy as np
import rasterio
from pyproj import Transformer
from rasterio.mask import mask as rio_mask
from shapely.geometry import Point, shape
from shapely.ops import transform as shp_transform

from backend.cog_store import GDAL_CLOUD_ENV, get_cog_uri

ROOT = Path(__file__).resolve().parent.parent

CLASS_NAMES = {0: "Water", 1: "Vegetation", 2: "Built-up", 3: "Bare Soil"}
ZONE_NAMES = {
    1: "Urban Core (approximate reconstruction)",
    2: "Rural Reference Ring 2-10 km (approximate reconstruction)",
}

_TO_UTM43N = Transformer.from_crs("EPSG:4326", "EPSG:32643", always_xy=True)


def _sample_single(uri: str, x: float, y: float, band: int = 1) -> float | None:
    with rasterio.Env(**GDAL_CLOUD_ENV):
        with rasterio.open(uri) as src:
            if not (src.bounds.left <= x <= src.bounds.right and src.bounds.bottom <= y <= src.bounds.top):
                return None
            val = list(src.sample([(x, y)], indexes=band))[0][0]
            nd = src.nodata
            if nd is not None and float(val) == float(nd):
                return None
            if isinstance(val, (float, np.floating)) and not math.isfinite(float(val)):
                return None
            fval = float(val)
            if src.scales and src.scales[0] is not None and float(src.scales[0]) != 1.0:
                offset = float(src.offsets[0]) if (src.offsets and src.offsets[0] is not None) else 0.0
                fval = fval * float(src.scales[0]) + offset
            return fval


def query_pixel(lat: float, lon: float) -> dict[str, Any]:
    """Point-in-pixel containment query across native EPSG:32643 COGs."""
    x, y = _TO_UTM43N.transform(lon, lat)

    lc10_val = _sample_single(get_cog_uri("landcover"), x, y)
    lc30_val = _sample_single(get_cog_uri("landcover_30m"), x, y)
    lst_val = _sample_single(get_cog_uri("lst"), x, y)
    ndvi_val = _sample_single(get_cog_uri("ndvi"), x, y)
    ndbi_val = _sample_single(get_cog_uri("ndbi"), x, y)
    ndwi_val = _sample_single(get_cog_uri("ndwi"), x, y)
    elev_val = _sample_single(get_cog_uri("elevation"), x, y)
    zone_val = _sample_single(get_cog_uri("zones"), x, y)

    # Note: SRTM raw raster has nodata=None and 0 outside Mysuru mask when lc30 is nodata
    if lc30_val is None and lc10_val is None:
        elev_out = None
    else:
        elev_out = round(elev_val, 1) if elev_val is not None else None

    has_any = any(v is not None for v in (lc10_val, lc30_val, lst_val, ndvi_val, ndbi_val, ndwi_val))
    lc_id = int(lc10_val) if lc10_val is not None else (int(lc30_val) if lc30_val is not None else None)
    zone_id = int(zone_val) if zone_val is not None else None

    return {
        "lat": round(lat, 6),
        "lon": round(lon, 6),
        "utm_x": round(x, 2),
        "utm_y": round(y, 2),
        "has_data": has_any,
        "sampling_convention": "Point-in-pixel containment (native EPSG:32643, no interpolation)",
        "land_cover_id": lc_id,
        "land_cover": CLASS_NAMES.get(lc_id, "Data not available") if lc_id is not None else "Data not available",
        "land_cover_30m": CLASS_NAMES.get(int(lc30_val), "Data not available") if lc30_val is not None else "Data not available",
        "lst_c": round(lst_val, 2) if lst_val is not None else None,
        "ndvi": round(ndvi_val, 4) if ndvi_val is not None else None,
        "ndbi": round(ndbi_val, 4) if ndbi_val is not None else None,
        "ndwi": round(ndwi_val, 4) if ndwi_val is not None else None,
        "elevation_m": elev_out,
        "zone": ZONE_NAMES.get(zone_id, "Outside Urban/Rural analysis zones") if has_any else "Data not available",
    }


def compute_hotspots(mode: str = "threshold", value: float = 43.0) -> dict[str, Any]:
    """Compute hotspot area and % from mysuru_lst_2024_30m_cog.tif."""
    with rasterio.Env(**GDAL_CLOUD_ENV):
        with rasterio.open(get_cog_uri("lst")) as src:
            lst = src.read(1)
    valid = lst[(lst != -9999.0) & np.isfinite(lst)]
    total_valid = int(valid.size)

    if mode == "percentile":
        pct = float(np.clip(value, 1.0, 99.9))
        thr_c = float(np.percentile(valid, pct))
    else:
        pct = None
        thr_c = float(value)

    hot = valid[valid >= thr_c]
    hot_cnt = int(hot.size)
    return {
        "mode": mode,
        "input_value": float(value),
        "threshold_c": round(thr_c, 2),
        "percentile": round(pct, 1) if pct is not None else None,
        "hotspot_pixels": hot_cnt,
        "valid_lst_pixels": total_valid,
        "hotspot_area_km2": round(hot_cnt * 0.0009, 2),
        "valid_area_km2": round(total_valid * 0.0009, 2),
        "percent_of_study_area": round(hot_cnt / total_valid * 100.0, 2) if total_valid else 0.0,
        "hotspot_mean_lst_c": round(float(np.mean(hot)), 2) if hot_cnt else None,
        "hotspot_max_lst_c": round(float(np.max(hot)), 2) if hot_cnt else None,
        "status": "computed",
        "source_file": "data/processed/cogs/mysuru_lst_2024_30m_cog.tif",
    }


def compute_polygon_stats(geojson_geom: dict[str, Any]) -> dict[str, Any]:
    """Compute equal-area (EPSG:32643) area, mean LST, and dominant land cover for a drawn polygon."""
    geom_wgs = shape(geojson_geom)
    if geom_wgs.is_empty or not geom_wgs.is_valid:
        geom_wgs = geom_wgs.buffer(0)
    geom_utm = shp_transform(_TO_UTM43N.transform, geom_wgs)
    geom_area_km2 = float(geom_utm.area / 1e6)

    if geom_area_km2 <= 0:
        return {"has_data": False, "error": "Polygon has zero area"}

    # Mask 30 m LST
    lst_vals = np.array([], dtype=np.float32)
    with rasterio.Env(**GDAL_CLOUD_ENV):
        with rasterio.open(get_cog_uri("lst")) as s_lst:
            try:
                out_lst, _ = rio_mask(s_lst, [geom_utm], crop=True, filled=True, nodata=-9999.0)
                arr = out_lst[0]
                lst_vals = arr[(arr != -9999.0) & np.isfinite(arr)]
            except ValueError:
                lst_vals = np.array([], dtype=np.float32)

    # Mask 10 m Land Cover
    lc_counts = {name: 0 for name in CLASS_NAMES.values()}
    total_lc_valid = 0
    with rasterio.Env(**GDAL_CLOUD_ENV):
        with rasterio.open(get_cog_uri("landcover")) as s_lc:
            try:
                out_lc, _ = rio_mask(s_lc, [geom_utm], crop=True, filled=True, nodata=255)
                lc_arr = out_lc[0]
                valid_lc = lc_arr[lc_arr != 255]
                total_lc_valid = int(valid_lc.size)
                for cid, cname in CLASS_NAMES.items():
                    lc_counts[cname] = int(np.sum(valid_lc == cid))
            except ValueError:
                pass

    dominant = max(lc_counts.items(), key=lambda kv: kv[1])[0] if total_lc_valid > 0 else "No data"
    breakdown = [
        {
            "class_name": cname,
            "pixels_10m": cnt,
            "area_km2": round(cnt * 0.0001, 4),
            "percent": round(cnt / total_lc_valid * 100.0, 2) if total_lc_valid else 0.0,
        }
        for cname, cnt in lc_counts.items()
    ]

    return {
        "has_data": (lst_vals.size > 0 or total_lc_valid > 0),
        "polygon_area_km2": round(geom_area_km2, 4),
        "valid_lst_pixels_30m": int(lst_vals.size),
        "mean_lst_c": round(float(np.mean(lst_vals)), 2) if lst_vals.size > 0 else None,
        "min_lst_c": round(float(np.min(lst_vals)), 2) if lst_vals.size > 0 else None,
        "max_lst_c": round(float(np.max(lst_vals)), 2) if lst_vals.size > 0 else None,
        "valid_lc_pixels_10m": total_lc_valid,
        "dominant_land_cover": dominant,
        "land_cover_breakdown": breakdown,
        "status": "computed",
        "method": "Reprojected GeoJSON polygon to EPSG:32643 equal-area CRS and masked native COGs via rasterio.mask",
    }


_COORD_RE = re.compile(r"^\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*$")
_GEOCODE_CACHE: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_KNOWN_PLACES: dict[tuple[str, float, float], dict[str, Any]] = {}
_REVERSE_CACHE: dict[tuple[float, float], str | None] = {}
_GEOCODE_CACHE_TTL_S = 600.0
_SETTLEMENT_VALUES = {
    "city",
    "town",
    "village",
    "hamlet",
    "suburb",
    "neighbourhood",
    "quarter",
    "locality",
}
_GEOCODE_CLIENT: httpx.AsyncClient | None = None
_REVERSE_DETAIL_CACHE: dict[tuple[float, float], dict[str, Any]] = {}
_LOCALITY_COORD_CACHE: dict[str, tuple[float, float] | None] = {}
_OSM_CONTEXT_CACHE: dict[str, Any] | None = None


def load_osm_context() -> dict[str, Any]:
    """Load cached OpenStreetMap Mysuru administrative boundaries and verified places."""
    global _OSM_CONTEXT_CACHE
    if _OSM_CONTEXT_CACHE is not None:
        return _OSM_CONTEXT_CACHE

    proc = ROOT / "data" / "processed"
    bnd_path = proc / "mysuru_admin_boundaries.geojson"
    places_path = proc / "mysuru_osm_places.json"

    geojson_data: dict[str, Any] = {"type": "FeatureCollection", "features": []}
    if bnd_path.exists():
        geojson_data = json.loads(bnd_path.read_text(encoding="utf-8"))

    places_data: list[dict[str, Any]] = []
    if places_path.exists():
        places_data = json.loads(places_path.read_text(encoding="utf-8"))

    parsed_polys: list[dict[str, Any]] = []
    for feat in geojson_data.get("features", []):
        props = feat.get("properties") or {}
        try:
            geom = shape(feat["geometry"])
            parsed_polys.append(
                {
                    "name": props.get("name") or "",
                    "level": props.get("level") or "",
                    "geom": geom,
                }
            )
        except Exception:
            continue

    _OSM_CONTEXT_CACHE = {
        "admin_boundaries": geojson_data,
        "places": places_data,
        "polygons": parsed_polys,
    }
    return _OSM_CONTEXT_CACHE


def _haversine_meters(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371000.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r * math.asin(math.sqrt(min(1.0, a)))


def _format_distance(meters: float | None) -> str | None:
    if meters is None:
        return None
    if meters < 50:
        return f"{int(round(meters))} m (at locality)"
    if meters < 1000:
        return f"{int(round(meters))} m"
    return f"{meters / 1000.0:.2f} km"


async def _resolve_locality_coords(
    client: httpx.AsyncClient,
    name: str,
    near_lat: float,
    near_lon: float,
) -> tuple[float, float] | None:
    """Resolve approximate center coordinates for a locality returned by reverse geocoding."""
    fold = _ascii_fold(name).strip()
    if not fold:
        return None
    if fold in _LOCALITY_COORD_CACHE:
        return _LOCALITY_COORD_CACHE[fold]

    ctx = load_osm_context()
    for p in ctx["places"]:
        if _ascii_fold(p["name"]) == fold:
            coords = (float(p["lat"]), float(p["lon"]))
            _LOCALITY_COORD_CACHE[fold] = coords
            return coords

    for kp in _KNOWN_PLACES.values():
        if _ascii_fold(kp["name"]) == fold and kp.get("lat") is not None:
            coords = (float(kp["lat"]), float(kp["lon"]))
            _LOCALITY_COORD_CACHE[fold] = coords
            return coords

    coords_out: tuple[float, float] | None = None
    try:
        resp = await asyncio.wait_for(
            client.get(
                "https://nominatim.openstreetmap.org/search",
                params={
                    "q": f"{name}, Karnataka, India",
                    "format": "jsonv2",
                    "limit": 3,
                    "viewbox": f"{near_lon - 0.35:.4f},{near_lat + 0.35:.4f},{near_lon + 0.35:.4f},{near_lat - 0.35:.4f}",
                    "bounded": 1,
                },
            ),
            timeout=2.5,
        )
        if resp.status_code == 200 and resp.json():
            hits = resp.json()
            preferred = next(
                (h for h in hits if h.get("category") in ("place", "boundary", "tourism", "historic")),
                hits[0],
            )
            clat, clon = float(preferred["lat"]), float(preferred["lon"])
            if _haversine_meters(near_lat, near_lon, clat, clon) <= 30000:
                coords_out = (clat, clon)
    except Exception:
        pass

    if len(_LOCALITY_COORD_CACHE) >= 512:
        _LOCALITY_COORD_CACHE.clear()
    _LOCALITY_COORD_CACHE[fold] = coords_out
    return coords_out


async def reverse_geocode_location_details(
    lat: float,
    lon: float,
    landmarks: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Identify nearest named locality, distance, and containing administrative area."""
    empty_res = {
        "area_name": None,
        "nearest_locality": None,
        "nearest_locality_type": None,
        "nearest_locality_distance_m": None,
        "nearest_locality_distance_text": None,
        "admin_area": None,
        "location_source": None,
    }
    if not (-90 <= lat <= 90 and -180 <= lon <= 180):
        return empty_res

    key = (round(lat, 4), round(lon, 4))
    if key in _REVERSE_DETAIL_CACHE:
        return _REVERSE_DETAIL_CACHE[key]

    ctx = load_osm_context()
    pt = Point(lon, lat)

    # 1. Determine containing administrative boundaries from cached OSM polygons
    matched_muni: str | None = None
    matched_taluk: str | None = None
    matched_district: str | None = None
    for poly in ctx["polygons"]:
        try:
            if poly["geom"].contains(pt):
                lvl = poly["level"]
                nm = poly["name"]
                if lvl == "municipal" and not matched_muni:
                    matched_muni = f"{nm} City"
                elif lvl == "taluk" and not matched_taluk:
                    matched_taluk = nm
                elif lvl == "district" and not matched_district:
                    matched_district = nm
        except Exception:
            continue

    client = _get_geocode_client()

    # 2. Query Nominatim + ArcGIS concurrently for fast place & address resolution
    async def _nom_rev():
        try:
            r = await asyncio.wait_for(
                client.get(
                    "https://nominatim.openstreetmap.org/reverse",
                    params={"lat": lat, "lon": lon, "format": "jsonv2", "addressdetails": 1, "zoom": 16},
                ),
                timeout=3.0,
            )
            return r.json() if r.status_code == 200 else None
        except Exception:
            return None

    async def _arc_rev():
        try:
            r = await asyncio.wait_for(
                client.get(
                    "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode",
                    params={
                        "location": f"{lon},{lat}",
                        "featureTypes": "POI,Neighborhood,Locality,City,Subregion",
                        "f": "json",
                    },
                ),
                timeout=3.0,
            )
            return r.json() if r.status_code == 200 else None
        except Exception:
            return None

    nom_data, arc_data = await asyncio.gather(_nom_rev(), _arc_rev())

    nom_addr = (nom_data or {}).get("address") or {}
    arc_addr = (arc_data or {}).get("address") or {}

    # Complete admin hierarchy from OSM reverse if outside local district polygon
    admin_parts: list[str] = []
    for cand in (
        matched_muni,
        matched_taluk or (nom_addr.get("county") or "").strip(),
        matched_district or (nom_addr.get("state_district") or "").strip() or (arc_addr.get("MetroArea") or "").strip(),
    ):
        if cand and cand not in admin_parts:
            admin_parts.append(cand)
    if not admin_parts:
        for cand in (
            (arc_addr.get("City") or "").strip(),
            (arc_addr.get("Subregion") or "").strip(),
            (nom_addr.get("state") or arc_addr.get("Region") or "").strip(),
        ):
            if cand and cand not in admin_parts:
                admin_parts.append(cand)
    admin_area = " · ".join(admin_parts) if admin_parts else None

    # 3. Extract candidate named localities (distinct from pure taluk/district)
    locality_candidates: list[tuple[str, str, float | None, float | None, str]] = []

    nom_locality_keys = [
        ("village", "Village"),
        ("hamlet", "Hamlet"),
        ("neighbourhood", "Neighbourhood"),
        ("quarter", "Quarter"),
        ("suburb", "Locality / Suburb"),
        ("locality", "Locality"),
        ("town", "Town"),
        ("city", "City"),
    ]
    for k, label_type in nom_locality_keys:
        v = (nom_addr.get(k) or "").strip()
        if v and _ascii_fold(v) != _ascii_fold(matched_taluk or ""):
            locality_candidates.append((v, label_type, None, None, "OpenStreetMap"))
            break

    # Check if Nominatim returned an explicit non-road landmark name (lake, hill, park, etc.)
    nom_name = ((nom_data or {}).get("name") or "").strip()
    nom_cat = ((nom_data or {}).get("category") or "").strip().lower()
    if nom_name and nom_cat in ("tourism", "historic", "natural", "water", "leisure", "landuse"):
        try:
            nlat, nlon = float(nom_data["lat"]), float(nom_data["lon"])
            locality_candidates.append((nom_name, nom_cat.title(), nlat, nlon, "OpenStreetMap"))
        except Exception:
            pass

    _NON_LOCALITY_MARINE = (" sea", " ocean", " gulf", " bay", " strait")
    arc_type = (arc_addr.get("Type") or "").strip().lower()
    if arc_type not in ("ocean", "sea", "marine", "country"):
        for k, label_type in (
            ("Neighborhood", "Locality"),
            ("Sector", "Locality"),
            ("District", "Locality"),
            ("PlaceName", "Locality"),
        ):
            v = (arc_addr.get(k) or "").strip()
            if (
                v
                and _ascii_fold(v) != _ascii_fold(matched_taluk or "")
                and not v.lower().endswith(_NON_LOCALITY_MARINE)
            ):
                locality_candidates.append((v, label_type, None, None, "ArcGIS"))
                break

    # Add local verified OSM places & project landmarks within 15 km
    seen_local: set[str] = set()
    best_name: str | None = None
    best_type: str | None = None
    best_dist_m: float | None = None
    best_src: str | None = None

    verified_pool: list[dict[str, Any]] = list(ctx["places"])
    if landmarks:
        for lm in landmarks:
            nm = (lm.get("name") or "").strip()
            if not nm or nm.lower().startswith("candidate ") or "urban area" in nm.lower():
                continue
            verified_pool.append(
                {
                    "name": nm,
                    "type": f"Landmark ({lm.get('class', 'Site')})",
                    "lat": lm["lat"],
                    "lon": lm["lon"],
                    "source": "Project reference_points_v1.csv",
                }
            )

    for p in verified_pool:
        d_m = _haversine_meters(lat, lon, float(p["lat"]), float(p["lon"]))
        if d_m <= 15000.0 and (best_dist_m is None or d_m < best_dist_m):
            best_dist_m = d_m
            best_name = p["name"]
            best_type = str(p["type"]).replace("_", " ").title()
            best_src = p.get("source") or "Verified Local Places"

    # Resolve coordinates for geocoder-returned locality & prefer closer genuine locality
    for cname, ctype, clat, clon, csrc in locality_candidates:
        cf = _ascii_fold(cname)
        if cf in seen_local:
            continue
        seen_local.add(cf)
        if clat is None or clon is None:
            resolved = await _resolve_locality_coords(client, cname, lat, lon)
            if resolved:
                clat, clon = resolved
        if clat is not None and clon is not None:
            d_m = _haversine_meters(lat, lon, clat, clon)
            if d_m <= 15000.0 and (best_dist_m is None or d_m <= best_dist_m + 350.0):
                best_dist_m = d_m
                best_name = cname
                best_type = ctype
                best_src = csrc
        elif best_name is None:
            # Geocoder identified the area around point reliably even without separate centroid
            best_name = cname
            best_type = ctype
            best_src = csrc

    # Build backward-compatible concise area_name for MapExplorer & CompareLocations
    area_parts: list[str] = []
    for k in ("Neighborhood", "Sector", "District", "City", "Subregion"):
        v = (arc_addr.get(k) or "").strip()
        if v and v not in area_parts:
            area_parts.append(v)
    if not area_parts:
        for k in ("suburb", "neighbourhood", "village", "town", "city", "county"):
            v = (nom_addr.get(k) or "").strip()
            if v and v not in area_parts:
                area_parts.append(v)
    area_name = ", ".join(area_parts[:3]) if area_parts else best_name

    dist_rounded = round(best_dist_m) if best_dist_m is not None else None
    out = {
        "area_name": area_name,
        "nearest_locality": best_name,
        "nearest_locality_type": best_type,
        "nearest_locality_distance_m": dist_rounded,
        "nearest_locality_distance_text": _format_distance(best_dist_m),
        "admin_area": admin_area,
        "location_source": best_src,
    }
    if len(_REVERSE_DETAIL_CACHE) >= 512:
        _REVERSE_DETAIL_CACHE.clear()
    _REVERSE_DETAIL_CACHE[key] = out
    return out


def _get_geocode_client() -> httpx.AsyncClient:
    global _GEOCODE_CLIENT
    if _GEOCODE_CLIENT is None or _GEOCODE_CLIENT.is_closed:
        _GEOCODE_CLIENT = httpx.AsyncClient(
            timeout=httpx.Timeout(6.0, connect=3.0),
            limits=httpx.Limits(max_keepalive_connections=16, max_connections=32),
            headers={"User-Agent": "MysuruHeatExplorer/1.0 (Academic Remote Sensing GIS App)"},
        )
    return _GEOCODE_CLIENT


def _ascii_fold(text: str) -> str:
    return "".join(
        ch for ch in unicodedata.normalize("NFKD", text.lower()) if not unicodedata.combining(ch)
    )


async def warm_geocoder(landmarks: list[dict[str, Any]] | None = None) -> None:
    """Establish persistent keep-alive TLS connection with a single lightweight suggest warm-up."""
    try:
        lms = landmarks or []
        await geocode_query("mys", lms, fast=True)
    except Exception:
        pass


def _parse_suggest_text(raw_text: str, is_pop: bool, q_clean: str) -> tuple[str, str, str]:
    parts = [p.strip() for p in raw_text.split(",") if p.strip() and p.strip().upper() != "IND"]
    name = parts[0] if parts else q_clean
    subtitle = ", ".join(parts[1:4]) if len(parts) > 1 else "Mysuru, Karnataka"
    category = "City / Town" if is_pop else "Place"
    return name, subtitle, category


async def reverse_geocode_area(
    lat: float,
    lon: float,
    landmarks: list[dict[str, Any]] | None = None,
) -> str | None:
    """Resolve clicked coordinates into a concise locality/town/area label with caching."""
    details = await reverse_geocode_location_details(lat, lon, landmarks)
    return details.get("area_name")


async def resolve_magic_key(magic_key: str, text: str) -> dict[str, Any] | None:
    """Resolve an ArcGIS autocomplete selection (or fallback to SingleLine/Nominatim) cleanly."""
    name_head = text.split(",")[0].strip()
    head_fold = _ascii_fold(name_head)
    for kp in _KNOWN_PLACES.values():
        if _ascii_fold(kp["name"]) == head_fold:
            return kp

    client = _get_geocode_client()
    find_url = "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates"

    for extra in (
        {"magicKey": magic_key, "SingleLine": text},
        {"SingleLine": text, "location": "76.6394,12.2958", "countryCode": "IND"},
    ):
        try:
            resp = await client.get(
                find_url,
                params={
                    **extra,
                    "outFields": "Match_addr,Type,PlaceName,City,Subregion,Region",
                    "f": "json",
                },
            )
            if resp.status_code == 200:
                cands = resp.json().get("candidates", [])
                if cands:
                    c0 = cands[0]
                    loc = c0.get("location") or {}
                    if "x" in loc and "y" in loc:
                        attrs = c0.get("attributes") or {}
                        parts = [p.strip() for p in text.split(",") if p.strip() and p.strip().upper() != "IND"]
                        name = parts[0] if parts else (attrs.get("PlaceName") or c0.get("address") or text)
                        subtitle = ", ".join(parts[1:4]) if len(parts) > 1 else "Karnataka, India"
                        place_type = (attrs.get("Type") or "Place").replace("_", " ").strip() or "Place"
                        item = {
                            "name": name,
                            "subtitle": subtitle,
                            "category": place_type.title(),
                            "lat": round(float(loc["y"]), 6),
                            "lon": round(float(loc["x"]), 6),
                            "source": "ArcGIS World Geocoder",
                        }
                        if len(_KNOWN_PLACES) < 400:
                            _KNOWN_PLACES[(item["name"].lower(), item["lat"], item["lon"])] = item
                        return item
        except Exception:
            continue

    try:
        nom = await _fetch_nominatim(client, name_head)
        if nom:
            cleaned = {k: v for k, v in nom[0].items() if not k.startswith("_")}
            if len(_KNOWN_PLACES) < 400:
                _KNOWN_PLACES[(cleaned["name"].lower(), cleaned["lat"], cleaned["lon"])] = cleaned
            return cleaned
    except Exception:
        pass
    return None


async def _fetch_arcgis(client: httpx.AsyncClient, q_clean: str, resolve_coords: bool = True) -> list[dict[str, Any]]:
    suggest_url = "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest"
    find_url = "https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates"
    base_params = {
        "text": q_clean,
        "location": "76.6394,12.2958",
        "searchExtent": "75.60,11.40,77.60,12.95",
        "countryCode": "IND",
        "maxSuggestions": 8,
        "f": "json",
    }
    pop_resp, gen_resp = await asyncio.gather(
        client.get(suggest_url, params={**base_params, "category": "Populated Place"}),
        client.get(suggest_url, params={**base_params, "maxSuggestions": 5}),
        return_exceptions=True,
    )

    suggestions: list[tuple[dict[str, Any], bool]] = []
    seen_keys: set[str] = set()
    for is_pop, resp in ((True, pop_resp), (False, gen_resp)):
        if isinstance(resp, Exception) or resp.status_code != 200:
            continue
        for s in resp.json().get("suggestions", []):
            txt = s.get("text")
            if not txt:
                continue
            head_norm = re.sub(r"[^a-z0-9]", "", _ascii_fold(txt.split(",")[0]))
            if head_norm not in seen_keys:
                seen_keys.add(head_norm)
                suggestions.append((s, is_pop))

    # Order Populated Places with shorter canonical names first (so e.g. 'Bannur' always beats long street variants)
    q_low = _ascii_fold(q_clean)
    suggestions.sort(
        key=lambda pair: (
            0 if pair[1] else 1,
            0 if _ascii_fold(pair[0]["text"]).startswith(q_low) else 1,
            len(pair[0]["text"].split(",")[0]),
        )
    )
    top_sugs = suggestions[:8]
    if not top_sugs:
        return []

    if not resolve_coords:
        fast_out: list[dict[str, Any]] = []
        for s, is_pop in top_sugs:
            name, subtitle, category = _parse_suggest_text(s["text"], is_pop, q_clean)
            fast_out.append(
                {
                    "name": name,
                    "subtitle": subtitle,
                    "category": category,
                    "magicKey": s.get("magicKey"),
                    "rawText": s["text"],
                    "lat": None,
                    "lon": None,
                    "source": "ArcGIS World Geocoder",
                    "_in_india": True,
                    "_in_ka": "karnataka" in subtitle.lower() or "mysur" in subtitle.lower() or "mysore" in subtitle.lower(),
                    "_is_settlement": is_pop,
                }
            )
        return fast_out

    cand_tasks = [
        client.get(
            find_url,
            params={
                "magicKey": s["magicKey"],
                "SingleLine": s["text"],
                "outFields": "Match_addr,Type,PlaceName,City,Subregion,Region",
                "f": "json",
            },
        )
        for s, _ in top_sugs[:5]
        if s.get("magicKey")
    ]
    cand_resps = await asyncio.gather(*cand_tasks, return_exceptions=True)
    out: list[dict[str, Any]] = []
    for (s, is_pop), cr in zip(top_sugs[:5], cand_resps):
        if isinstance(cr, Exception) or cr.status_code != 200:
            continue
        cands = cr.json().get("candidates", [])
        if not cands:
            continue
        c0 = cands[0]
        loc = c0.get("location") or {}
        if "x" not in loc or "y" not in loc:
            continue
        name, subtitle, _ = _parse_suggest_text(s["text"], is_pop, q_clean)
        attrs = c0.get("attributes") or {}
        place_type = (attrs.get("Type") or "Place").replace("_", " ").strip() or "Place"
        out.append(
            {
                "name": name,
                "subtitle": subtitle,
                "category": place_type.title(),
                "lat": round(float(loc["y"]), 6),
                "lon": round(float(loc["x"]), 6),
                "source": "ArcGIS World Geocoder",
                "_in_india": True,
                "_in_ka": "karnataka" in subtitle.lower() or "mysur" in subtitle.lower() or "mysore" in subtitle.lower(),
                "_is_settlement": is_pop or (place_type.lower() in _SETTLEMENT_VALUES | {"populated place", "city", "town", "village", "sector", "neighborhood"}),
            }
        )
    return out


async def _fetch_nominatim(client: httpx.AsyncClient, q_clean: str) -> list[dict[str, Any]]:
    resp = await client.get(
        "https://nominatim.openstreetmap.org/search",
        params={
            "q": f"{q_clean}, Karnataka, India",
            "format": "json",
            "limit": 5,
            "viewbox": "75.60,12.95,77.60,11.40",
        },
    )
    if resp.status_code != 200:
        return []
    out: list[dict[str, Any]] = []
    for it in resp.json():
        disp = it.get("display_name", q_clean)
        parts = [p.strip() for p in disp.split(",") if p.strip()]
        out.append(
            {
                "name": parts[0] if parts else disp,
                "subtitle": ", ".join(parts[1:4]) if len(parts) > 1 else "Karnataka, India",
                "category": (it.get("type") or "Place").replace("_", " ").title(),
                "lat": round(float(it["lat"]), 6),
                "lon": round(float(it["lon"]), 6),
                "source": "OpenStreetMap Nominatim",
                "_in_india": True,
                "_in_ka": True,
                "_is_settlement": (it.get("type") or "") in _SETTLEMENT_VALUES,
            }
        )
    return out


def _rank_and_dedupe(items: list[dict[str, Any]], q_lower: str) -> list[dict[str, Any]]:
    seen: set[tuple[str, float | None, float | None]] = set()
    scored: list[tuple[tuple[int, int, int, int, int], dict[str, Any]]] = []
    q_fold = _ascii_fold(q_lower)
    for item in items:
        name_fold = _ascii_fold(item["name"])
        norm_name = re.sub(r"[^a-z0-9]", "", name_fold)
        lat_r = round(item["lat"], 2) if item.get("lat") is not None else None
        lon_r = round(item["lon"], 2) if item.get("lon") is not None else None
        key = (norm_name, lat_r, lon_r)
        if key in seen or (norm_name, None, None) in seen:
            continue
        seen.add(key)
        exact = 0 if name_fold == q_fold else (1 if name_fold.startswith(q_fold) else 2)
        if item.get("lat") is not None and item.get("lon") is not None:
            dist2 = (item["lat"] - 12.2958) ** 2 + (item["lon"] - 76.6394) ** 2
            near_mysuru = 0 if dist2 < 0.8 else (1 if item.get("_in_ka") else 2)
        else:
            near_mysuru = 0 if ("mysur" in item.get("subtitle", "").lower() or "mysore" in item.get("subtitle", "").lower()) else 1
        in_india = 0 if item.get("_in_india", True) else 1
        settlement_pri = 0 if item.get("_is_settlement") else 1
        word_len = len(item["name"])
        cleaned = {k: v for k, v in item.items() if not k.startswith("_")}
        scored.append(((in_india, near_mysuru, exact, settlement_pri, word_len), cleaned))
    scored.sort(key=lambda pair: pair[0])
    return [pair[1] for pair in scored[:8]]


async def geocode_query(q: str, landmarks: list[dict[str, Any]], fast: bool = False) -> list[dict[str, Any]]:
    """Parse 'lat, lon', match local landmarks, and run sub-second live autocomplete."""
    q_clean = q.strip()
    if not q_clean:
        return []

    m = _COORD_RE.match(q_clean)
    if m:
        lat, lon = float(m.group(1)), float(m.group(2))
        if -90 <= lat <= 90 and -180 <= lon <= 180:
            return [
                {
                    "name": f"Coordinates ({lat:.5f}, {lon:.5f})",
                    "subtitle": "Direct geographic coordinates",
                    "category": "Coordinate",
                    "lat": lat,
                    "lon": lon,
                    "source": "Direct coordinate input",
                }
            ]

    q_lower = q_clean.lower()
    cache_key = f"{'f' if fast else 'r'}:{q_lower}"
    now = time.monotonic()
    cached = _GEOCODE_CACHE.get(cache_key)
    if cached and (now - cached[0]) < _GEOCODE_CACHE_TTL_S:
        return cached[1]
    if fast:
        full_cached = _GEOCODE_CACHE.get(f"r:{q_lower}")
        if full_cached and (now - full_cached[0]) < _GEOCODE_CACHE_TTL_S:
            return full_cached[1]

    candidates: list[dict[str, Any]] = []
    for lm in landmarks:
        if q_lower in lm["name"].lower():
            candidates.append(
                {
                    "name": lm["name"],
                    "subtitle": f"{lm['class']} · Mysuru reference site",
                    "category": lm["class"],
                    "lat": lm["lat"],
                    "lon": lm["lon"],
                    "source": "Project reference_points_v1.csv",
                    "_in_india": True,
                    "_in_ka": True,
                    "_is_settlement": True,
                }
            )

    for kp in _KNOWN_PLACES.values():
        if kp["name"].lower().startswith(q_lower):
            candidates.append({**kp, "_in_india": True, "_in_ka": True, "_is_settlement": True})

    client = _get_geocode_client()
    live_hits: list[dict[str, Any]] = []
    try:
        arc_hits = await asyncio.wait_for(
            _fetch_arcgis(client, q_clean, resolve_coords=not fast),
            timeout=3.5 if fast else 7.5,
        )
        live_hits.extend(arc_hits)
    except Exception:
        pass

    if len(candidates) + len(live_hits) < 2 and not fast:
        try:
            nom_hits = await asyncio.wait_for(_fetch_nominatim(client, q_clean), timeout=3.0)
            live_hits.extend(nom_hits)
        except Exception:
            pass

    results = _rank_and_dedupe(candidates + live_hits, q_lower)
    if results:
        if len(_GEOCODE_CACHE) >= 256:
            _GEOCODE_CACHE.clear()
        _GEOCODE_CACHE[cache_key] = (now, results)
        if not fast:
            for item in results:
                if item.get("lat") is not None and len(_KNOWN_PLACES) < 400:
                    _KNOWN_PLACES[(item["name"].lower(), item["lat"], item["lon"])] = item
    return results
