import { z } from "zod";

export const repoIdentitySchema = z.object({
  owner: z.string().regex(/^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/),
  name: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/),
  defaultBranch: z.string().min(1).max(200),
});

export type RepoIdentity = z.infer<typeof repoIdentitySchema>;

export type RepoMetadata = RepoIdentity & {
  description: string | null;
  htmlUrl: string;
};

export type TreeEntry = { path: string; type: "blob" | "tree"; size?: number };

export function parseGitHubUrl(input: string) {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Enter a valid GitHub repository URL.");
  }
  if (url.protocol !== "https:" || url.hostname !== "github.com" || url.search || url.hash) {
    throw new Error("Only GitHub repository URLs on github.com are supported.");
  }
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length !== 2) throw new Error("Use https://github.com/owner/repository.");
  const name = segments[1].replace(/\.git$/, "");
  const identity = { owner: segments[0], name };
  if (!repoIdentitySchema.omit({ defaultBranch: true }).safeParse(identity).success) {
    throw new Error("The repository owner or name is invalid.");
  }
  return identity;
}

const API = "https://api.github.com";

export async function githubFetch(path: string) {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(`${API}${path}`, {
    headers,
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) {
    if (response.status === 404) throw new GithubError("Repository not found or inaccessible.", 404);
    if (response.status === 403) throw new GithubError("GitHub rate limit reached or access denied.", 429);
    throw new GithubError(`GitHub request failed (${response.status}).`, 502);
  }
  return response;
}

export class GithubError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export async function getRepository(owner: string, name: string) {
  const data = await (await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`)).json() as {
    default_branch: string;
    description: string | null;
    html_url: string;
  };
  return {
    owner,
    name,
    defaultBranch: data.default_branch,
    description: data.description,
    htmlUrl: data.html_url,
  } satisfies RepoMetadata;
}

export async function getRepositoryTree(owner: string, name: string, branch: string) {
  const data = await (await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/git/trees/${encodeURIComponent(branch)}?recursive=1`)).json() as {
    truncated?: boolean;
    tree?: Array<{ path: string; type: "blob" | "tree"; size?: number }>;
  };
  return {
    tree: (data.tree ?? []).slice(0, 5000).map((item) => ({ path: item.path, type: item.type, size: item.size })),
    truncated: Boolean(data.truncated) || (data.tree?.length ?? 0) > 5000,
  };
}

export async function getTextFile(owner: string, name: string, branch: string, path: string) {
  if (path.includes("\0") || path.startsWith("/") || path.split("/").includes("..")) {
    throw new Error("Invalid repository file path.");
  }
  const response = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contents/${path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(branch)}`);
  const data = await response.json() as { content?: string; encoding?: string; size?: number; type?: string };
  if (data.type === "dir") throw new Error("The selected path is a directory.");
  if (!data.content || data.encoding !== "base64") throw new Error("The file is unavailable or not a text file.");
  if ((data.size ?? 0) > 250_000) throw new Error("The file exceeds the 250 KB preview limit.");
  const buffer = Buffer.from(data.content.replace(/\n/g, ""), "base64");
  if (buffer.includes(0)) throw new Error("Binary files cannot be previewed.");
  return { path, content: buffer.toString("utf8"), encoding: "utf-8", size: buffer.length };
}
