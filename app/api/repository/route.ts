import { NextResponse } from "next/server";
import { z } from "zod";
import { GithubError, getRepository, getRepositoryTree, parseGitHubUrl } from "@/lib/github";

export async function POST(request: Request) {
  try {
    const body = z.object({ url: z.string().min(1) }).parse(await request.json());
    const { owner, name } = parseGitHubUrl(body.url);
    const repository = await getRepository(owner, name);
    const { tree, truncated } = await getRepositoryTree(owner, name, repository.defaultBranch);
    return NextResponse.json({ repository, tree, truncated });
  } catch (error) {
    if (error instanceof GithubError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError) return NextResponse.json({ error: "A repository URL is required." }, { status: 400 });
    const message = error instanceof Error ? error.message : "Repository analysis failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
