import React from "react";

export default function Footer() {
  return (
    <footer className="border-t border-[var(--border-panel)] mt-10 py-6 px-4 sm:px-6 text-xs text-[var(--text-secondary)]">
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row justify-between gap-3">
        <div>
          <span className="font-semibold text-[var(--text-primary)]">Mysuru Heat Explorer</span>{" "}
          — Thermal-Optical Remote Sensing for Urban Heat Island Identification using XGBoost (March–May 2024).
        </div>
        <div className="sm:text-right">
          Note: LST measures daytime land surface temperature, not air temperature. Landsat thermal ST_B10 native resolution is ~100 m (delivered at 30 m).
        </div>
      </div>
    </footer>
  );
}
