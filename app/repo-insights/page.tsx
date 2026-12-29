"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";

const ActivityChart = dynamic(() => import("@/components/ActivityChart"), {
  ssr: false,
  loading: () => <div className="chart-empty">Loading activity chart…</div>,
});
const MetricCard = dynamic(() => import("@/components/MetricCard"), { ssr: false, loading: () => <div className="metric-card skeleton-card" /> });
const RepoFact = dynamic(() => import("@/components/RepoFact"), { ssr: false, loading: () => <div className="repo-fact-skeleton" /> });
import LazyMount from "@/components/LazyMount";

type Insights = {
  repository: {
    name: string; fullName: string; description: string | null; htmlUrl: string; defaultBranch: string;
    language: string | null; pushedAt: string; stars: number; forks: number; watchers: number;
  };
  metrics: { commits: number | null; contributors: number; issues: number; pullRequests: number };
  activity: Array<{ date: string; commits: number }>;
};

function compact(value: number | null) {
  if (value === null) return "—";
  return new Intl.NumberFormat("en", { notation: value >= 1000 ? "compact" : "standard" }).format(value);
}

export default function RepoInsightsPage() {
  const [url, setUrl] = useState("");
  const [data, setData] = useState<Insights | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [needsUrl, setNeedsUrl] = useState(false);

  const loadRepository = useCallback(async (repositoryUrl: string) => {
    if (!repositoryUrl.trim()) return;
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/repo-insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: repositoryUrl }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load repository insights.");
      setData(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to load repository insights.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const storedUrl = localStorage.getItem("repomind.repositoryUrl")?.trim() ?? "";
    if (storedUrl) {
      setUrl(storedUrl);
      setNeedsUrl(false);
      void loadRepository(storedUrl);
    } else {
      setNeedsUrl(true);
    }
  }, [loadRepository]);

  async function load(event: FormEvent) {
    event.preventDefault();
    localStorage.setItem("repomind.repositoryUrl", url);
    setNeedsUrl(false);
    await loadRepository(url);
  }

  const cards = data ? [
    ["Commits", data.metrics.commits, "Repository history", "commits"],
    ["Contributors", data.metrics.contributors, "People who contributed", "contributors"],
    ["Issues", data.metrics.issues, "Issues across repository", "issues"],
    ["Pull requests", data.metrics.pullRequests, "Open and closed pull requests", "pullRequests"],
  ] as const : [];

  return (
    <main className="insights-page">
      <header className="topbar">
        <Link className="brand" href="/">RepoMind <span>AI</span></Link>
        <nav><Link href="/">Explorer</Link><Link className="active" href="/repo-insights">Insights</Link><Link href="/diagrams">Diagrams</Link></nav>
      </header>
      <div className="insights-content">
        <div className="page-heading">
          <p className="eyebrow">Repository analytics</p>
          <h1>Repository insights dashboard</h1>
          <p>Understand repository scale, community, and recent development activity.</p>
        </div>
        {needsUrl && (
          <form className="insights-search" onSubmit={load}>
            <label htmlFor="insights-url">GitHub repository URL</label>
            <div>
              <input id="insights-url" value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://github.com/owner/repository" required />
              <button disabled={loading}>{loading ? "Loading…" : "Load insights"}</button>
            </div>
          </form>
        )}
        {error && <div className="alert" role="alert">{error}</div>}
        {data && (
          <>
            <section className="repository-summary">
              <div>
                <h2>{data.repository.fullName}</h2>
                <p>{data.repository.description || "No repository description provided."}</p>
              </div>
              <a href={data.repository.htmlUrl} target="_blank" rel="noreferrer">Open repository ↗</a>
            </section>
            <section className="metrics-grid" aria-label="Repository metrics">
              {cards.map(([label, value, detail, icon]) => (
                <LazyMount key={label} className="lazy-card" placeholder={<div className="metric-card skeleton-card" />}>
                  <MetricCard label={label} value={typeof value === "number" ? value : null} detail={detail} type={icon} />
                </LazyMount>
              ))}
            </section>
            <section className="activity-section">
              <div className="section-heading">
                <div><h2>Activity trend</h2><p>Weekly commits over the latest available period</p></div>
                <span>{data.activity.reduce((sum, item) => sum + item.commits, 0)} commits in chart</span>
              </div>
              <LazyMount placeholder={<div className="chart-empty">Loading activity trend…</div>}>
                <ActivityChart activity={data.activity} />
              </LazyMount>
            </section>
            <section className="repo-facts">
              {[
                ["language", "Primary language", data.repository.language || "Not specified"],
                ["branch", "Default branch", data.repository.defaultBranch],
                ["star", "Stars", compact(data.repository.stars)],
                ["fork", "Forks", compact(data.repository.forks)],
                ["watcher", "Watchers", compact(data.repository.watchers)],
                ["push", "Last push", new Date(data.repository.pushedAt).toLocaleDateString()],
              ].map(([type, label, value]) => (
                <LazyMount key={label} className="repo-fact-slot" placeholder={<div className="repo-fact-skeleton" />}>
                  <RepoFact label={label} value={value} type={type as "language" | "branch" | "star" | "fork" | "watcher" | "push"} />
                </LazyMount>
              ))}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
