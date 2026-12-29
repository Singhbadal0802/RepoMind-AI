"use client";

type MetricType = "commits" | "contributors" | "issues" | "pullRequests";

const icons: Record<MetricType, React.ReactNode> = {
  commits: <><circle cx="12" cy="12" r="3" /><path d="M12 3v6M12 15v6" /></>,
  contributors: <><circle cx="9" cy="8" r="3" /><circle cx="17" cy="9" r="2" /><path d="M3 20c.5-4 3-6 6-6s5.5 2 6 6M15 14c3 0 5 1.5 5.5 4" /></>,
  issues: <><circle cx="12" cy="12" r="8" /><path d="M12 8v5M12 16h.01" /></>,
  pullRequests: <><circle cx="6" cy="5" r="2" /><circle cx="18" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M6 7v10c0 3 2 4 5 4h5M18 7v10" /></>,
};

export default function MetricCard({ label, value, detail, type }: { label: string; value: number | null; detail: string; type: MetricType }) {
  const display = value === null ? "—" : new Intl.NumberFormat("en", { notation: value >= 1000 ? "compact" : "standard" }).format(value);
  return (
    <article className="metric-card">
      <div className="metric-label">
        <svg className="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[type]}</svg>
        <span>{label}</span>
      </div>
      <strong>{display}</strong>
      <small>{detail}</small>
    </article>
  );
}
