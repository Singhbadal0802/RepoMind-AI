import { NextResponse } from "next/server";
import { z } from "zod";
import { getTextFile, GithubError } from "@/lib/github";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const input = {
      owner: searchParams.get("owner") ?? "",
      repo: searchParams.get("repo") ?? "",
      branch: searchParams.get("branch") ?? "",
      path: searchParams.get("path") ?? "",
    };
    const query = z.object({
      owner: z.string().regex(/^[A-Za-z0-9-]{1,39}$/),
      repo: z.string().regex(/^[A-Za-z0-9._-]{1,100}$/),
      branch: z.string().min(1).max(200),
      path: z.string().min(1).max(1000),
    }).parse(input);

    const file = await getTextFile(query.owner, query.repo, query.branch, query.path);
    return NextResponse.json(file);
  } catch (error) {
    if (error instanceof GithubError) return NextResponse.json({ error: error.message }, { status: error.status });
    const message = error instanceof Error ? error.message : "File retrieval failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
