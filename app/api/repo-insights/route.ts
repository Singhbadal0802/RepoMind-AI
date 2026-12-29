import { NextResponse } from "next/server";
import { z } from "zod";
import { GithubError, githubFetch, parseGitHubUrl } from "@/lib/github";

function countFromLink(link: string | null) {
  if (!link) return null;
  const last = link.match(/[?&]page=(\d+)[^>]*>\s*;\s*rel="last"/);
  return last ? Number(last[1]) : null;
}

export async function POST(request: Request) {
  try {
    const body = z.object({ url: z.string().min(1) }).parse(await request.json());
    const { owner, name } = parseGitHubUrl(body.url);
    const repositoryResponse = await githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`);
    const repository = await repositoryResponse.json() as {
      name: string; full_name: string; description: string | null; html_url: string; default_branch: string;
      stargazers_count: number; forks_count: number; watchers_count: number; open_issues_count: number;
      language: string | null; pushed_at: string;
    };

    const [issuesResponse, pullsResponse, contributorsResponse, commitsResponse, activityResponse] = await Promise.all([
      githubFetch(`/search/issues?q=${encodeURIComponent(`repo:${owner}/${name} is:issue`)}`),
      githubFetch(`/search/issues?q=${encodeURIComponent(`repo:${owner}/${name} is:pr`)}`),
      githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/contributors?per_page=100&anon=true`),
      githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/commits?per_page=1`),
      githubFetch(`/repos/${encodeURIComponent(owner)}/${encodeURIComponent(name)}/stats/commit_activity`),
    ]);

    const issues = await issuesResponse.json() as { total_count: number };
    const pulls = await pullsResponse.json() as { total_count: number };
    const contributors = await contributorsResponse.json() as Array<{ login?: string; contributions?: number }>;
    const activityPayload = await activityResponse.json() as Array<{ week: number; total: number }> | { message?: string };
    const activityData = Array.isArray(activityPayload) ? activityPayload : [];

    let commits = countFromLink(commitsResponse.headers.get("link"));
    if (commits === null) {
      const commitsPage = await commitsResponse.json() as unknown[];
      commits = commitsPage.length;
    }

    return NextResponse.json({
      repository: {
        name: repository.name,
        fullName: repository.full_name,
        description: repository.description,
        htmlUrl: repository.html_url,
        defaultBranch: repository.default_branch,
        language: repository.language,
        pushedAt: repository.pushed_at,
        stars: repository.stargazers_count,
        forks: repository.forks_count,
        watchers: repository.watchers_count,
      },
      metrics: {
        commits,
        contributors: contributors.length,
        issues: issues.total_count,
        pullRequests: pulls.total_count,
      },
      activity: activityData.slice(-52).map((item) => ({
        date: new Date(item.week * 1000).toISOString().slice(0, 10),
        commits: item.total,
      })),
    });
  } catch (error) {
    if (error instanceof GithubError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError) return NextResponse.json({ error: "A repository URL is required." }, { status: 400 });
    return NextResponse.json({ error: error instanceof Error ? error.message : "Insights request failed." }, { status: 400 });
  }
}
