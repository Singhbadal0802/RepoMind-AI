"use client";

type FactType = "star" | "fork" | "watcher" | "language" | "branch" | "push";

const icons: Record<FactType, React.ReactNode> = {
  star: <path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9z" />,
  fork: <><circle cx="6" cy="5" r="2" /><circle cx="18" cy="5" r="2" /><circle cx="12" cy="19" r="2" /><path d="M6 7v3c0 3 6 3 6 6v1M18 7v3c0 2-2 3-4 4" /></>,
  watcher: <><path d="M3 12s3-5 9-5 9 5 9 5-3 5-9 5-9-5-9-5z" /><circle cx="12" cy="12" r="2" /></>,
  language: <><path d="M8 9l-4 3 4 3M16 9l4 3-4 3M14 5l-4 14" /></>,
  branch: <><circle cx="6" cy="5" r="2" /><circle cx="18" cy="19" r="2" /><circle cx="18" cy="5" r="2" /><path d="M6 7v12M18 7v10M6 10c0 4 12 3 12 7" /></>,
  push: <><path d="M12 20V5M7 10l5-5 5 5" /><path d="M5 20h14" /></>,
};

export default function RepoFact({ label, value, type }: { label: string; value: string; type: FactType }) {
  return (
    <div>
      <span>
        <svg className="metric-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{icons[type]}</svg>
        {label}
      </span>
      <strong>{value}</strong>
    </div>
  );
}
