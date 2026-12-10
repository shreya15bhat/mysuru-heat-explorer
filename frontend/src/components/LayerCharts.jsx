import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const TOOLTIP_STYLE = {
  backgroundColor: "#291C17",
  borderColor: "#A95732",
  color: "#F5EBDD",
  fontSize: "12px",
  borderRadius: "8px",
};

export function LandCoverDonutChart({ classes = [] }) {
  if (!classes.length) return <div className="text-xs text-[var(--text-secondary)]">Data not available</div>;
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={classes}
            dataKey="percent"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={88}
            paddingAngle={2}
          >
            {classes.map((c) => (
              <Cell key={c.name} fill={c.color} stroke="#291C17" strokeWidth={1.5} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(val, name, props) => [`${val}% (${props.payload.area_km2} km²)`, name]}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}

export function ClasswiseLstChart({ rows = [] }) {
  if (!rows.length) return <div className="text-xs text-[var(--text-secondary)]">Data not available</div>;
  const classes = ["Water", "Vegetation", "Built-up", "Bare Soil"];
  const data = classes.map((cls) => {
    const allRow = rows.find((r) => r.Cells === "All cells" && r.Class === cls);
    const uniRow = rows.find((r) => r.Cells === "Uniform cells" && r.Class === cls);
    return {
      name: cls,
      "All cells (°C)": allRow ? allRow["Mean LST (°C)"] : null,
      "Uniform cells (°C)": uniRow ? uniRow["Mean LST (°C)"] : null,
    };
  });

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
          <XAxis dataKey="name" tick={{ fill: "#D8C5AA", fontSize: 12 }} />
          <YAxis domain={[25, 50]} tick={{ fill: "#D8C5AA", fontSize: 12 }} unit="°" />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="All cells (°C)" fill="#A95732" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Uniform cells (°C)" fill="#E4A46B" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function LstHistogramChart({ histogram = [] }) {
  if (!histogram.length) return <div className="text-xs text-[var(--text-secondary)]">Data not available</div>;
  const data = histogram.map((h) => ({
    bin: `${h.bin_start}°`,
    percent: Number(h.percent.toFixed(2)),
    pixels: h.pixels,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
          <XAxis dataKey="bin" tick={{ fill: "#D8C5AA", fontSize: 10 }} interval={2} />
          <YAxis tick={{ fill: "#D8C5AA", fontSize: 11 }} unit="%" />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            formatter={(val, _, props) => [`${val}% (${props.payload.pixels.toLocaleString()} px)`, "Share"]}
          />
          <Bar dataKey="percent" fill="#E4A46B" radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SpectralHistogramChart({ histogram = [], barColor = "#16A34A", indexName = "Index" }) {
  if (!histogram.length) return <div className="text-xs text-[var(--text-secondary)]">Data not available</div>;
  const data = histogram.map((h) => ({
    bin: h.bin_start.toFixed(2),
    percent: Number(h.percent.toFixed(2)),
    pixels: h.pixels,
    range: h.label,
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
          <XAxis dataKey="bin" tick={{ fill: "#D8C5AA", fontSize: 10 }} interval={3} />
          <YAxis tick={{ fill: "#D8C5AA", fontSize: 11 }} unit="%" />
          <Tooltip
            contentStyle={TOOLTIP_STYLE}
            labelFormatter={(_, payload) => payload?.[0]?.payload?.range || indexName}
            formatter={(val, _, props) => [`${val}% (${props.payload.pixels.toLocaleString()} px)`, indexName]}
          />
          <Bar dataKey="percent" fill={barColor} radius={[3, 3, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SuhiComparisonChart({ rows = [] }) {
  if (!rows.length) return <div className="text-xs text-[var(--text-secondary)]">Data not available</div>;
  const data = rows.map((r) => ({
    group: r.Cells,
    "Urban Mean LST (°C)": r["Urban mean LST (°C)"],
    "Rural Mean LST (°C)": r["Rural mean LST (°C)"],
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
          <XAxis dataKey="group" tick={{ fill: "#D8C5AA", fontSize: 12 }} />
          <YAxis domain={[35, 48]} tick={{ fill: "#D8C5AA", fontSize: 12 }} unit="°" />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar dataKey="Urban Mean LST (°C)" fill="#DC2626" radius={[4, 4, 0, 0]} />
          <Bar dataKey="Rural Mean LST (°C)" fill="#E4A46B" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RuralDistanceChart({ rows = [] }) {
  if (!rows.length) return <div className="text-xs text-[var(--text-secondary)]">Data not available</div>;
  const data = rows.map((r) => ({
    label: `${r.Distance} · ${r["Land cover"]}`,
    "Mean LST (°C)": r["Mean LST (°C)"],
    "Mean elevation (m)": r["Mean elevation (m)"],
    fill: r["Land cover"] === "Vegetation" ? "#16A34A" : "#EAB308",
  }));

  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(216,197,170,0.16)" />
          <XAxis dataKey="label" tick={{ fill: "#D8C5AA", fontSize: 11 }} />
          <YAxis domain={[38, 49]} tick={{ fill: "#D8C5AA", fontSize: 12 }} unit="°" />
          <Tooltip contentStyle={TOOLTIP_STYLE} />
          <Bar dataKey="Mean LST (°C)" radius={[4, 4, 0, 0]}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.fill} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
