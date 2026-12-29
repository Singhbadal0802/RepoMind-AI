import { describe, expect, it } from "vitest";
import { parseGitHubUrl } from "../lib/github";

describe("parseGitHubUrl", () => {
  it("parses and normalizes a GitHub repository URL", () => {
    expect(parseGitHubUrl("https://github.com/vercel/next.js.git")).toEqual({
      owner: "vercel",
      name: "next.js",
    });
  });

  it("rejects non-GitHub hosts", () => {
    expect(() => parseGitHubUrl("https://example.com/owner/repo")).toThrow();
  });

  it("rejects extra URL paths", () => {
    expect(() => parseGitHubUrl("https://github.com/owner/repo/issues")).toThrow();
  });
});
