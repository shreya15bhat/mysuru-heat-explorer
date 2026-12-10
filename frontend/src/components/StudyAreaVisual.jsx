import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { apiUrl } from "../config/api";

/**
 * Seamless dark satellite & Landsat 8/9 LST visual of the verified Mysuru study area.
 * Radially feathers the surrounding dark satellite imagery so it floats cleanly over the
 * Earth-horizon hero atmosphere with no rectangular card border.
 */
export default function StudyAreaVisual({ boundary }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const glowRef = useRef(null);
  const boundaryRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [12.19, 76.52],
      zoom: 10,
      zoomSnap: 0.1,
      zoomControl: false,
      dragging: false,
      scrollWheelZoom: false,
      doubleClickZoom: false,
      boxZoom: false,
      touchZoom: false,
      keyboard: false,
      attributionControl: false,
    });

    const satPane = map.createPane("homeSatPane");
    satPane.style.zIndex = "50";
    satPane.style.filter = "brightness(0.76) contrast(1.22) saturate(0.88)";
    const radialFade =
      "radial-gradient(ellipse 78% 78% at 50% 50%, rgba(0,0,0,0.96) 26%, rgba(0,0,0,0.60) 54%, rgba(0,0,0,0) 80%)";
    satPane.style.maskImage = radialFade;
    satPane.style.webkitMaskImage = radialFade;

    L.tileLayer(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      {
        pane: "homeSatPane",
        maxZoom: 15,
        opacity: 0.9,
        keepBuffer: 4,
        updateWhenIdle: false,
      }
    ).addTo(map);

    L.tileLayer(apiUrl("/api/tiles/lst/{z}/{x}/{y}.png"), {
      maxZoom: 15,
      opacity: 0.96,
      zIndex: 100,
    }).addTo(map);

    mapRef.current = map;

    const ro = new ResizeObserver(() => {
      map.invalidateSize();
      if (boundaryRef.current) {
        map.fitBounds(boundaryRef.current.getBounds(), { padding: [8, 8], animate: false });
      }
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !boundary) return;

    if (glowRef.current) map.removeLayer(glowRef.current);
    if (boundaryRef.current) map.removeLayer(boundaryRef.current);

    glowRef.current = L.geoJSON(boundary, {
      style: {
        color: "#E9711A",
        weight: 8,
        opacity: 0.48,
        fill: false,
      },
      interactive: false,
    }).addTo(map);

    const layer = L.geoJSON(boundary, {
      style: {
        color: "#FFE3B8",
        weight: 2,
        opacity: 0.98,
        fillColor: "#E9711A",
        fillOpacity: 0.03,
      },
      interactive: false,
    }).addTo(map);

    boundaryRef.current = layer;
    map.fitBounds(layer.getBounds(), { padding: [8, 8], animate: false });
  }, [boundary]);

  return (
    <div className="relative w-full">
      <div
        ref={containerRef}
        className="home-hero-map w-full h-[320px] sm:h-[430px] lg:h-[min(78vh,680px)] pointer-events-none"
        style={{ backgroundColor: "transparent" }}
        aria-label="Mysuru study area boundary and Land Surface Temperature raster"
      />
    </div>
  );
}
