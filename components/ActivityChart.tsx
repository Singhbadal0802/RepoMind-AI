"use client";

export default function ActivityChart({ activity }: { activity: Array<{ date: string; commits: number }> }) {
  const width = 900;
  const height = 280;
  const padding = { top: 18, right: 18, bottom: 38, left: 42 };
  const values = activity.map((item) => item.commits);
  const max = Math.max(...values, 1);
  const chartWidth = width - padding.left - padding.right;
  const chartHeight = height - padding.top - padding.bottom;
  const points = activity.map((item, index) => {
    const x = padding.left + (activity.length <= 1 ? 0 : index * chartWidth / (activity.length - 1));
    const y = padding.top + chartHeight - (item.commits / max) * chartHeight;
    return { x, y };
  });
  const line = points.map((point, index) => `${index ? "L" : "M"} ${point.x} ${point.y}`).join(" ");
  const area = points.length ? `${line} L ${points[points.length - 1].x} ${padding.top + chartHeight} L ${points[0].x} ${padding.top + chartHeight} Z` : "";

  return (
    <div className="chart-wrap">
      {activity.length ? (
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Repository weekly commit activity chart">
          <defs>
            <linearGradient id="activityFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563eb" stopOpacity=".28" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
            const y = padding.top + chartHeight * tick;
            return <line key={tick} x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="#e2e8f0" strokeDasharray="4 4" />;
          })}
          {area && <path d={area} fill="url(#activityFill)" />}
          {line && <path d={line} fill="none" stroke="#2563eb" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />}
          {activity.map((item, index) => index % Math.max(1, Math.floor(activity.length / 6)) === 0 && (
            <text key={item.date} x={points[index].x} y={height - 10} textAnchor="middle" fill="#64748b" fontSize="11">{item.date.slice(5)}</text>
          ))}
          <text x={padding.left} y={12} fill="#64748b" fontSize="11">Weekly commits</text>
        </svg>
      ) : <div className="chart-empty">No activity data is currently available.</div>}
    </div>
  );
}
