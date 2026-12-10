import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { apiUrl } from "../config/api";

/**
 * Spatial map of verified independent validation points from validation_points_v3 (1).csv
 * over the derived Mysuru district boundary and V3 Land-Cover raster.
 */
export default function ValidationMap({ boundary, points = [], filterMode = "all" }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const bndRef = useRef(null);
  const ptsGroupRef = useRef(null);

  useEffect(() => {
    if (!elRef.current || mapRef.current) return;
    const map = L.map(elRef.current, {
      center: [12.19, 76.52],
      zoom: 9,
      minZoom: 8,
      maxZoom: 16,
    });
    L.control.scale({ metric: true, imperial: false, position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 18,
    }).addTo(map);
    L.tileLayer(apiUrl("/api/tiles/landcover/{z}/{x}/{y}.png"), {
      opacity: 0.42,
      maxZoom: 16,
      zIndex: 100,
    }).addTo(map);

    ptsGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(elRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !boundary) return;
    if (bndRef.current) map.removeLayer(bndRef.current);
    const l = L.geoJSON(boundary, {
      style: { color: "#A95732", weight: 2, fillOpacity: 0.03 },
      interactive: false,
    }).addTo(map);
    bndRef.current = l;
    map.fitBounds(l.getBounds(), { padding: [16, 16] });
  }, [boundary]);

  useEffect(() => {
    const grp = ptsGroupRef.current;
    if (!grp) return;
    grp.clearLayers();

    const filtered = points.filter((p) => {
      if (filterMode === "exact") return p.exact_valid;
      if (filterMode === "excluded") return !p.exact_valid;
      return true;
    });

    filtered.forEach((p) => {
      let color = "#EF4444"; // mismatch
      let statusLabel = "Exact-case Mismatch";
      if (!p.exact_valid) {
        color = "#F59E0B"; // excluded lowercase
        statusLabel = "Excluded in 183-pt metric (lowercase label)";
      } else if (p.exact_match) {
        color = "#16A34A"; // exact match
        statusLabel = "Exact-case Match";
      }

      L.circleMarker([p.lat, p.lon], {
        radius: 5,
        color: "#291C17",
        weight: 1.2,
        fillColor: color,
        fillOpacity: 0.92,
      })
        .bindPopup(
          `<div style="font-size:12px;line-height:1.45;min-width:185px;">
            <strong>Point #${p.point_id}</strong> (${p.lat.toFixed(4)}, ${p.lon.toFixed(4)})<br/>
            <b>Mapped (10 m):</b> ${p.mapped_class}<br/>
            <b>Reference Label:</b> ${p.true_class}<br/>
            <b>Status:</b> ${statusLabel}
          </div>`
        )
        .addTo(grp);
    });
  }, [points, filterMode]);

  return (
    <div className="relative rounded-xl overflow-hidden border border-[var(--border-panel)]">
      <div ref={elRef} className="w-full h-[400px] sm:h-[480px] lg:h-[540px]" />
      <div className="panel px-3 py-2 text-[11px] flex flex-wrap items-center gap-4 border-t border-[var(--border-panel)] rounded-none">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] inline-block" /> Exact Match (131)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] inline-block" /> Exact Mismatch (52)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#F59E0B] inline-block" /> Excluded Lowercase (17)
        </span>
      </div>
    </div>
  );
}
