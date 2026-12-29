import { NextResponse } from "next/server";
import { z } from "zod";
import {
  chooseDiagramEvidencePaths,
  generateRepositoryDiagram,
  REPOSITORY_DIAGRAM_TYPES,
} from "@/lib/ai";
import { GithubError, getRepository, getRepositoryTree, getTextFile, parseGitHubUrl } from "@/lib/github";

export async function POST(request: Request) {
  try {
    const body = z.object({
      url: z.string().trim().min(1).max(2048),
      type: z.enum(REPOSITORY_DIAGRAM_TYPES),
    }).parse(await request.json());
    const { owner, name } = parseGitHubUrl(body.url);
    const repository = await getRepository(owner, name);
    const { tree } = await getRepositoryTree(owner, name, repository.defaultBranch);
    const paths = chooseDiagramEvidencePaths(tree);
    const evidence: Array<{ path: string; content: string }> = [];

    for (const path of paths) {
      try {
        const file = await getTextFile(owner, name, repository.defaultBranch, path.path);
        evidence.push({ path: path.path, content: file.content });
      } catch (error) {
        if (error instanceof GithubError) throw error;
        if (!(error instanceof Error) || !/^(The selected path is a directory\.|The file is unavailable or not a text file\.|The file exceeds the 250 KB preview limit\.|Binary files cannot be previewed\.)$/.test(error.message)) {
          throw error;
        }
      }
    }

    if (!evidence.length) throw new Error("No readable source or documentation files were found to build this diagram.");
    const diagram = await generateRepositoryDiagram(repository, body.type, evidence);
    return NextResponse.json({
      repository,
      diagram,
      sources: evidence.map(({ path }) => path),
    });
  } catch (error) {
    if (error instanceof GithubError) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Provide a valid GitHub repository URL and diagram type." }, { status: 400 });
    const message = error instanceof Error ? error.message : "Diagram generation failed.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
