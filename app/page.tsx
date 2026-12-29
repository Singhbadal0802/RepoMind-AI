"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";

const CodeViewer = dynamic(() => import("@/components/CodeViewer"), {
  ssr: false,
  loading: () => <p className="muted code-loading">Loading code viewer…</p>,
});

type Repository = { owner: string; name: string; defaultBranch: string; description: string | null; htmlUrl: string };
type TreeEntry = { path: string; type: "blob" | "tree"; size?: number };
type ChatEntry = { role: "user" | "assistant"; content: string; sources?: Array<{ path: string }> };
type TreeNode = { name: string; path: string; type: "folder" | "file"; children: TreeNode[] };

function fileIcon(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  if (["ts", "tsx"].includes(extension ?? "")) return "TS";
  if (["js", "jsx"].includes(extension ?? "")) return "JS";
  if (extension === "css") return "#";
  if (extension === "json") return "JSON";
  if (extension === "md") return "M";
  if (extension === "html") return "<>";
  return "·";
}

function fileIconClass(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  if (["ts", "tsx"].includes(extension ?? "")) return "ts";
  if (["js", "jsx"].includes(extension ?? "")) return "js";
  if (extension === "css") return "css";
  if (extension === "json") return "json";
  if (extension === "md") return "md";
  if (extension === "html") return "html";
  return "text";
}

function languageForPath(path: string) {
  const extension = path.split(".").pop()?.toLowerCase();
  const languages: Record<string, string> = {
    ts: "typescript", tsx: "tsx", js: "javascript", jsx: "jsx", css: "css", html: "html",
    json: "json", md: "markdown", py: "python", rb: "ruby", go: "go", rs: "rust",
    java: "java", cs: "csharp", cpp: "cpp", c: "c", sh: "bash", yml: "yaml", yaml: "yaml",
  };
  return languages[extension ?? ""] || "text";
}

function buildTree(entries: TreeEntry[]) {
  const root: TreeNode[] = [];
  for (const entry of entries) {
    if (entry.type !== "blob") continue;
    const segments = entry.path.split("/").filter(Boolean);
    let nodes = root;
    let path = "";
    segments.forEach((segment, index) => {
      path = path ? `${path}/${segment}` : segment;
      const isFile = index === segments.length - 1;
      let node = nodes.find((candidate) => candidate.name === segment);
      if (!node) {
        node = { name: segment, path, type: isFile ? "file" : "folder", children: [] };
        nodes.push(node);
      }
      nodes = node.children;
    });
  }
  const sortNodes = (nodes: TreeNode[]) => {
    nodes.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "folder" ? -1 : 1));
    nodes.forEach((node) => sortNodes(node.children));
  };
  sortNodes(root);
  return root;
}

function TreeView({
  nodes, depth = 0, expanded, toggleFolder, selectedPath, openFile, filterActive,
}: {
  nodes: TreeNode[]; depth?: number; expanded: Set<string>; toggleFolder: (path: string) => void;
  selectedPath: string; openFile: (path: string) => void; filterActive: boolean;
}) {
  return (
    <>
      {nodes.map((node) => {
        const isExpanded = filterActive || expanded.has(node.path);
        return (
          <div key={node.path}>
            {node.type === "folder" ? (
              <>
                <button
                  className="tree-row folder-row"
                  style={{ paddingLeft: 8 + depth * 14 }}
                  onClick={() => toggleFolder(node.path)}
                  aria-expanded={isExpanded}
                >
                  <span className={`chevron ${isExpanded ? "open" : ""}`}>›</span>
                  <span className="folder-icon">{isExpanded ? "📂" : "📁"}</span>
                  <span className="node-name">{node.name}</span>
                </button>
                {isExpanded && <TreeView nodes={node.children} depth={depth + 1} expanded={expanded} toggleFolder={toggleFolder} selectedPath={selectedPath} openFile={openFile} filterActive={filterActive} />}
              </>
            ) : (
              <button
                className={`tree-row file-row ${selectedPath === node.path ? "active" : ""}`}
                style={{ paddingLeft: 22 + depth * 14 }}
                onClick={() => openFile(node.path)}
              >
                <span className={`file-icon file-icon-${fileIconClass(node.path)}`}>{fileIcon(node.path)}</span>
                <span className="node-name">{node.name}</span>
              </button>
            )}
          </div>
        );
      })}
    </>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [repository, setRepository] = useState<Repository | null>(null);
  const [tree, setTree] = useState<TreeEntry[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [selectedPath, setSelectedPath] = useState("");
  const [fileContent, setFileContent] = useState("");
  const [messages, setMessages] = useState<ChatEntry[]>([]);
  const [question, setQuestion] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(false);
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const storedUrl = localStorage.getItem("repomind.repositoryUrl");
    if (storedUrl) setUrl(storedUrl);
    try {
      const saved = JSON.parse(localStorage.getItem("repomind.workspace") || "null") as
        | { repository: Repository; tree: TreeEntry[]; truncated: boolean; selectedPath: string; fileContent: string; messages: ChatEntry[] }
        | null;
      if (saved?.repository && Array.isArray(saved.tree)) {
        setRepository(saved.repository);
        setTree(saved.tree);
        setTruncated(saved.truncated);
        setSelectedPath(saved.selectedPath || "");
        setFileContent(saved.fileContent || "");
        setMessages(saved.messages || []);
        setStatus("Restored repository from your previous session.");
      }
    } catch {
      localStorage.removeItem("repomind.workspace");
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (repository) {
      localStorage.setItem("repomind.workspace", JSON.stringify({ repository, tree, truncated, selectedPath, fileContent, messages }));
    }
  }, [hydrated, repository, tree, truncated, selectedPath, fileContent, messages]);

  const visibleTree = useMemo(() => {
    const normalizedFilter = filter.trim().toLowerCase();
    const entries = normalizedFilter
      ? tree.filter((item) => item.path.toLowerCase().includes(normalizedFilter)).slice(0, 1000)
      : tree.slice(0, 5000);
    return buildTree(entries);
  }, [tree, filter]);

  function toggleFolder(path: string) {
    setExpandedFolders((current) => {
      const next = new Set(current);
      if (next.has(path)) next.delete(path);
      else next.add(path);
      return next;
    });
  }

  async function analyze(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    setStatus("Analyzing repository...");
    try {
      debugger;
      const response = await fetch("/api/repository", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Analysis failed.");
      setRepository(data.repository);
      localStorage.setItem("repomind.repositoryUrl", url);
      setTree(data.tree);
      setTruncated(data.truncated);
      setSelectedPath("");
      setFileContent("");
      setMessages([]);
      setStatus(data.truncated ? "Analysis complete (tree was truncated)." : "Analysis complete.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Analysis failed.");
      setStatus("");
    } finally {
      setLoading(false);
    }
  }

  async function openFile(path: string) {
    if (!repository) return;
    setSelectedPath(path);
    setFileContent("");
    setError("");
    try {
      const params = new URLSearchParams({ owner: repository.owner, repo: repository.name, branch: repository.defaultBranch, path });
      const response = await fetch(`/api/repository/file?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to read file.");
      setFileContent(data.content);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to read file.");
    }
  }

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (!repository || !question.trim()) return;
    const nextMessages = [...messages, { role: "user" as const, content: question }];
    setMessages(nextMessages);
    setQuestion("");
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ repository, messages: nextMessages, tree }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Chat request failed.");
      setMessages([...nextMessages, { role: "assistant", content: data.answer, sources: data.sources }]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Chat request failed.");
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    localStorage.removeItem("repomind.workspace");
    localStorage.removeItem("repomind.repositoryUrl");
    setRepository(null);
    setTree([]);
    setUrl("");
    setMessages([]);
    setSelectedPath("");
    setFileContent("");
    setStatus("");
    setError("");
  }

  return (
    <main>
      <header className="topbar">
        <Link className="brand" href="/">RepoMind <span>AI</span></Link>
        <nav><Link className="active" href="/">Explorer</Link><Link href="/repo-insights">Insights</Link><Link href="/diagrams">Diagrams</Link></nav>
        {repository && <button className="secondary" onClick={reset}>New repository</button>}
      </header>

      {!repository ? (
        <section className="landing">
          <p className="eyebrow">Codebase explorer</p>
          <h1>Understand any public repository.</h1>
          <p>Inspect the repository, read source files, and ask grounded questions.</p>
          <form onSubmit={analyze} className="intake">
            <label htmlFor="repo-url">GitHub repository URL</label>
            <div>
              <input
                id="repo-url"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  localStorage.setItem("repomind.repositoryUrl", event.target.value);
                }}
                placeholder="https://github.com/owner/repository"
                required
              />
              <button disabled={loading}>{loading ? "Analyzing…" : "Analyze"}</button>
            </div>
          {error && <div className="alert" role="alert">{error}</div>}
          {status && <div className="status" role="status">{status}</div>}
          <button className="example" onClick={() => setUrl("https://github.com/vercel/next.js")}>Try Example</button>
          </form>
        </section>
      ) : (
        <section className="workspace">
          <div className="repo-heading">
            <div>
              <h1>{repository.owner}/{repository.name}</h1>
              <p>{repository.description || "No repository description provided."}</p>
            </div>
            <a href={repository.htmlUrl} target="_blank" rel="noreferrer">View on GitHub ↗</a>
          </div>
          {truncated && <div className="notice">The repository tree is large and was truncated.</div>}
          {error && <div className="alert" role="alert">{error}</div>}
          <div className="panels">
            <aside className="explorer">
              <h2>Files</h2>
              <input aria-label="Filter files" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter paths…" />
              <div className="tree">
                <TreeView
                  nodes={visibleTree}
                  expanded={expandedFolders}
                  toggleFolder={toggleFolder}
                  selectedPath={selectedPath}
                  openFile={openFile}
                  filterActive={Boolean(filter.trim())}
                />
              </div>
            </aside>
            <section className="preview">
              <h2>{selectedPath || "Repository overview"}</h2>
              {selectedPath ? (
                fileContent ? (
                  <CodeViewer content={fileContent} language={languageForPath(selectedPath)} />
                ) : <p className="muted code-loading">Loading or unsupported file…</p>
              ) : (
                <div className="overview">
                  <p><strong>Branch:</strong> {repository.defaultBranch}</p>
                  <p><strong>Bounded tree entries:</strong> {tree.length}</p>
                  <p>Select a file to preview it, or ask RepoMind AI for a grounded explanation.</p>
                </div>
              )}
            </section>
            <aside className="chat">
              <h2>Ask RepoMind</h2>
              <div className="messages" aria-live="polite">
                {messages.map((message, index) => (
                  <div className={`message ${message.role}`} key={index}>
                    <strong>{message.role === "user" ? "You" : "RepoMind"}</strong>
                    <p>{message.content}</p>
                    {message.sources?.length ? <div className="sources">{message.sources.map((source) => <button key={source.path} onClick={() => openFile(source.path)}>{source.path}</button>)}</div> : null}
                  </div>
                ))}
                {!messages.length && <p className="muted">Ask about architecture, configuration, routing, or a specific implementation.</p>}
              </div>
              <form onSubmit={ask}>
                <label htmlFor="question" className="sr-only">Question</label>
                <textarea id="question" value={question} onChange={(event) => setQuestion(event.target.value)} placeholder="Ask a repository question…" />
                <button disabled={loading || !question.trim()} aria-busy={loading}>
                  {loading ? (
                    <span className="button-loading-content"><span className="button-spinner" aria-hidden="true" />Thinking…</span>
                  ) : "Ask"}
                </button>
              </form>
            </aside>
          </div>
        </section>
      )}
    </main>
  );
}
