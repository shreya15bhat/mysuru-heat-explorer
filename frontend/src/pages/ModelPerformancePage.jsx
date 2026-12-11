import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Award,
  BarChart3,
  CheckCircle2,
  Cpu,
  Database,
  Download,
  Layers,
  Map as MapIcon,
  Sliders,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import DownloadControls from "../components/DownloadControls";
import { apiUrl, parseJsonResponse } from "../config/api";
import ValidationMap from "../components/ValidationMap";
import { useProjectData } from "../context/DataContext";

const CLASS_META = [
  { id: "0", name: "Water", color: "#2563EB" },
  { id: "1", name: "Vegetation", color: "#16A34A" },
  { id: "2", name: "Built-up", color: "#DC2626" },
  { id: "3", name: "Bare Soil", color: "#EAB308" },
];

const PREDICTOR_INFO = {
  B2: "Blue optical reflectance (10 m)",
  B3: "Green optical reflectance (10 m)",
  B4: "Red optical reflectance (10 m)",
  B8: "Near-Infrared reflectance (10 m)",
  B11: "SWIR-1 reflectance (resampled to 10 m)",
  B12: "SWIR-2 reflectance (resampled to 10 m)",
  NDVI: "Normalized Difference Vegetation Index",
  NDBI: "Normalized Difference Built-up Index",
  NDWI: "Normalized Difference Water Index",
};

const TOOLTIP_STYLE = {
  backgroundColor: "#291C17",
  borderColor: "#A95732",
  color: "#F5EBDD",
  fontSize: "14px",
  borderRadius: "10px",
};

function SectionHeading({ icon: Icon, eyebrow, title, right }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[var(--border-panel)] pb-3.5">
      <div className="space-y-1">
        {eyebrow && (
          <div className="text-xs font-semibold uppercase tracking-wider text-[#E4A46B]">
            {eyebrow}
          </div>
        )}
        <h2 className="text-xl sm:text-2xl font-bold tracking-tight flex items-center gap-2.5">
          {Icon && <Icon className="w-5 h-5 text-[#E4A46B] shrink-0" />}
          <span>{title}</span>
        </h2>
      </div>
      {right}
    </div>
  );
}

function ConfusionMatrixTable({ matrix = [], labels = [], title }) {
  if (!matrix.length) {
    return <div className="text-sm text-[var(--text-secondary)]">Data not available</div>;
  }

  const maxOffDiag = Math.max(
    1,
    ...matrix.flatMap((row, ri) => row.map((v, ci) => (ri === ci ? 0 : v)))
  );

  return (
    <div className="panel-alt p-4 sm:p-5 space-y-3 overflow-x-auto">
      {title && <div className="text-sm font-bold text-[#E4A46B]">{title}</div>}
      <table className="w-full text-sm text-center border-collapse">
        <thead>
          <tr className="border-b border-[var(--border-panel)] text-[var(--text-secondary)]">
            <th className="py-2.5 px-3 text-left font-semibold">True \ Pred</th>
            {labels.map((lbl) => (
              <th key={lbl} className="py-2.5 px-3 font-semibold">
                {lbl}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-panel)]">
          {matrix.map((row, ri) => {
            const rowSum = row.reduce((a, b) => a + b, 0) || 1;
            return (
              <tr key={ri}>
                <td className="py-2.5 px-3 text-left font-semibold whitespace-nowrap">{labels[ri]}</td>
                {row.map((val, ci) => {
                  const isDiag = ri === ci;
                  const ratio = isDiag ? val / rowSum : val / maxOffDiag;
                  return (
                    <td
                      key={ci}
                      style={{
                        backgroundColor: isDiag
                          ? `rgba(169, 87, 50, ${(0.22 + 0.35 * ratio).toFixed(2)})`
                          : val > 0
                          ? `rgba(228, 164, 107, ${(0.08 + 0.18 * ratio).toFixed(2)})`
                          : "transparent",
                      }}
                      className={`py-2.5 px-3 font-mono rounded-sm ${
                        isDiag
                          ? "text-[#F5EBDD] font-bold"
                          : val > 0
                          ? "text-amber-200 font-semibold"
                          : "text-[var(--text-secondary)]"
                      }`}
                    >
                      {val}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ClassificationReportTable({ report, rowKeys, title }) {
  if (!report) {
    return <div className="text-sm text-[var(--text-secondary)]">Data not available</div>;
  }

  return (
    <div className="panel-alt p-4 sm:p-5 space-y-3 overflow-x-auto">
      {title && <div className="text-sm font-bold text-[#E4A46B]">{title}</div>}
      <table className="w-full text-sm text-left">
        <thead className="border-b border-[var(--border-panel)] text-[var(--text-secondary)]">
          <tr>
            <th className="py-2.5 pr-3 font-semibold">Class</th>
            <th className="py-2.5 pr-3 font-semibold">Precision</th>
            <th className="py-2.5 pr-3 font-semibold">Recall</th>
            <th className="py-2.5 pr-3 font-semibold">F1-Score</th>
            <th className="py-2.5 font-semibold text-right">Support</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--border-panel)]">
          {rowKeys.map((k) => {
            const row = report[k.key];
            if (!row) return null;
            const f1Pct = row["f1-score"] * 100;
            return (
              <tr key={k.key}>
                <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">{k.label}</td>
                <td className="py-2.5 pr-3">{(row.precision * 100).toFixed(2)}%</td>
                <td className="py-2.5 pr-3">{(row.recall * 100).toFixed(2)}%</td>
                <td className="py-2.5 pr-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-[#E4A46B] font-bold w-16">{f1Pct.toFixed(2)}%</span>
                    <div className="hidden sm:block flex-1 h-2 rounded-full bg-black/25 overflow-hidden min-w-[60px]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#A95732] to-[#E4A46B]"
                        style={{ width: `${Math.min(100, Math.max(4, f1Pct))}%` }}
                      />
                    </div>
                  </div>
                </td>
                <td className="py-2.5 text-right font-mono">{Math.round(row.support).toLocaleString()}</td>
              </tr>
            );
          })}
          {["macro avg", "weighted avg"].map((avgKey) => {
            const r = report[avgKey];
            if (!r) return null;
            return (
              <tr key={avgKey} className="bg-[var(--bg-panel)]/65 font-semibold">
                <td className="py-2.5 pr-3 capitalize">{avgKey}</td>
                <td className="py-2.5 pr-3">{(r.precision * 100).toFixed(2)}%</td>
                <td className="py-2.5 pr-3">{(r.recall * 100).toFixed(2)}%</td>
                <td className="py-2.5 pr-3 text-[#E4A46B] font-bold">{(r["f1-score"] * 100).toFixed(2)}%</td>
                <td className="py-2.5 text-right font-mono">{Math.round(r.support).toLocaleString()}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export default function ModelPerformancePage() {
  const { summary, boundary, loading } = useProjectData();
  const [indTab, setIndTab] = useState("183"); // "183" exact-case | "200" case-normalized
  const [valPoints, setValPoints] = useState([]);
  const [mapFilter, setMapFilter] = useState("all");

  useEffect(() => {
    fetch(apiUrl("/api/validation-points"))
      .then((r) => parseJsonResponse(r, "Validation points API"))
      .then((d) => {
        if (d?.points) setValPoints(d.points);
      })
      .catch(() => {});
  }, []);

  if (loading && !summary) {
    return (
      <div className="w-full px-3 sm:px-5 lg:px-7 py-8">
        <div className="panel p-8 text-base text-[var(--text-secondary)]">Loading model evaluation...</div>
      </div>
    );
  }

  const model = summary?.model;
  const ds = model?.training_dataset;
  const pt = model?.polygon_test;
  const iv = model?.independent_validation;
  const ivData = indTab === "183" ? iv?.headline_183 : iv?.case_normalized_200;

  const distChartData = (ds?.class_distribution || []).map((c, idx) => ({
    name: c.name,
    samples: c.samples,
    polygons: c.polygons,
    color: CLASS_META[idx]?.color || "#A95732",
  }));

  const fiChartData = [...(model?.feature_importances || [])].reverse();
  const maxImportance = Math.max(1, ...(model?.feature_importances || []).map((f) => f.importance));

  return (
    <div className="w-full px-3 sm:px-5 lg:px-7 py-5 space-y-6">
      {/* 1. Model Overview Hero Showcase */}
      <section
        className="panel relative overflow-hidden p-6 sm:p-8 space-y-6"
        style={{
          background:
            "radial-gradient(ellipse 65% 80% at 92% 10%, rgba(169,87,50,0.18) 0%, rgba(56,40,32,0) 70%), var(--bg-panel)",
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#A95732]/20 border border-[#E4A46B]/40 text-xs font-semibold text-[#E4A46B]">
              <Cpu className="w-3.5 h-3.5" />
              <span>Model Overview · 10 m Land-Cover Classification</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              XGBoost Model Performance
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              Multi-class supervised classifier mapping Water, Vegetation, Built-up, and Bare Soil across Mysuru using
              Sentinel-2 optical bands and spectral indices, separately benchmarked on holdout training polygons and
              district-wide stratified validation points.
            </p>
          </div>
        </div>

        {/* Visual At-a-Glance Hero Metric Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <div className="panel-alt p-4 sm:p-5 space-y-1.5 border-[#E4A46B]/30">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Polygon Test Accuracy
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#E4A46B]">
              {pt ? `${(pt.accuracy * 100).toFixed(2)}%` : "Data not available"}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              n = {pt?.n?.toLocaleString() || "2,427"} holdout pixels · Macro F1{" "}
              {pt ? `${(pt.macro_f1 * 100).toFixed(2)}%` : "—"}
            </div>
          </div>

          <div className="panel-alt p-4 sm:p-5 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Independent Validation
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold">
              {iv?.headline_183 ? `${(iv.headline_183.accuracy * 100).toFixed(2)}%` : "Data not available"}
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Exact-case (n = 183) ·{" "}
              {iv?.case_normalized_200 ? `${(iv.case_normalized_200.accuracy * 100).toFixed(2)}%` : "—"} across 200 pts
            </div>
          </div>

          <div className="panel-alt p-4 sm:p-5 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Predictor Features
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold text-[#E4A46B]">
              {model?.feature_columns?.length || 9} Optical
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              Sentinel-2 bands &amp; indices · Thermal LST excluded
            </div>
          </div>

          <div className="panel-alt p-4 sm:p-5 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Training Dataset
            </div>
            <div className="text-3xl sm:text-4xl font-extrabold">
              {ds?.total_samples?.toLocaleString() || "8,427"} px
            </div>
            <div className="text-xs text-[var(--text-secondary)]">
              {ds?.total_polygons || 689} polygons ({ds?.train_samples?.toLocaleString() || "6,000"} train /{" "}
              {ds?.test_samples?.toLocaleString() || "2,427"} test)
            </div>
          </div>
        </div>
      </section>

      {/* 2. Training Dataset, Hyperparameters & Predictor Features */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Training Dataset */}
          <div className="panel p-5 sm:p-6 space-y-4">
            <SectionHeading icon={Database} eyebrow="Data Composition" title="Training Dataset" />
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="p-3.5 rounded-xl panel-alt space-y-0.5">
                <div className="text-xs text-[var(--text-secondary)]">Algorithm</div>
                <div className="font-bold text-base">{model?.algorithm || "XGBClassifier"}</div>
              </div>
              <div className="p-3.5 rounded-xl panel-alt space-y-0.5">
                <div className="text-xs text-[var(--text-secondary)]">Target Classes</div>
                <div className="font-bold text-base text-[#E4A46B]">4 Land-Cover Types</div>
              </div>
              <div className="p-3.5 rounded-xl panel-alt space-y-0.5">
                <div className="text-xs text-[var(--text-secondary)]">Total Samples</div>
                <div className="font-bold text-base">{ds?.total_samples?.toLocaleString() || "8,427"} pixels</div>
                <div className="text-xs text-[var(--text-secondary)]">
                  {ds?.total_polygons || 689} populated polygons (IDs 0–689; #28 empty)
                </div>
              </div>
              <div className="p-3.5 rounded-xl panel-alt space-y-0.5">
                <div className="text-xs text-[var(--text-secondary)]">Train / Test Split</div>
                <div className="font-bold text-base">
                  {ds?.train_samples?.toLocaleString() || "6,000"} / {ds?.test_samples?.toLocaleString() || "2,427"}
                </div>
                <div className="text-xs text-[var(--text-secondary)]">{ds?.split_rule}</div>
              </div>
            </div>
          </div>

          {/* Hyperparameters */}
          <div className="panel p-5 sm:p-6 space-y-4 flex-1">
            <SectionHeading icon={Sliders} eyebrow="Model Configuration" title="Hyperparameters" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-sm">
              {model?.hyperparameters &&
                Object.entries(model.hyperparameters).map(([k, v]) => (
                  <div
                    key={k}
                    className="p-3 rounded-xl panel-alt flex items-center justify-between gap-2"
                  >
                    <span className="text-xs text-[var(--text-secondary)]">{k}</span>
                    <span className="font-mono font-bold text-[#E4A46B]">{String(v)}</span>
                  </div>
                ))}
            </div>
          </div>
        </div>

        {/* Predictor Features */}
        <div className="panel p-5 sm:p-6 lg:col-span-7 space-y-4">
          <SectionHeading
            icon={Layers}
            eyebrow="Input Variables"
            title="Predictor Features"
            right={
              <span className="text-xs px-3 py-1 rounded-full panel-alt font-semibold text-[#E4A46B]">
                9 Sentinel-2 Optical &amp; Spectral Features
              </span>
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {(model?.feature_columns || []).map((feat, idx) => {
              const imp = model?.feature_importances?.find((x) => x.feature === feat);
              const barPct = imp ? (imp.importance / maxImportance) * 100 : 0;
              return (
                <div key={feat} className="p-4 rounded-xl panel-alt space-y-2 flex flex-col justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-base text-[#E4A46B]">
                        {idx + 1}. {feat}
                      </span>
                      {imp && (
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#A95732]/25 text-[#F5EBDD]">
                          {imp.importance}%
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-[var(--text-secondary)] leading-snug">
                      {PREDICTOR_INFO[feat]}
                    </div>
                  </div>
                  {imp && (
                    <div className="h-1.5 rounded-full bg-black/30 overflow-hidden pt-0">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#A95732] to-[#E4A46B]"
                        style={{ width: `${Math.max(6, barPct)}%` }}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <div className="p-3.5 rounded-xl panel-alt text-xs sm:text-sm text-[var(--text-secondary)]">
            Thermal values (<code>LST_Celsius</code>) in the sample archive are stored strictly for downstream thermal
            correlation analysis and excluded from model training.
          </div>
        </div>
      </section>

      {/* 3. Class Distribution & Feature Importance Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Class Distribution */}
        <div className="panel p-5 sm:p-6 space-y-4">
          <SectionHeading
            icon={BarChart3}
            eyebrow="Sample Balance"
            title="Class Distribution"
            right={
              <span className="text-xs text-[var(--text-secondary)] font-semibold">
                {ds?.total_samples?.toLocaleString() || "8,427"} samples across {ds?.total_polygons || 689} polygons
              </span>
            }
          />
          <div className="h-72 lg:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distChartData} margin={{ top: 18, right: 16, left: 4, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
                <XAxis dataKey="name" tick={{ fill: "#D8C5AA", fontSize: 13 }} />
                <YAxis tick={{ fill: "#D8C5AA", fontSize: 13 }} />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  formatter={(val, _, props) => [
                    `${val.toLocaleString()} px (${props.payload.polygons} polygons)`,
                    "Samples",
                  ]}
                />
                <Bar dataKey="samples" radius={[6, 6, 0, 0]}>
                  {distChartData.map((d) => (
                    <Cell key={d.name} fill={d.color} />
                  ))}
                  <LabelList
                    dataKey="samples"
                    position="top"
                    formatter={(v) => v.toLocaleString()}
                    style={{ fill: "#F5EBDD", fontSize: 12, fontWeight: 600 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
            {distChartData.map((c) => (
              <div key={c.name} className="p-2.5 rounded-xl panel-alt flex items-center gap-2">
                <span className="w-3 h-3 rounded-sm shrink-0" style={{ backgroundColor: c.color }} />
                <div className="min-w-0">
                  <div className="font-bold truncate">{c.name}</div>
                  <div className="text-[var(--text-secondary)]">{c.polygons} polygons</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Feature Importance */}
        <div className="panel p-5 sm:p-6 space-y-4">
          <SectionHeading
            icon={Award}
            eyebrow="Split Contribution"
            title="Feature Importance"
            right={
              <a
                href={apiUrl("/api/charts/feature_importance.png")}
                download
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg panel-alt hover:border-[#E4A46B] text-xs font-semibold text-[#E4A46B]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Chart PNG</span>
              </a>
            }
          />
          <div className="h-72 lg:h-80 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fiChartData} layout="vertical" margin={{ top: 5, right: 42, left: 10, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
                <XAxis type="number" tick={{ fill: "#D8C5AA", fontSize: 13 }} unit="%" />
                <YAxis dataKey="feature" type="category" tick={{ fill: "#F5EBDD", fontSize: 13 }} width={58} />
                <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(val) => [`${val}%`, "Relative Importance"]} />
                <Bar dataKey="importance" fill="#A95732" radius={[0, 6, 6, 0]}>
                  <LabelList
                    dataKey="importance"
                    position="right"
                    formatter={(v) => `${v}%`}
                    style={{ fill: "#E4A46B", fontSize: 12, fontWeight: 700 }}
                  />
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="p-3 rounded-xl panel-alt text-xs sm:text-sm text-[var(--text-secondary)]">
            Top three predictors — <strong className="text-[#E4A46B]">NDBI (21.45%)</strong>,{" "}
            <strong className="text-[#E4A46B]">NDVI (19.43%)</strong>, and{" "}
            <strong className="text-[#E4A46B]">B11 SWIR-1 (18.86%)</strong> — drive 59.74% of cumulative tree gain.
          </div>
        </div>
      </section>

      {/* 4. Model Evaluation (Polygon-Based Holdout Test Split) */}
      <section className="panel p-5 sm:p-6 space-y-5">
        <SectionHeading
          icon={CheckCircle2}
          eyebrow="Evaluation Set 1 — Polygon-Based Test Split"
          title="Model Evaluation"
          right={
            <span className="text-xs px-3 py-1 rounded-full panel-alt font-semibold text-[#E4A46B]">
              Holdout Split (n = {pt?.n?.toLocaleString() || "2,427"} pixels)
            </span>
          }
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">Overall Accuracy</div>
            <div className="text-3xl font-extrabold text-[#E4A46B]">
              {pt ? `${(pt.accuracy * 100).toFixed(2)}%` : "Data not available"}
            </div>
          </div>
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">Macro F1-Score</div>
            <div className="text-3xl font-extrabold">
              {pt ? `${(pt.macro_f1 * 100).toFixed(2)}%` : "Data not available"}
            </div>
          </div>
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">Cohen&apos;s Kappa</div>
            <div className="text-3xl font-extrabold">{pt ? pt.kappa.toFixed(4) : "Data not available"}</div>
          </div>
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">Evaluated Samples</div>
            <div className="text-3xl font-extrabold">{pt?.n?.toLocaleString() || "2,427"} px</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ConfusionMatrixTable
            title="Confusion Matrix (Polygon Test, n = 2,427)"
            matrix={pt?.confusion_matrix || []}
            labels={CLASS_META.map((c) => c.name)}
          />
          <ClassificationReportTable
            title="Per-Class Precision, Recall and F1-Score"
            report={pt?.classification_report}
            rowKeys={CLASS_META.map((c) => ({ key: c.id, label: c.name }))}
          />
        </div>
      </section>

      {/* 5. Independent Validation & Spatial Validation Map */}
      <section className="panel p-5 sm:p-6 space-y-5">
        <SectionHeading
          icon={MapIcon}
          eyebrow="Evaluation Set 2 — District-Wide Stratified Reference Points"
          title="Independent Validation"
          right={
            <div className="panel-alt p-1 flex items-center gap-1 text-xs">
              <button
                type="button"
                onClick={() => setIndTab("183")}
                className={`px-3.5 py-2 rounded-lg font-semibold transition-colors ${
                  indTab === "183"
                    ? "bg-[#A95732] text-[#F5EBDD]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Exact-Case Headline (n = 183)
              </button>
              <button
                type="button"
                onClick={() => setIndTab("200")}
                className={`px-3.5 py-2 rounded-lg font-semibold transition-colors ${
                  indTab === "200"
                    ? "bg-[#A95732] text-[#F5EBDD]"
                    : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                Case-Normalised (n = 200)
              </button>
            </div>
          }
        />

        {/* Reconciliation Note */}
        <div className="rounded-xl px-4 py-3.5 text-xs sm:text-sm bg-amber-950/60 border border-amber-500/45 text-amber-100 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div>
              <strong>Exact-Case (183) vs Case-Normalised (200) Reconciliation:</strong> {iv?.excluded_note}
            </div>
            <div className="text-amber-200/90">{iv?.difference_explanation}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">
              Accuracy ({indTab === "183" ? "183 Exact-Case" : "200 Case-Normalised"})
            </div>
            <div className="text-3xl font-extrabold text-[#E4A46B]">
              {ivData ? `${(ivData.accuracy * 100).toFixed(2)}%` : "Data not available"}
            </div>
          </div>
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">Macro F1-Score</div>
            <div className="text-3xl font-extrabold">
              {ivData ? `${(ivData.macro_f1 * 100).toFixed(2)}%` : "Data not available"}
            </div>
          </div>
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">Cohen&apos;s Kappa</div>
            <div className="text-3xl font-extrabold">{ivData ? ivData.kappa.toFixed(3) : "Data not available"}</div>
          </div>
          <div className="p-4 sm:p-5 rounded-xl panel-alt space-y-1">
            <div className="text-xs text-[var(--text-secondary)]">Validation Points Evaluated</div>
            <div className="text-3xl font-extrabold">{ivData?.n || indTab} pts</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <ConfusionMatrixTable
            title={`Confusion Matrix (Independent Validation, n = ${ivData?.n || indTab})`}
            matrix={ivData?.confusion_matrix || []}
            labels={ivData?.labels || CLASS_META.map((c) => c.name)}
          />
          <ClassificationReportTable
            title={`Per-Class Precision, Recall and F1-Score (n = ${ivData?.n || indTab})`}
            report={ivData?.classification_report}
            rowKeys={CLASS_META.map((c) => ({ key: c.name, label: c.name }))}
          />
        </div>

        {/* Spatial Validation Map */}
        <div className="pt-2 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold flex items-center gap-2">
                <MapIcon className="w-5 h-5 text-[#E4A46B]" />
                <span>Spatial Validation Map</span>
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                Geographic distribution of independent ground-reference points across Mysuru — click any marker for
                mapped vs reference class details.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: "all", label: `All (${valPoints.length || 200})` },
                { id: "exact", label: "Exact-Case (183)" },
                { id: "excluded", label: "Excluded Lowercase (17)" },
              ].map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setMapFilter(f.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-colors ${
                    mapFilter === f.id
                      ? "bg-[#A95732] text-[#F5EBDD]"
                      : "panel-alt text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <ValidationMap boundary={boundary} points={valPoints} filterMode={mapFilter} />
        </div>
      </section>

      <DownloadControls
        items={[
          {
            label: "Download Model Evaluation Summary (JSON)",
            href: "/api/downloads/file/Model_V3_Evaluation_Summary.json",
            kind: "csv",
            meta: "Polygon test (n = 2,427) & Independent validation (183 vs 200)",
          },
          {
            label: "Download Training Samples CSV",
            href: "/api/downloads/file/Training_Samples_V3.csv",
            kind: "csv",
            meta: "8,427 samples (689 populated polygons)",
          },
          {
            label: "Download Validation Points CSV",
            href: "/api/downloads/file/Validation_Points_V3_Labelled.csv",
            kind: "csv",
            meta: "200 stratified points (183 exact-case + 17 lowercase)",
          },
          {
            label: "Export Feature Importance PNG",
            href: "/api/charts/feature_importance.png",
            kind: "chart",
            meta: "9 predictors (LST excluded)",
          },
        ]}
      />
    </div>
  );
}
