import React from "react";
import { Download, FileBarChart2, FileSpreadsheet, FileText, Image } from "lucide-react";
import { apiUrl } from "../config/api";

const KIND_ICON = {
  geotiff: Download,
  geojson: Download,
  csv: FileSpreadsheet,
  chart: FileBarChart2,
  map: Image,
  pdf: FileText,
};

/**
 * Reusable download strip rendering only verified files/endpoints.
 * items: [{ label, href, kind ('geotiff'|'geojson'|'csv'|'chart'|'map'|'pdf'), meta }]
 */
export default function DownloadControls({ items = [] }) {
  if (!items || items.length === 0) {
    return (
      <div className="panel p-4 text-xs text-[var(--text-secondary)]">
        Downloads: Data not available
      </div>
    );
  }

  return (
    <div className="panel p-4 sm:p-5 space-y-3">
      <h2 className="text-sm font-bold tracking-tight">Downloads</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {items.map((item) => {
          const Icon = KIND_ICON[item.kind] || Download;
          return (
            <a
              key={`${item.label}-${item.href}`}
              href={apiUrl(item.href)}
              download
              className="group p-3 rounded-xl panel-alt hover:border-[#E4A46B] hover:bg-[#A95732]/15 transition-all flex items-center gap-3"
            >
              <div className="w-8 h-8 rounded-lg bg-[#A95732]/20 text-[#E4A46B] flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-semibold group-hover:text-[#E4A46B] truncate">
                  {item.label}
                </div>
                {item.meta && (
                  <div className="text-[11px] text-[var(--text-secondary)] truncate">{item.meta}</div>
                )}
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}
