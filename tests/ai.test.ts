import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { generateContent } = vi.hoisted(() => ({
  generateContent: vi.fn(async () => ({ text: "The repository answer." })),
}));

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
}));

import { answerQuestion, chooseDiagramEvidencePaths, generateRepositoryDiagram } from "../lib/ai";

const originalEnvironment = {
  LLM_API_KEY: process.env.LLM_API_KEY,
  LLM_BASE_URL: process.env.LLM_BASE_URL,
  LLM_MODEL: process.env.LLM_MODEL,
  LLM_PROVIDER: process.env.LLM_PROVIDER,
};

describe("answerQuestion", () => {
  beforeEach(() => {
    process.env.LLM_API_KEY = "test-key";
    process.env.LLM_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
    process.env.LLM_MODEL = "gemini-test";
    process.env.LLM_PROVIDER = "google";
    generateContent.mockClear();
    generateContent.mockResolvedValue({ text: "The repository answer." });
  });

  afterEach(() => {
    for (const [name, value] of Object.entries(originalEnvironment)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  it("sends prior chat turns and repository evidence through the Google SDK", async () => {
    const answer = await answerQuestion(
      { owner: "example", name: "repo", defaultBranch: "main" },
      "How does this work?",
      [{ path: "src/index.ts", content: "export const value = 1;" }],
      [
        { role: "user", content: "What is in this repository?" },
        { role: "assistant", content: "It contains application code." },
        { role: "user", content: "How does this work?" },
      ],
    );

    expect(answer).toBe("The repository answer.");
    expect(generateContent).toHaveBeenCalledWith(expect.objectContaining({
      model: "gemini-3.5-flash-lite",
      contents: [
        { role: "user", parts: [{ text: "What is in this repository?" }] },
        { role: "model", parts: [{ text: "It contains application code." }] },
        {
          role: "user",
          parts: [expect.objectContaining({
            text: expect.stringContaining("FILE src/index.ts\nexport const value = 1;"),
          })],
        },
      ],
      config: expect.objectContaining({
        systemInstruction: expect.stringContaining("evidence"),
        temperature: 0.2,
      }),
    }));
  });

  it("fails explicitly when the Google API key is missing", async () => {
    delete process.env.LLM_API_KEY;

    await expect(answerQuestion(
      { owner: "example", name: "repo", defaultBranch: "main" },
      "Question",
      [],
      [{ role: "user", content: "Question" }],
    )).rejects.toThrow("LLM_API_KEY is not configured.");
    expect(generateContent).not.toHaveBeenCalled();
  });

  it("generates the selected diagram from repository evidence", async () => {
    generateContent.mockResolvedValue({ text: "flowchart LR\n  User --> App" });

    const diagram = await generateRepositoryDiagram(
      { owner: "example", name: "repo", defaultBranch: "main" },
      "dfd-2",
      [{ path: "src/api/route.ts", content: "export async function POST() {}" }],
    );

    expect(diagram).toBe("flowchart LR\n  User --> App");
    expect(generateContent).toHaveBeenCalledWith(expect.objectContaining({
      model: "gemini-3.5-flash-lite",
      contents: [{
        role: "user",
        parts: [expect.objectContaining({
          text: expect.stringContaining("Diagram requested: dfd-2"),
        })],
      }],
      config: expect.objectContaining({
        systemInstruction: expect.stringContaining("valid Mermaid source code"),
      }),
    }));
  });

  it("rejects model output that does not match the requested diagram type", async () => {
    generateContent.mockResolvedValue({ text: "This is not Mermaid." });

    await expect(generateRepositoryDiagram(
      { owner: "example", name: "repo", defaultBranch: "main" },
      "er",
      [{ path: "README.md", content: "A sample project." }],
    )).rejects.toThrow("invalid Mermaid");
  });

  it("selects bounded documentation, schema, and source files for diagrams", () => {
    expect(chooseDiagramEvidencePaths([
      { path: "README.md", type: "blob", size: 100 },
      { path: "prisma/schema.prisma", type: "blob", size: 200 },
      { path: "app/api/chat/route.ts", type: "blob", size: 300 },
      { path: "assets/logo.png", type: "blob", size: 400 },
      { path: "src/large.ts", type: "blob", size: 300_000 },
    ]).map(({ path }) => path).sort()).toEqual([
      "README.md",
      "app/api/chat/route.ts",
      "prisma/schema.prisma",
    ]);
  });
});
