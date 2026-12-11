import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet-draw/dist/leaflet.draw.css";
import "leaflet-draw";
import {
  Crosshair,
  Loader2,
  MapPin,
  Maximize2,
  Minimize2,
  PenTool,
  Ruler,
  Search,
  X,
  ZoomIn,
  ZoomOut,
  AlertTriangle,
} from "lucide-react";
import MapLegend from "./MapLegend";
import { apiUrl, parseJsonResponse } from "../config/api";

function haversineMeters(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

function sphericalAreaKm2(latlngs) {
  if (!latlngs || latlngs.length < 3) return 0;
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  let area = 0;
  for (let i = 0; i < latlngs.length; i++) {
    const p1 = latlngs[i];
    const p2 = latlngs[(i + 1) % latlngs.length];
    area += toRad(p2.lng - p1.lng) * (2 + Math.sin(toRad(p1.lat)) + Math.sin(toRad(p2.lat)));
  }
  return Math.abs((area * R * R) / 2) / 1e6;
}

export default function HeatMap({
  heightClass = "h-[520px]",
  activeLayer = "landcover",
  layerVisible = true,
  opacity = 0.88,
  hotspotEnabled = false,
  hotspotThreshold = 43.0,
  boundary = null,
  pointA = null,
  pointB = null,
  activeTarget = "A",
  onSelectLocation = null,
  onPolygonComputed = null,
  swipeEnabled = false,
  swipeLeftLayer = "satellite",
  swipeRightLayer = "landcover",
  viewState = null,
  onViewChange = null,
  syncView = null,
  mapId = "main",
  leftVisible = null,
  rightVisible = null,
  leftOpacity = null,
  rightOpacity = null,
  enableDrawTool = false,
  showLegend = true,
  showSearch = true,
  largeBasemapToggle = false,
  showAreaNames = false,
  areaLabelsData = null,
  hotspotPopupMode = false,
}) {
  const wrapRef = useRef(null);
  const mapElRef = useRef(null);
  const mapRef = useRef(null);
  const baseLayerRef = useRef(null);
  const satLabelsGroupRef = useRef(null);
  const areaNamesGroupRef = useRef(null);
  const overlayRef = useRef(null);
  const swipeRightRef = useRef(null);
  const hotspotRef = useRef(null);
  const boundaryLayerRef = useRef(null);
  const markerARef = useRef(null);
  const markerBRef = useRef(null);
  const searchMarkerRef = useRef(null);
  const searchWrapRef = useRef(null);
  const searchInputRef = useRef(null);
  const searchCacheRef = useRef(new Map());
  const suppressNextFetchRef = useRef(false);
  const measureGroupRef = useRef(null);
  const drawnGroupRef = useRef(null);
  const drawHandlerRef = useRef(null);

  const [basemap, setBasemap] = useState("map");
  const [tilesLoading, setTilesLoading] = useState(false);
  const [tileError, setTileError] = useState(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [measureMode, setMeasureMode] = useState(false);
  const [measurePts, setMeasurePts] = useState([]);
  const [drawActive, setDrawActive] = useState(false);
  const [swipeRatio, setSwipeRatio] = useState(0.5);
  const [searchText, setSearchText] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [searchNotice, setSearchNotice] = useState(null);

  const onSelectRef = useRef(onSelectLocation);
  onSelectRef.current = onSelectLocation;
  const onPolyRef = useRef(onPolygonComputed);
  onPolyRef.current = onPolygonComputed;
  const onViewRef = useRef(onViewChange);
  onViewRef.current = onViewChange;
  const measureModeRef = useRef(measureMode);
  measureModeRef.current = measureMode;
  const drawActiveRef = useRef(drawActive);
  drawActiveRef.current = drawActive;
  const suppressMoveRef = useRef(false);

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;
    const initCenter = viewState ? [viewState.lat, viewState.lon] : [12.2958, 76.6394];
    const initZoom = viewState ? viewState.zoom : 10;

    const map = L.map(mapElRef.current, {
      center: initCenter,
      zoom: initZoom,
      zoomControl: false,
      minZoom: 8,
      maxZoom: 18,
    });
    L.control.scale({ metric: true, imperial: false, position: "bottomright" }).addTo(map);

    const osm = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);
    baseLayerRef.current = osm;

    const satLabelsPane = map.createPane("satLabelsPane");
    satLabelsPane.style.zIndex = "260";
    satLabelsPane.style.pointerEvents = "none";

    const areaBoundariesPane = map.createPane("areaBoundariesPane");
    areaBoundariesPane.style.zIndex = "295";
    areaBoundariesPane.style.pointerEvents = "none";

    const areaLabelsPane = map.createPane("areaLabelsPane");
    areaLabelsPane.style.zIndex = "315";
    areaLabelsPane.style.pointerEvents = "none";

    const measureGroup = L.layerGroup().addTo(map);
    measureGroupRef.current = measureGroup;

    const drawnGroup = new L.FeatureGroup().addTo(map);
    drawnGroupRef.current = drawnGroup;

    map.on(L.Draw.Event.CREATED, async (ev) => {
      drawnGroup.clearLayers();
      drawnGroup.addLayer(ev.layer);
      setDrawActive(false);
      const gj = ev.layer.toGeoJSON();
      if (onPolyRef.current) {
        onPolyRef.current({ loading: true });
        try {
          const resp = await fetch(apiUrl("/api/polygon-stats"), {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ geometry: gj.geometry }),
          });
          const data = await parseJsonResponse(resp, "Polygon stats API");
          onPolyRef.current({ loading: false, stats: data });
        } catch (err) {
          onPolyRef.current({ loading: false, error: err.message });
        }
      }
    });

    map.on("click", (e) => {
      if (drawActiveRef.current) return;
      if (measureModeRef.current) {
        setMeasurePts((prev) => [...prev, e.latlng]);
        return;
      }
      if (onSelectRef.current) {
        onSelectRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    map.on("moveend zoomend", () => {
      if (suppressMoveRef.current) return;
      if (onViewRef.current) {
        const c = map.getCenter();
        onViewRef.current({
          lat: Number(c.lat.toFixed(5)),
          lon: Number(c.lng.toFixed(5)),
          zoom: map.getZoom(),
          sourceId: mapId,
        });
      }
    });

    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(mapElRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Basemap switch (in Satellite mode, include Mysuru roads & place labels so Mysuru map details remain visible)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseLayerRef.current) map.removeLayer(baseLayerRef.current);
    if (satLabelsGroupRef.current) {
      map.removeLayer(satLabelsGroupRef.current);
      satLabelsGroupRef.current = null;
    }

    const url =
      basemap === "satellite"
        ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
        : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
    const attr =
      basemap === "satellite"
        ? "Tiles &copy; Esri"
        : "&copy; OpenStreetMap contributors";
    baseLayerRef.current = L.tileLayer(url, { attribution: attr, maxZoom: 19 }).addTo(map);
    baseLayerRef.current.bringToBack();

    if (basemap === "satellite") {
      satLabelsGroupRef.current = L.layerGroup([
        L.tileLayer(
          "https://services.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
          { pane: "satLabelsPane", maxZoom: 19, opacity: 0.85 }
        ),
      ]).addTo(map);
    }
  }, [basemap]);

  // Administrative boundaries overlay (district/taluk/municipal outlines ABOVE LST/Hotspots without overlaid place-name labels)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const clearGroup = () => {
      if (areaNamesGroupRef.current) {
        map.removeLayer(areaNamesGroupRef.current);
        areaNamesGroupRef.current = null;
      }
    };

    clearGroup();
    if (!showAreaNames) return;

    const group = L.layerGroup().addTo(map);
    areaNamesGroupRef.current = group;

    const feats = areaLabelsData?.admin_boundaries?.features || [];
    const talukAndMuni = feats.filter((f) => f?.properties?.level !== "district");
    if (talukAndMuni.length > 0) {
      L.geoJSON(
        { type: "FeatureCollection", features: talukAndMuni },
        {
          pane: "areaBoundariesPane",
          interactive: false,
          style: (feat) =>
            feat?.properties?.level === "municipal"
              ? { color: "#38BDF8", weight: 2.2, opacity: 0.9, dashArray: "6 3", fill: false }
              : { color: "#1E293B", weight: 1.5, opacity: 0.78, dashArray: "4 4", fill: false },
        }
      ).addTo(group);
    }

    return () => {
      clearGroup();
    };
  }, [showAreaNames, areaLabelsData, basemap]);

  // Active data layer + swipe layers
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (overlayRef.current) {
      map.removeLayer(overlayRef.current);
      overlayRef.current = null;
    }
    if (swipeRightRef.current) {
      map.removeLayer(swipeRightRef.current);
      swipeRightRef.current = null;
    }
    setTileError(null);

    if (!layerVisible) return;

    const initOpacity =
      !swipeEnabled && mapId === "main" && basemap === "satellite" && activeLayer !== "satellite"
        ? Math.min(opacity, 0.50)
        : opacity;

    const makeTile = (layerName, zIdx) => {
      let errCount = 0;
      const tl = L.tileLayer(apiUrl(`/api/tiles/${layerName}/{z}/{x}/{y}.png`), {
        opacity: initOpacity,
        maxZoom: 18,
        zIndex: zIdx,
      });
      tl.on("loading", () => setTilesLoading(true));
      tl.on("load", () => {
        setTilesLoading(false);
        if (errCount === 0) setTileError(null);
      });
      tl.on("tileload", () => {
        errCount = 0;
        setTileError(null);
      });
      tl.on("tileerror", () => {
        errCount += 1;
        setTilesLoading(false);
        if (errCount >= 2) {
          setTileError(
            import.meta.env.PROD
              ? `Tile server temporarily unavailable for layer "${layerName}". The backend service may be waking up or busy.`
              : `Tile server unavailable for layer "${layerName}". Verify backend is running on port 8010.`
          );
        }
      });
      return tl;
    };

    if (swipeEnabled) {
      const lOp = (leftVisible ?? layerVisible) ? (leftOpacity ?? opacity) : 0;
      const rOp = (rightVisible ?? layerVisible) ? (rightOpacity ?? opacity) : 0;
      const leftL = makeTile(swipeLeftLayer, 200);
      leftL.setOpacity(lOp);
      leftL.addTo(map);
      const rightL = makeTile(swipeRightLayer, 201);
      rightL.setOpacity(rOp);
      rightL.addTo(map);
      overlayRef.current = leftL;
      swipeRightRef.current = rightL;
    } else {
      overlayRef.current = makeTile(activeLayer, 200).addTo(map);
    }
  }, [activeLayer, layerVisible, swipeEnabled, swipeLeftLayer, swipeRightLayer]);

  // Opacity & visibility updates without re-creating tile layers
  useEffect(() => {
    if (swipeEnabled) {
      const lOp = (leftVisible ?? layerVisible) ? (leftOpacity ?? opacity) : 0;
      const rOp = (rightVisible ?? layerVisible) ? (rightOpacity ?? opacity) : 0;
      if (overlayRef.current) overlayRef.current.setOpacity(lOp);
      if (swipeRightRef.current) swipeRightRef.current.setOpacity(rOp);
    } else if (overlayRef.current) {
      const effectiveOpacity =
        mapId === "main" && basemap === "satellite" && activeLayer !== "satellite"
          ? Math.min(opacity, 0.50)
          : opacity;
      overlayRef.current.setOpacity(effectiveOpacity);
    }
  }, [opacity, swipeEnabled, layerVisible, leftVisible, rightVisible, leftOpacity, rightOpacity, basemap, mapId, activeLayer]);

  // Sync view across side-by-side comparison maps
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !syncView || syncView.sourceId === mapId) return;
    const c = map.getCenter();
    const diff =
      Math.abs(c.lat - syncView.lat) > 0.0002 ||
      Math.abs(c.lng - syncView.lon) > 0.0002 ||
      map.getZoom() !== syncView.zoom;
    if (!diff) return;
    suppressMoveRef.current = true;
    map.setView([syncView.lat, syncView.lon], syncView.zoom, { animate: false });
    requestAnimationFrame(() => {
      suppressMoveRef.current = false;
    });
  }, [syncView, mapId]);

  // Swipe clip effect synchronized with map pan/zoom
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const applyClip = () => {
      if (!swipeEnabled || !overlayRef.current || !swipeRightRef.current) return;
      const leftC = overlayRef.current.getContainer();
      const rightC = swipeRightRef.current.getContainer();
      const size = map.getSize();
      const nw = map.containerPointToLayerPoint([0, 0]);
      const split = map.containerPointToLayerPoint([Math.round(size.x * swipeRatio), 0]);
      const se = map.containerPointToLayerPoint([size.x, size.y]);
      if (leftC) leftC.style.clip = `rect(${nw.y}px, ${split.x}px, ${se.y}px, ${nw.x}px)`;
      if (rightC) rightC.style.clip = `rect(${nw.y}px, ${se.x}px, ${se.y}px, ${split.x}px)`;
    };
    applyClip();
    map.on("move zoom resize", applyClip);
    return () => {
      map.off("move zoom resize", applyClip);
      if (overlayRef.current?.getContainer()) overlayRef.current.getContainer().style.clip = "";
      if (swipeRightRef.current?.getContainer()) swipeRightRef.current.getContainer().style.clip = "";
    };
  }, [swipeEnabled, swipeRatio, activeLayer, swipeLeftLayer, swipeRightLayer]);

  // Hotspot overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (hotspotRef.current) {
      map.removeLayer(hotspotRef.current);
      hotspotRef.current = null;
    }
    if (hotspotEnabled) {
      hotspotRef.current = L.tileLayer(
        apiUrl(`/api/tiles/hotspots/{z}/{x}/{y}.png?threshold=${encodeURIComponent(hotspotThreshold)}`),
        { opacity: 0.85, zIndex: 250, maxZoom: 18 }
      ).addTo(map);
    }
  }, [hotspotEnabled, hotspotThreshold]);

  // Derived Boundary outline
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !boundary) return;
    if (boundaryLayerRef.current) map.removeLayer(boundaryLayerRef.current);
    const layer = L.geoJSON(boundary, {
      style: { color: "#A95732", weight: 2.4, fillColor: "#E4A46B", fillOpacity: 0.06, dashArray: "5 3" },
      interactive: false,
    }).addTo(map);
    boundaryLayerRef.current = layer;
    if (!viewState) {
      map.fitBounds(layer.getBounds(), { padding: [16, 16] });
    }
  }, [boundary]);

  // Location A & B Markers + Popups
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const makeIcon = (label, bg) =>
      L.divIcon({
        className: "",
        html: `<div style="width:30px;height:30px;border-radius:9999px;background:${bg};color:#F5EBDD;border:2px solid #F5EBDD;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;box-shadow:0 3px 10px rgba(0,0,0,0.5);">${label}</div>`,
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      });

    const popupHtml = (title, pt) => {
      if (hotspotPopupMode) {
        const d = pt.location_details || {};
        const esc = (s) => String(s || "").replace(/</g, "&lt;").replace(/>/g, "&gt;");
        const locName = d.nearest_locality || pt.area_name;
        const locType = d.nearest_locality_type ? ` (${esc(d.nearest_locality_type)})` : "";
        const locLine = locName
          ? `<div style="font-size:15px;font-weight:700;color:#F5EBDD;">${esc(locName)}${locType ? `<span style="font-weight:500;color:#E4A46B;font-size:12px;">${locType}</span>` : ""}</div>`
          : `<div style="font-size:14px;font-weight:600;color:#FBBF24;">Locality could not be identified</div>`;

        const distLine = locName
          ? d.nearest_locality_distance_text
            ? `<div><b>Distance to Locality:</b> ${esc(d.nearest_locality_distance_text)}</div>`
            : `<div><b>Distance to Locality:</b> Unavailable</div>`
          : "";

        const adminLine = d.admin_area
          ? `<div><b>Administrative Area:</b> ${esc(d.admin_area)}</div>`
          : `<div><b>Administrative Area:</b> Unavailable</div>`;

        const hasLst = pt.lst_c !== null && pt.lst_c !== undefined;
        const thr = Number(hotspotThreshold);
        const meetsHotspot = hasLst && Number(pt.lst_c) >= thr;
        const diff = hasLst ? Number(pt.lst_c) - thr : 0;

        const statusBadge = !pt.has_data || !hasLst
          ? `<div style="margin-top:6px;padding:5px 8px;border-radius:8px;background:rgba(148,163,184,0.18);border:1px solid rgba(148,163,184,0.35);color:#CBD5E1;font-weight:600;font-size:12px;">Threshold Check: Data not available</div>`
          : meetsHotspot
            ? `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:rgba(220,38,38,0.22);border:1px solid rgba(239,68,68,0.65);color:#FCA5A5;font-weight:700;font-size:13px;">&#128293; HOTSPOT (&ge; ${thr.toFixed(1)} &deg;C, +${diff.toFixed(2)} &deg;C above cutoff)</div>`
            : `<div style="margin-top:6px;padding:6px 8px;border-radius:8px;background:rgba(56,189,248,0.16);border:1px solid rgba(56,189,248,0.45);color:#7DD3FC;font-weight:700;font-size:13px;">Below Hotspot Threshold (&lt; ${thr.toFixed(1)} &deg;C, ${diff.toFixed(2)} &deg;C)</div>`;

        return `<div style="min-width:270px;max-width:345px;font-size:13.5px;line-height:1.5;padding:4px 6px;">
          <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#E4A46B;margin-bottom:3px;">Hotspot Location Details</div>
          <div style="margin-bottom:6px;padding-bottom:6px;border-bottom:1px solid rgba(228,164,107,0.25);">
            <div style="font-size:11px;color:#D8C5AA;">Nearest Locality / Town / Village</div>
            ${locLine}
          </div>
          ${distLine}
          ${adminLine}
          <div><b>Coordinates:</b> ${Number(pt.lat).toFixed(5)}, ${Number(pt.lon).toFixed(5)}</div>
          <div><b>LST:</b> ${hasLst ? `${pt.lst_c} &deg;C` : "Data not available"}</div>
          <div><b>Land Cover:</b> ${pt.land_cover && pt.land_cover !== "No data" ? esc(pt.land_cover) : "Data not available"}</div>
          ${statusBadge}
        </div>`;
      }

      const areaLine = pt.area_name
        ? `<div style="font-size:14px;font-weight:600;color:#F5EBDD;margin-bottom:6px;">${pt.area_name}</div>`
        : "";
      if (!pt.has_data) {
        return `<div style="min-width:230px;max-width:310px;font-size:14px;line-height:1.5;padding:4px 6px;">
          <div style="font-size:15px;font-weight:700;color:#E4A46B;margin-bottom:2px;">${title}</div>
          ${areaLine}
          <div>Data not available</div>
        </div>`;
      }
      return `<div style="min-width:255px;max-width:330px;font-size:14px;line-height:1.55;padding:4px 6px;">
        <div style="font-size:15px;font-weight:700;color:#E4A46B;margin-bottom:2px;">${title}</div>
        ${areaLine}
        <div><b>Coordinates:</b> ${pt.lat}, ${pt.lon}</div>
        <div><b>Land Cover:</b> ${pt.land_cover && pt.land_cover !== "No data" ? pt.land_cover : "Data not available"}</div>
        <div><b>LST:</b> ${pt.lst_c !== null && pt.lst_c !== undefined ? pt.lst_c + " °C" : "Data not available"}</div>
        <div><b>NDVI:</b> ${pt.ndvi !== null && pt.ndvi !== undefined ? pt.ndvi : "Data not available"}</div>
      </div>`;
    };

    const popupOpts = {
      autoPan: true,
      autoPanPaddingTopLeft: L.point(16, 86),
      autoPanPaddingBottomRight: L.point(16, 20),
    };

    if (markerARef.current) {
      map.removeLayer(markerARef.current);
      markerARef.current = null;
    }
    if (pointA) {
      const m = L.marker([pointA.lat, pointA.lon], { icon: makeIcon("A", "#A95732") })
        .addTo(map)
        .bindPopup(popupHtml("Location A", pointA), popupOpts);
      if (activeTarget === "A") m.openPopup();
      markerARef.current = m;
    }

    if (markerBRef.current) {
      map.removeLayer(markerBRef.current);
      markerBRef.current = null;
    }
    if (pointB) {
      const m = L.marker([pointB.lat, pointB.lon], { icon: makeIcon("B", "#2563EB") })
        .addTo(map)
        .bindPopup(popupHtml("Location B", pointB), popupOpts);
      if (activeTarget === "B") m.openPopup();
      markerBRef.current = m;
    }
  }, [pointA, pointB, activeTarget, hotspotPopupMode, hotspotThreshold]);

  // Measure vector overlay
  useEffect(() => {
    const grp = measureGroupRef.current;
    if (!grp) return;
    grp.clearLayers();
    if (measurePts.length === 0) return;
    measurePts.forEach((pt) => {
      L.circleMarker(pt, { radius: 4, color: "#E4A46B", fillColor: "#A95732", fillOpacity: 1 }).addTo(grp);
    });
    if (measurePts.length >= 2) {
      L.polyline(measurePts, { color: "#E4A46B", weight: 2.5, dashArray: "5 4" }).addTo(grp);
    }
    if (measurePts.length >= 3) {
      L.polygon(measurePts, { color: "#E4A46B", weight: 1.5, fillOpacity: 0.14 }).addTo(grp);
    }
  }, [measurePts]);

  const totalDistanceKm =
    measurePts.length >= 2
      ? measurePts.slice(1).reduce((acc, p, idx) => acc + haversineMeters(measurePts[idx], p), 0) / 1000
      : 0;
  const measuredAreaKm2 = measurePts.length >= 3 ? sphericalAreaKm2(measurePts) : 0;

  const toggleDrawPolygon = () => {
    const map = mapRef.current;
    if (!map) return;
    if (drawActive && drawHandlerRef.current) {
      drawHandlerRef.current.disable();
      setDrawActive(false);
      return;
    }
    setMeasureMode(false);
    const handler = new L.Draw.Polygon(map, {
      shapeOptions: { color: "#E4A46B", weight: 2, fillOpacity: 0.15 },
    });
    drawHandlerRef.current = handler;
    handler.enable();
    setDrawActive(true);
  };

  // Fast live keystroke autocomplete against /api/geocode with client-side prefix cache
  useEffect(() => {
    const trimmed = searchText.trim();
    if (suppressNextFetchRef.current) {
      suppressNextFetchRef.current = false;
      return;
    }
    if (trimmed.length < 2) {
      setSearchResults([]);
      setDropdownOpen(false);
      setActiveIndex(-1);
      setSearchNotice(null);
      setSearching(false);
      return;
    }

    const key = trimmed.toLowerCase();
    if (searchCacheRef.current.has(key)) {
      const cached = searchCacheRef.current.get(key);
      setSearchResults(cached);
      setActiveIndex(cached.length > 0 ? 0 : -1);
      setDropdownOpen(true);
      setSearchNotice(cached.length === 0 ? "No matching places found" : null);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchNotice(null);
      try {
        const resp = await fetch(apiUrl(`/api/geocode?q=${encodeURIComponent(trimmed)}&fast=1`), {
          signal: controller.signal,
        });
        const json = await parseJsonResponse(resp, "Geocode API");
        const items = json.results || [];
        if (searchCacheRef.current.size > 100) searchCacheRef.current.clear();
        searchCacheRef.current.set(key, items);
        setSearchResults(items);
        setActiveIndex(items.length > 0 ? 0 : -1);
        setDropdownOpen(true);
        if (items.length === 0) {
          setSearchNotice("No matching places found");
        }
      } catch (err) {
        if (err?.name !== "AbortError") {
          setSearchResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 90);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [searchText]);

  // Close autocomplete dropdown on outside click
  useEffect(() => {
    const onDocClick = (ev) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(ev.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const selectSearchPlace = async (place) => {
    if (!place) return;
    suppressNextFetchRef.current = true;
    setSearchText(place.name);
    setDropdownOpen(false);
    setActiveIndex(-1);
    setSearchNotice(null);

    let resolved = place;
    if ((resolved.lat === null || resolved.lat === undefined || resolved.lon === null || resolved.lon === undefined) && resolved.magicKey) {
      setSearching(true);
      try {
        const resp = await fetch(
          apiUrl(`/api/geocode/resolve?magic_key=${encodeURIComponent(resolved.magicKey)}&text=${encodeURIComponent(resolved.rawText || resolved.name)}`)
        );
        try {
          const json = await parseJsonResponse(resp, "Geocode resolve API");
          if (json?.result) {
            resolved = json.result;
          }
        } catch {
          // Keep unresolved suggestion if lookup fails transiently
        }
      } finally {
        setSearching(false);
      }
    }

    if (resolved.lat === null || resolved.lat === undefined || resolved.lon === null || resolved.lon === undefined) {
      return;
    }

    const map = mapRef.current;
    if (map) {
      const targetZoom = resolved.category === "Coordinate" ? 14 : 13;
      map.setView([resolved.lat, resolved.lon], targetZoom, { animate: true });

      if (searchMarkerRef.current) {
        map.removeLayer(searchMarkerRef.current);
        searchMarkerRef.current = null;
      }

      if (!onSelectRef.current) {
        const pinIcon = L.divIcon({
          className: "",
          html: `<div style="width:28px;height:28px;border-radius:9999px;background:#E9711A;color:#FFFFFF;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13px;box-shadow:0 4px 12px rgba(0,0,0,0.55);">&#9679;</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });
        const sub = resolved.subtitle ? `<div style="color:#94a3b8;font-size:12px;margin-top:2px;">${resolved.subtitle}</div>` : "";
        searchMarkerRef.current = L.marker([resolved.lat, resolved.lon], { icon: pinIcon })
          .addTo(map)
          .bindPopup(
            `<div style="min-width:170px;font-size:13px;line-height:1.4;"><strong>${resolved.name}</strong>${sub}<div style="margin-top:3px;font-size:12px;">${resolved.lat.toFixed(5)}, ${resolved.lon.toFixed(5)}</div></div>`
          )
          .openPopup();
      }
    }

    onSelectRef.current?.(resolved.lat, resolved.lon);
  };

  const handleClearSearch = () => {
    setSearchText("");
    setSearchResults([]);
    setDropdownOpen(false);
    setActiveIndex(-1);
    setSearchNotice(null);
    if (searchMarkerRef.current && mapRef.current) {
      mapRef.current.removeLayer(searchMarkerRef.current);
      searchMarkerRef.current = null;
    }
    searchInputRef.current?.focus();
  };

  const handleSearch = async (e) => {
    e.preventDefault();
    const trimmed = searchText.trim();
    if (!trimmed) return;

    if (dropdownOpen && searchResults.length > 0 && activeIndex >= 0 && searchResults[activeIndex]) {
      selectSearchPlace(searchResults[activeIndex]);
      return;
    }

    setSearching(true);
    setSearchNotice(null);
    try {
      const resp = await fetch(apiUrl(`/api/geocode?q=${encodeURIComponent(trimmed)}`));
      const json = await parseJsonResponse(resp, "Geocode API");
      const items = json.results || [];
      setSearchResults(items);
      if (items.length === 1) {
        selectSearchPlace(items[0]);
      } else if (items.length > 1) {
        setActiveIndex(0);
        setDropdownOpen(true);
      } else {
        setDropdownOpen(true);
        setSearchNotice("No matching places found");
      }
    } catch {
      setDropdownOpen(true);
      setSearchNotice("Unable to search locations right now");
    } finally {
      setSearching(false);
    }
  };

  const handleSearchKeyDown = (e) => {
    if (e.key === "Escape") {
      setDropdownOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!dropdownOpen && searchResults.length > 0 && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      setDropdownOpen(true);
    }
    if (!searchResults.length) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % searchResults.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? searchResults.length - 1 : prev - 1));
    } else if (e.key === "Enter" && dropdownOpen && activeIndex >= 0 && searchResults[activeIndex]) {
      e.preventDefault();
      selectSearchPlace(searchResults[activeIndex]);
    }
  };

  const toggleFullscreen = () => {
    if (!wrapRef.current) return;
    if (!document.fullscreenElement) {
      wrapRef.current.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const locateMe = () => {
    if (!navigator.geolocation || !mapRef.current) {
      setTileError("Geolocation is unavailable in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        mapRef.current?.setView([latitude, longitude], 13);
        onSelectLocation?.(latitude, longitude);
      },
      () => {
        setTileError("Location permission denied or unavailable.");
      },
      { timeout: 6000 }
    );
  };

  return (
    <div ref={wrapRef} className={`relative w-full ${isFullscreen ? "h-screen" : heightClass} rounded-xl overflow-hidden border border-[var(--border-panel)]`}>
      <div ref={mapElRef} className="w-full h-full" />

      {/* Top Unified Bar: Prominent Live-Autocomplete Search + Basemap Switch (Left) & Compact Map Controls (Right) */}
      <div className="absolute top-3 left-3 right-3 z-[450] flex flex-wrap items-start justify-between gap-2.5 pointer-events-none">
        {/* Left: Search Box (when enabled) + Map/Satellite Switch */}
        <div
          className={`${
            showSearch ? "basis-full md:basis-auto md:flex-1" : ""
          } flex flex-wrap items-start gap-2.5 pointer-events-auto min-w-0`}
        >
          {showSearch && (
            <div ref={searchWrapRef} className="relative w-full md:w-[460px] lg:w-[540px] max-w-full">
              <form
                onSubmit={handleSearch}
                role="search"
                style={{ backgroundColor: "rgba(9, 17, 34, 0.96)" }}
                className="flex items-center rounded-2xl border border-[#E9711A]/60 focus-within:border-[#FF963D] focus-within:ring-2 focus-within:ring-[#E9711A]/35 p-1.5 pl-4 gap-2 shadow-[0_12px_32px_rgba(3,12,27,0.72)] backdrop-blur-md transition-all"
              >
                <Search className="w-5 h-5 text-[#FF963D] shrink-0" aria-hidden="true" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  onFocus={() => {
                    if (searchResults.length > 0 || searchNotice) setDropdownOpen(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder="Search village, town, landmark, or lat, lon"
                  aria-label="Search place names or coordinates"
                  aria-autocomplete="list"
                  aria-expanded={dropdownOpen}
                  aria-activedescendant={activeIndex >= 0 ? `map-search-opt-${activeIndex}` : undefined}
                  className="flex-1 min-w-[120px] bg-transparent text-base sm:text-lg font-medium text-white placeholder:text-slate-300/75 focus:outline-none py-2"
                />
                {searchText.length > 0 && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    aria-label="Clear search"
                    title="Clear search"
                    className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                  >
                    <X className="w-4 h-4 sm:w-5 sm:h-5" />
                  </button>
                )}
                <button
                  type="submit"
                  aria-label="Search locations"
                  className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2.5 sm:py-3 rounded-xl bg-gradient-to-r from-[#F28029] to-[#D45A0D] hover:from-[#FF903B] hover:to-[#E26515] text-white font-semibold text-sm sm:text-base shadow-md shrink-0 transition-all"
                >
                  {searching ? (
                    <Loader2 className="w-4 h-4 sm:w-5 sm:h-5 animate-spin" />
                  ) : (
                    <Search className="w-4 h-4 sm:w-5 sm:h-5" />
                  )}
                  <span className="hidden sm:inline">Search</span>
                </button>
              </form>

              {dropdownOpen && (searchResults.length > 0 || searchNotice) && (
                <div
                  role="listbox"
                  aria-label="Location autocomplete suggestions"
                  style={{ backgroundColor: "rgba(9, 17, 34, 0.98)" }}
                  className="absolute left-0 right-0 top-full mt-2 z-[600] rounded-2xl border border-[#E9711A]/55 shadow-[0_22px_52px_rgba(0,0,0,0.88)] backdrop-blur-md overflow-hidden max-h-80 overflow-y-auto divide-y divide-white/10"
                >
                  {searchResults.length > 0 ? (
                    searchResults.map((r, i) => {
                      const isActive = i === activeIndex;
                      return (
                        <button
                          key={`${r.name}-${r.lat}-${r.lon}-${i}`}
                          id={`map-search-opt-${i}`}
                          role="option"
                          aria-selected={isActive}
                          type="button"
                          onMouseEnter={() => setActiveIndex(i)}
                          onClick={() => selectSearchPlace(r)}
                          className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 transition-colors ${
                            isActive
                              ? "bg-[#E9711A]/25 border-l-4 border-[#F28029]"
                              : "hover:bg-[#E9711A]/15"
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <span className="mt-0.5 w-8 h-8 rounded-lg bg-[#E9711A]/20 text-[#FFAA5C] flex items-center justify-center shrink-0">
                              <MapPin className="w-4 h-4" />
                            </span>
                            <div className="min-w-0">
                              <div className="text-base sm:text-lg font-semibold text-white truncate">
                                {r.name}
                              </div>
                              <div className="text-xs sm:text-sm text-slate-300 truncate">
                                {r.subtitle || r.source}
                              </div>
                            </div>
                          </div>
                          {r.category && (
                            <span className="px-2.5 py-1 rounded-full bg-[#E9711A]/20 border border-[#E9711A]/40 text-[#FFAA5C] text-xs font-semibold shrink-0">
                              {r.category}
                            </span>
                          )}
                        </button>
                      );
                    })
                  ) : (
                    <div className="px-4 py-4 text-sm sm:text-base text-slate-300">
                      {searchNotice}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Map / Satellite basemap toggle */}
          <div
            role="group"
            aria-label="Basemap switch"
            className={`panel flex items-center shrink-0 ${
              largeBasemapToggle
                ? "p-1.5 gap-1.5 rounded-xl shadow-lg border border-[var(--border-panel)]"
                : "p-1 text-sm shadow-md"
            }`}
          >
            <button
              type="button"
              onClick={() => setBasemap("map")}
              className={`rounded-lg font-semibold transition-all duration-200 ${
                largeBasemapToggle ? "px-4 sm:px-5 py-2 sm:py-2.5 text-sm sm:text-base" : "px-3 py-2 font-medium"
              } ${
                basemap === "map"
                  ? "bg-[#A95732] text-[#F5EBDD] shadow-sm ring-1 ring-[#E4A46B]/40"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#A95732]/20"
              }`}
            >
              Map
            </button>
            <button
              type="button"
              onClick={() => setBasemap("satellite")}
              className={`rounded-lg font-semibold transition-all duration-200 ${
                largeBasemapToggle ? "px-4 sm:px-5 py-2 sm:py-2.5 text-sm sm:text-base" : "px-3 py-2 font-medium"
              } ${
                basemap === "satellite"
                  ? "bg-[#A95732] text-[#F5EBDD] shadow-sm ring-1 ring-[#E4A46B]/40"
                  : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[#A95732]/20"
              }`}
            >
              Satellite
            </button>
          </div>
        </div>

        {/* Right: Compact Top Map Toolbar (Zoom In, Zoom Out, Locate Me, Measure, Draw Polygon, Fullscreen) */}
        <div className="panel p-0.5 flex items-center gap-0.5 pointer-events-auto shadow-md">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            title="Zoom in"
            aria-label="Zoom in"
            className="p-1.5 rounded-md hover:bg-[#A95732]/25 transition-colors"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            title="Zoom out"
            aria-label="Zoom out"
            className="p-1.5 rounded-md hover:bg-[#A95732]/25 transition-colors"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={locateMe}
            title="Locate me"
            aria-label="Locate me"
            className="p-1.5 rounded-md hover:bg-[#A95732]/25 transition-colors"
          >
            <Crosshair className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setMeasureMode((m) => !m);
              if (measureMode) setMeasurePts([]);
            }}
            title="Measure distance"
            aria-label="Measure distance"
            className={`p-1.5 rounded-md transition-colors ${measureMode ? "bg-[#A95732] text-[#F5EBDD]" : "hover:bg-[#A95732]/25"}`}
          >
            <Ruler className="w-4 h-4" />
          </button>
          {enableDrawTool && (
            <button
              type="button"
              onClick={toggleDrawPolygon}
              title="Draw polygon"
              aria-label="Draw polygon"
              className={`p-1.5 rounded-md transition-colors ${drawActive ? "bg-[#A95732] text-[#F5EBDD]" : "hover:bg-[#A95732]/25"}`}
            >
              <PenTool className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            title="Fullscreen"
            aria-label="Toggle fullscreen"
            className="p-1.5 rounded-md hover:bg-[#A95732]/25 transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Measure readout */}
      {measureMode && (
        <div className="absolute top-16 left-3 z-[400] panel px-3 py-2 text-xs space-y-1">
          <div className="font-semibold text-[#E4A46B]">Measure Mode (click map)</div>
          <div>Points: {measurePts.length} | Distance: {totalDistanceKm.toFixed(2)} km</div>
          {measuredAreaKm2 > 0 && <div>Polygon area: {measuredAreaKm2.toFixed(3)} km²</div>}
          <button
            type="button"
            onClick={() => setMeasurePts([])}
            className="text-[11px] underline text-[var(--text-secondary)]"
          >
            Clear measurement
          </button>
        </div>
      )}

      {/* Loading & Error Indicators */}
      {tilesLoading && (
        <div className="absolute top-16 right-16 z-[400] panel px-2.5 py-1 text-xs flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E4A46B]" />
          <span>Loading tiles...</span>
        </div>
      )}
      {tileError && (
        <div className="absolute bottom-14 right-3 z-[400] panel px-3 py-2 text-xs border-[#DC2626] bg-[#382820] text-[#F5EBDD] flex items-center gap-2 max-w-xs">
          <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
          <span>{tileError}</span>
        </div>
      )}

      {/* Swipe Handle */}
      {swipeEnabled && (
        <div className="absolute inset-y-0 z-[390] pointer-events-none" style={{ left: `${swipeRatio * 100}%` }}>
          <div className="w-0.5 h-full bg-[#E4A46B] shadow" />
          <input
            type="range"
            min="0.05"
            max="0.95"
            step="0.01"
            value={swipeRatio}
            onChange={(e) => setSwipeRatio(Number(e.target.value))}
            aria-label="Swipe comparison slider"
            className="pointer-events-auto absolute top-1/2 -translate-x-1/2 -translate-y-1/2 w-32 accent-[#A95732] cursor-ew-resize"
          />
        </div>
      )}

      {/* Bottom Left Legend */}
      {showLegend && (
        <div className="absolute bottom-3 left-3 z-[400]">
          <MapLegend
            layerId={swipeEnabled ? swipeRightLayer : activeLayer}
            compact
            hotspotEnabled={hotspotEnabled}
            hotspotThreshold={hotspotThreshold}
          />
        </div>
      )}
    </div>
  );
}
