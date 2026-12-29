import { NextResponse } from "next/server";
import { z } from "zod";
import { answerQuestion, chooseEvidencePaths } from "@/lib/ai";
import { getRepositoryTree, getTextFile, repoIdentitySchema } from "@/lib/github";

export async function POST(request: Request) {
  try {
    const body = z.object({
      repository: repoIdentitySchema,
      messages: z.array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1) })).min(1).max(30),
      tree: z.array(z.object({ path: z.string(), type: z.enum(["blob", "tree"]), size: z.number().optional() })).optional(),
    }).parse(await request.json());
    const question = [...body.messages].reverse().find((message) => message.role === "user")?.content ?? "";
    const tree = body.tree ?? (await getRepositoryTree(body.repository.owner, body.repository.name, body.repository.defaultBranch)).tree;
    const paths = chooseEvidencePaths(question, tree).slice(0, 5);
    const evidence: Array<{ path: string; content: string }> = [];
    for (const path of paths) {
      try {
        const file = await getTextFile(body.repository.owner, body.repository.name, body.repository.defaultBranch, path.path);
        evidence.push({ path: path.path, content: file.content });
      } catch {
        // Skip unsupported, missing, or oversized evidence files.
      }
    }
    const answer = await answerQuestion(body.repository, question, evidence, body.messages);
    return NextResponse.json({ answer, sources: evidence.map((item) => ({ path: item.path })) });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Chat request failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
