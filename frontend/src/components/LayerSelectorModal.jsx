import React from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";

export const SELECTABLE_LAYERS = [
  {
    id: "satellite",
    title: "Sentinel-2 Satellite Image",
    meta: "10 m · True Colour (B4, B3, B2)",
    swatch: "linear-gradient(135deg, #2d4a36 0%, #6c5b43 55%, #3d5d73 100%)",
  },
  {
    id: "landcover",
    title: "XGBoost Land-Cover Classification",
    meta: "10 m · 4 Classes (V3)",
    swatch: "linear-gradient(135deg, #2563EB 0%, #16A34A 35%, #DC2626 70%, #EAB308 100%)",
  },
  {
    id: "lst",
    title: "Land Surface Temperature",
    meta: "30 m delivered (~100 m native) · °C",
    swatch: "linear-gradient(135deg, #2563EB 0%, #FACC15 52%, #DC2626 100%)",
  },
  {
    id: "zones",
    title: "Urban and Rural Zones",
    meta: "30 m · Approximate Reconstruction — Display Only",
    swatch: "linear-gradient(135deg, #DC2626 0%, #38BDF8 100%)",
  },
  {
    id: "ndvi",
    title: "NDVI",
    meta: "10 m · Normalized Difference Vegetation Index",
    swatch: "linear-gradient(135deg, #784421 0%, #EAB308 40%, #16A34A 100%)",
  },
  {
    id: "ndbi",
    title: "NDBI",
    meta: "10 m · Normalized Difference Built-up Index",
    swatch: "linear-gradient(135deg, #2563EB 0%, #F5F5F4 50%, #DC2626 100%)",
  },
  {
    id: "ndwi",
    title: "NDWI",
    meta: "10 m · Normalized Difference Water Index",
    swatch: "linear-gradient(135deg, #8B5A2B 0%, #F5F5F4 50%, #2563EB 100%)",
  },
  {
    id: "suhi",
    title: "SUHI Analysis",
    meta: "Final Tables & Distance Analysis (CSV)",
    swatch: "linear-gradient(135deg, #A95732 0%, #E4A46B 100%)",
  },
];

export default function LayerSelectorModal({ open, onClose }) {
  const navigate = useNavigate();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="select-layers-heading"
      onClick={onClose}
    >
      <div
        className="panel w-full max-w-2xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4">
          <h2 id="select-layers-heading" className="text-lg font-bold">
            Select Layers
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close layer selection"
            className="p-1.5 rounded-lg hover:bg-[#A95732]/20 text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {SELECTABLE_LAYERS.map((layer) => (
            <button
              key={layer.id}
              type="button"
              onClick={() => {
                onClose();
                navigate(`/map/layer/${layer.id}`);
              }}
              className="group text-left p-3.5 rounded-xl panel-alt hover:border-[#E4A46B] hover:bg-[#A95732]/15 transition-all flex items-center gap-3.5"
            >
              <span
                className="w-10 h-10 rounded-lg border border-white/15 shrink-0 shadow-sm"
                style={{ background: layer.swatch }}
              />
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold group-hover:text-[#E4A46B] transition-colors leading-snug">
                  {layer.title}
                </div>
                <div className="text-xs text-[var(--text-secondary)] truncate mt-0.5">
                  {layer.meta}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
