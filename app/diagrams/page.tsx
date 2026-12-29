"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";

const MermaidDiagram = dynamic(() => import("@/components/MermaidDiagram"), {
  ssr: false,
  loading: () => <p className="muted diagram-rendering">Loading diagram renderer…</p>,
});

const diagramTabs = [
  { id: "architecture", label: "Architecture" },
  { id: "er", label: "ER diagram" },
  { id: "dfd-0", label: "DFD Level 0" },
  { id: "dfd-1", label: "DFD Level 1" },
  { id: "dfd-2", label: "DFD Level 2" },
  { id: "dfd-3", label: "DFD Level 3" },
] as const;

type DiagramType = (typeof diagramTabs)[number]["id"];
type GeneratedDiagram = { diagram: string; sources: string[] };
type Repository = { owner: string; name: string };

export default function DiagramsPage() {
  const [repositoryUrl, setRepositoryUrl] = useState("");
  const [repository, setRepository] = useState<Repository | null>(null);
  const [activeType, setActiveType] = useState<DiagramType>("architecture");
  const [diagrams, setDiagrams] = useState<Partial<Record<DiagramType, GeneratedDiagram>>>({});
  const [loadingType, setLoadingType] = useState<DiagramType | null>(null);
  const [error, setError] = useState("");

  const generateDiagram = useCallback(async (type: DiagramType, url: string) => {
    setLoadingType(type);
    setError("");
    try {
      const response = await fetch("/api/diagrams", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, type }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to generate this diagram.");
      setRepository(result.repository);
      setDiagrams((current) => ({
        ...current,
        [type]: { diagram: result.diagram, sources: result.sources },
      }));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to generate this diagram.");
    } finally {
      setLoadingType(null);
    }
  }, []);

  useEffect(() => {
    const storedUrl = localStorage.getItem("repomind.repositoryUrl")?.trim() ?? "";
    if (storedUrl) {
      setRepositoryUrl(storedUrl);
      void generateDiagram("architecture", storedUrl);
    }
  }, [generateDiagram]);

  function selectDiagram(type: DiagramType) {
    setActiveType(type);
    if (!diagrams[type] && !loadingType && repositoryUrl.trim()) {
      void generateDiagram(type, repositoryUrl);
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    const url = repositoryUrl.trim();
    if (!url) return;
    localStorage.setItem("repomind.repositoryUrl", url);
    setDiagrams({});
    setRepository(null);
    void generateDiagram(activeType, url);
  }

  const activeDiagram = diagrams[activeType];

  return (
    <main className="diagrams-page">
      <header className="topbar">
        <Link className="brand" href="/">RepoMind <span>AI</span></Link>
        <nav>
          <Link href="/">Explorer</Link>
          <Link href="/repo-insights">Insights</Link>
          <Link className="active" href="/diagrams">Diagrams</Link>
        </nav>
      </header>
      <div className="diagrams-content">
        <div className="page-heading">
          <p className="eyebrow">AI-generated repository maps</p>
          <h1>Explore repository diagrams</h1>
          <p>Generate architecture, data-model, and progressively detailed data-flow diagrams from repository files.</p>
        </div>

        <form className="insights-search" onSubmit={submit}>
          <label htmlFor="diagram-repository-url">GitHub repository URL</label>
          <div>
            <input
              id="diagram-repository-url"
              value={repositoryUrl}
              onChange={(event) => setRepositoryUrl(event.target.value)}
              placeholder="https://github.com/owner/repository"
              required
            />
            <button disabled={Boolean(loadingType)} aria-busy={Boolean(loadingType)}>
              {loadingType ? (
                <span className="button-loading-content"><span className="button-spinner" aria-hidden="true" />Generating…</span>
              ) : `Generate ${diagramTabs.find((tab) => tab.id === activeType)?.label}`}
            </button>
          </div>
        </form>

        {repository && <p className="diagram-repository">Diagrams for <strong>{repository.owner}/{repository.name}</strong></p>}
        {error && <div className="alert" role="alert">{error}</div>}

        <section className="diagram-panel" aria-label="Repository diagrams">
          <div className="diagram-tabs" role="tablist" aria-label="Diagram type">
            {diagramTabs.map((tab) => (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                className={`diagram-tab ${activeType === tab.id ? "active" : ""}`}
                type="button"
                role="tab"
                aria-selected={activeType === tab.id}
                aria-controls="diagram-content"
                disabled={Boolean(loadingType)}
                onClick={() => selectDiagram(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div
            id="diagram-content"
            className="diagram-content"
            role="tabpanel"
            aria-labelledby={`tab-${activeType}`}
          >
            <div className="diagram-title">
              <div>
                <h2>{diagramTabs.find((tab) => tab.id === activeType)?.label}</h2>
                <p>
                  {activeType === "er"
                    ? "An empty ER diagram means no persistent entities were identified in the available evidence."
                    : "Generated from repository source and documentation files."}
                </p>
              </div>
              {activeDiagram && (
                <button type="button" className="secondary" disabled={Boolean(loadingType)} aria-busy={loadingType === activeType} onClick={() => void generateDiagram(activeType, repositoryUrl)}>
                  {loadingType === activeType ? (
                    <span className="button-loading-content"><span className="button-spinner" aria-hidden="true" />Regenerating…</span>
                  ) : "Regenerate"}
                </button>
              )}
            </div>
            {loadingType === activeType ? (
              <p className="muted diagram-placeholder" role="status">Reading repository evidence and generating the diagram…</p>
            ) : activeDiagram ? (
              <>
                <MermaidDiagram source={activeDiagram.diagram} />
                <details className="diagram-sources">
                  <summary>Evidence files ({activeDiagram.sources.length})</summary>
                  <ul>{activeDiagram.sources.map((source) => <li key={source}><code>{source}</code></li>)}</ul>
                </details>
                <details className="diagram-source-code">
                  <summary>View Mermaid source</summary>
                  <pre><code>{activeDiagram.diagram}</code></pre>
                </details>
              </>
            ) : (
              <p className="muted diagram-placeholder">
                {loadingType ? "Generating diagram…" : "Select a diagram tab to generate it from the repository."}
              </p>
            )}
          </div>
        </section>
        <p className="diagram-disclaimer">Diagrams are inferred by an AI model from the selected files. Review the listed evidence before relying on them as authoritative documentation.</p>
      </div>
    </main>
  );
}
