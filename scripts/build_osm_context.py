"""Fetch and cache real OpenStreetMap administrative boundaries & Mysuru localities.

Writes:
- data/processed/mysuru_admin_boundaries.geojson
- data/processed/mysuru_osm_places.json
"""
from __future__ import annotations

import csv
import json
import time
from pathlib import Path
import httpx

ROOT = Path(__file__).resolve().parent.parent
PROC = ROOT / "data" / "processed"
PROC.mkdir(parents=True, exist_ok=True)
SITE_JSON = PROC / "site_data.json"

HEADERS = {"User-Agent": "MysuruHeatExplorer/1.0 (Academic GIS Research)"}


def fetch_admin_boundaries(client: httpx.Client) -> dict:
    features = []
    seen_names = set()

    search_specs = [
        ("Mysuru District, Karnataka, India", "district"),
        ("Mysuru taluk, Karnataka, India", "taluk"),
        ("Nanjanagudu taluk, Karnataka, India", "taluk"),
        ("Hunasuru taluk, Karnataka, India", "taluk"),
        ("Heggadadevanakote taluk, Karnataka, India", "taluk"),
        ("Krishnarajanagara taluk, Karnataka, India", "taluk"),
        ("Tirumakudalu Narasipura taluk, Karnataka, India", "taluk"),
        ("Saraguru taluk, Karnataka, India", "taluk"),
        ("Mysuru, Karnataka, India", "municipal"),
    ]

    for q, level in search_specs:
        r = client.get(
            "https://nominatim.openstreetmap.org/search",
            params={"q": q, "format": "jsonv2", "limit": 3, "polygon_geojson": 1, "polygon_threshold": 0.0025},
        )
        if r.status_code == 200:
            for h in r.json():
                gj = h.get("geojson") or {}
                if gj.get("type") in ("Polygon", "MultiPolygon") and h.get("category") == "boundary":
                    name = h.get("name") or q.split(",")[0]
                    if name not in seen_names:
                        seen_names.add(name)
                        features.append(
                            {
                                "type": "Feature",
                                "properties": {
                                    "name": name,
                                    "level": level,
                                    "osm_type": h.get("osm_type"),
                                    "osm_id": h.get("osm_id"),
                                    "source": "OpenStreetMap Nominatim",
                                },
                                "geometry": gj,
                            }
                        )
                    break
        time.sleep(0.4)

    # Reverse z=10 for remaining taluks (Piriyapattana, Saligrama) where search matches POIs first
    reverse_specs = [
        (12.338, 76.100, "taluk"),
        (12.560, 76.263, "taluk"),
    ]
    for lat, lon, level in reverse_specs:
        r = client.get(
            "https://nominatim.openstreetmap.org/reverse",
            params={"lat": lat, "lon": lon, "zoom": 10, "format": "jsonv2", "polygon_geojson": 1, "polygon_threshold": 0.0025},
        )
        if r.status_code == 200:
            h = r.json()
            gj = h.get("geojson") or {}
            name = h.get("name")
            if name and gj.get("type") in ("Polygon", "MultiPolygon") and name not in seen_names:
                seen_names.add(name)
                features.append(
                    {
                        "type": "Feature",
                        "properties": {
                            "name": name,
                            "level": level,
                            "osm_type": h.get("osm_type"),
                            "osm_id": h.get("osm_id"),
                            "source": "OpenStreetMap Nominatim",
                        },
                        "geometry": gj,
                    }
                )
        time.sleep(0.4)

    return {"type": "FeatureCollection", "features": features}


def fetch_osm_places(client: httpx.Client) -> list[dict]:
    places: list[dict] = []
    seen: set[str] = set()

    # Major towns, taluk headquarters, prominent villages & Mysuru urban localities
    place_queries = [
        ("Mysuru", "city", "Mysuru taluk, Mysuru District"),
        ("Mysore Palace", "landmark", "Mysuru City"),
        ("Chamundi Hill", "landmark", "Mysuru taluk, Mysuru District"),
        ("Bannur", "town", "Tirumakudalu Narasipura taluk, Mysuru District"),
        ("Nanjanagudu", "town", "Nanjanagudu taluk, Mysuru District"),
        ("Hunsur", "town", "Hunasuru taluk, Mysuru District"),
        ("Tirumakudalu Narasipura", "town", "Tirumakudalu Narasipura taluk, Mysuru District"),
        ("Krishnarajanagara", "town", "Krishnarajanagara taluk, Mysuru District"),
        ("Periyapatna", "town", "Piriyapattana taluk, Mysuru District"),
        ("Heggadadevanakote", "town", "Heggadadevanakote taluk, Mysuru District"),
        ("Saragur", "town", "Saraguru taluk, Mysuru District"),
        ("Saligrama", "town", "Saligrama taluku, Mysuru District"),
        ("Bettadapura", "village", "Piriyapattana taluk, Mysuru District"),
        ("Bilikere", "village", "Hunasuru taluk, Mysuru District"),
        ("Hampapura", "village", "Heggadadevanakote taluk, Mysuru District"),
        ("Chunchanakatte", "village", "Krishnarajanagara taluk, Mysuru District"),
        ("Talakadu", "village", "Tirumakudalu Narasipura taluk, Mysuru District"),
        ("Suttur", "village", "Nanjanagudu taluk, Mysuru District"),
        ("Yelwal", "village", "Mysuru taluk, Mysuru District"),
        ("Varuna", "village", "Mysuru taluk, Mysuru District"),
        ("Vani Vilas Mohalla", "suburb", "Mysuru City"),
        ("Hebbal", "suburb", "Mysuru City"),
        ("Vijayanagar", "suburb", "Mysuru City"),
        ("Gokulam", "suburb", "Mysuru City"),
        ("Kuvempunagar", "suburb", "Mysuru City"),
        ("Saraswathipuram", "suburb", "Mysuru City"),
        ("Nazarbad", "suburb", "Mysuru City"),
        ("Siddhartha Layout", "suburb", "Mysuru City"),
        ("Hootagalli", "town", "Mysuru taluk, Mysuru District"),
        ("Kadakola", "village", "Mysuru taluk, Mysuru District"),
        ("Mugur", "village", "Tirumakudalu Narasipura taluk, Mysuru District"),
        ("Rathnapura", "village", "Hunasuru taluk, Mysuru District"),
        ("Kabini Reservoir", "landmark", "Heggadadevanakote taluk, Mysuru District"),
        ("Krishna Raja Sagara", "landmark", "Srirangapatna border"),
    ]

    for name, ptype, admin_hint in place_queries:
        r = client.get(
            "https://nominatim.openstreetmap.org/search",
            params={
                "q": f"{name}, Karnataka, India",
                "format": "jsonv2",
                "limit": 3,
                "viewbox": "75.75,12.75,77.25,11.65",
                "bounded": 1,
            },
        )
        if r.status_code == 200 and r.json():
            hits = r.json()
            # Prefer point/place over roads/ATMs
            chosen = next(
                (h for h in hits if h.get("category") in ("place", "tourism", "historic", "natural", "water", "boundary", "landuse")),
                hits[0],
            )
            lat = round(float(chosen["lat"]), 6)
            lon = round(float(chosen["lon"]), 6)
            key = name.lower()
            if key not in seen:
                seen.add(key)
                places.append(
                    {
                        "name": name,
                        "type": ptype,
                        "lat": lat,
                        "lon": lon,
                        "admin_hint": admin_hint,
                        "source": "OpenStreetMap Nominatim",
                    }
                )
        time.sleep(0.32)

    # Include verified named landmarks from site_data.json
    if SITE_JSON.exists():
        lms = json.loads(SITE_JSON.read_text(encoding="utf-8")).get("reference_landmarks", [])
        for row in lms:
            nm = (row.get("name") or "").strip()
            if not nm or nm.lower() in seen or nm.lower().startswith("candidate ") or "urban area" in nm.lower():
                continue
            seen.add(nm.lower())
            places.append(
                {
                    "name": nm,
                    "type": f"landmark ({row.get('class', 'Site')})",
                    "lat": round(float(row["lat"]), 6),
                    "lon": round(float(row["lon"]), 6),
                    "admin_hint": "Mysuru Study Area",
                    "source": "Project reference_points_v1.csv",
                }
            )

    return places


def main():
    with httpx.Client(headers=HEADERS, timeout=15.0) as client:
        bnd_path = PROC / "mysuru_admin_boundaries.geojson"
        if not bnd_path.exists():
            print("Fetching OSM administrative boundaries...")
            boundaries = fetch_admin_boundaries(client)
            bnd_path.write_text(json.dumps(boundaries, indent=2), encoding="utf-8")
            print(f"Saved {len(boundaries['features'])} admin boundary polygons.")
        else:
            print("Using existing mysuru_admin_boundaries.geojson.")

        print("Fetching OSM towns, villages & localities...")
        places = fetch_osm_places(client)
        (PROC / "mysuru_osm_places.json").write_text(
            json.dumps(places, indent=2), encoding="utf-8"
        )
        print(f"Saved {len(places)} verified places.")


if __name__ == "__main__":
    main()
