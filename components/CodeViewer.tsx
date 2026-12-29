"use client";

import { Prism as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/esm/styles/prism";

export default function CodeViewer({ content, language }: { content: string; language: string }) {
  return (
    <div className="code-viewer">
      <SyntaxHighlighter
        language={language}
        style={vscDarkPlus}
        showLineNumbers
        wrapLines
        customStyle={{ margin: 0, minHeight: "100%", background: "#1e1e1e", fontSize: 13 }}
        lineNumberStyle={{ minWidth: "3em", paddingRight: "1.2em", color: "#858585", userSelect: "none" }}
      >
        {content}
      </SyntaxHighlighter>
    </div>
  );
}
