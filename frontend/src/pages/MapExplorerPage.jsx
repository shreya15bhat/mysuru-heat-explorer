import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Columns, Flame, Layers, MapPin, X } from "lucide-react";
import HeatMap from "../components/HeatMap";
import LayerSelectorModal from "../components/LayerSelectorModal";
import { useProjectData } from "../context/DataContext";
import { apiUrl, parseJsonResponse } from "../config/api";

export default function MapExplorerPage() {
  const navigate = useNavigate();
  const { boundary } = useProjectData();

  const [layerModalOpen, setLayerModalOpen] = useState(false);
  const [pointA, setPointA] = useState(null);
  const [polygonState, setPolygonState] = useState({ loading: false, stats: null, error: null });

  const handleSelectLocation = async (lat, lon) => {
    try {
      const resp = await fetch(apiUrl(`/api/pixel?lat=${lat}&lon=${lon}`));
      const data = await parseJsonResponse(resp, "Pixel API");
      setPointA(data);
    } catch {
      // Transient error ignored; user can click again
    }
  };

  return (
    <div className="w-full h-full max-w-[1600px] mx-auto px-3 sm:px-5 py-3 flex flex-col gap-3 overflow-hidden">
      {/* ONLY the 4 requested prominent action options */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 shrink-0" role="toolbar" aria-label="Map actions">
        <button
          type="button"
          onClick={() => setLayerModalOpen(true)}
          className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl bg-[#A95732] hover:bg-[#8C4424] text-[#F5EBDD] font-semibold text-sm shadow-md transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A46B]"
        >
          <Layers className="w-4 h-4 shrink-0" />
          <span>Select Layers</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/map/compare-layers")}
          className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl panel hover:border-[#E4A46B] hover:bg-[#A95732]/15 font-semibold text-sm transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A46B]"
        >
          <Columns className="w-4 h-4 text-[#E4A46B] shrink-0" />
          <span>Compare Layers</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/map/compare-locations")}
          className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl panel hover:border-[#E4A46B] hover:bg-[#A95732]/15 font-semibold text-sm transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A46B]"
        >
          <MapPin className="w-4 h-4 text-[#E4A46B] shrink-0" />
          <span>Compare Locations</span>
        </button>

        <button
          type="button"
          onClick={() => navigate("/map/hotspots")}
          className="flex items-center justify-center gap-2.5 px-4 py-3 rounded-xl panel hover:border-[#E4A46B] hover:bg-[#A95732]/15 font-semibold text-sm transition-all hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E4A46B]"
        >
          <Flame className="w-4 h-4 text-[#E4A46B] shrink-0" />
          <span>Hotspot Analysis</span>
        </button>
      </div>

      {/* Large Full-Viewport Map */}
      <div className="relative flex-1 min-h-0">
        <HeatMap
          heightClass="h-full"
          activeLayer="landcover"
          layerVisible={true}
          opacity={0.85}
          boundary={boundary}
          pointA={pointA}
          activeTarget="A"
          onSelectLocation={handleSelectLocation}
          onPolygonComputed={setPolygonState}
          enableDrawTool={true}
        />

        {/* Compact Drawn Polygon Result Overlay (appears only after drawing a polygon) */}
        {(polygonState.loading || polygonState.stats || polygonState.error) && (
          <div className="panel absolute bottom-3 right-3 z-[450] w-72 max-w-[calc(100%-1.5rem)] p-3.5 text-xs space-y-2 shadow-2xl">
            <div className="flex items-center justify-between font-bold text-[#E4A46B]">
              <span>Drawn Polygon Summary</span>
              <button
                type="button"
                onClick={() => setPolygonState({ loading: false, stats: null, error: null })}
                aria-label="Close polygon summary"
                className="p-0.5 rounded hover:bg-[#A95732]/20 text-[var(--text-secondary)]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {polygonState.loading ? (
              <div className="text-[var(--text-secondary)]">Computing equal-area statistics...</div>
            ) : polygonState.error ? (
              <div className="text-red-400">{polygonState.error}</div>
            ) : !polygonState.stats?.has_data ? (
              <div className="text-[var(--text-secondary)]">Data not available for this polygon.</div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Area</span>
                  <strong>{polygonState.stats.polygon_area_km2} km²</strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Mean LST</span>
                  <strong className="text-[#E4A46B]">
                    {polygonState.stats.mean_lst_c !== null ? `${polygonState.stats.mean_lst_c} °C` : "Data not available"}
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="text-[var(--text-secondary)]">Dominant Class</span>
                  <strong>{polygonState.stats.dominant_land_cover}</strong>
                </div>
                <div className="pt-1 space-y-0.5 text-[11px]">
                  {polygonState.stats.land_cover_breakdown?.map((r) => (
                    <div key={r.class_name} className="flex justify-between">
                      <span>{r.class_name}</span>
                      <span>{r.percent}%</span>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    const resp = await fetch(apiUrl("/api/reports/area.pdf"), {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(polygonState.stats),
                    });
                    if (!resp.ok) return;
                    const blob = await resp.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "Mysuru_Selected_Area_Report.pdf";
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="w-full mt-2 py-1.5 px-2.5 rounded-lg bg-[#A95732] hover:bg-[#8C4424] text-[#F5EBDD] font-semibold transition-colors"
                >
                  Download Selected Area PDF
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 8-Layer Selection Modal */}
      <LayerSelectorModal open={layerModalOpen} onClose={() => setLayerModalOpen(false)} />
    </div>
  );
}
