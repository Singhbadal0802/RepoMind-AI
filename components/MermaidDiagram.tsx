"use client";

import { useEffect, useId, useState } from "react";
import mermaid from "mermaid";

mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "base",
  themeVariables: {
    primaryColor: "#eff6ff",
    primaryTextColor: "#172033",
    primaryBorderColor: "#93c5fd",
    lineColor: "#64748b",
    secondaryColor: "#f0fdfa",
    tertiaryColor: "#f8fafc",
  },
});

export default function MermaidDiagram({ source }: { source: string }) {
  const id = `repository-diagram-${useId().replace(/:/g, "")}`;
  const [svg, setSvg] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setSvg("");
    setError("");
    mermaid.render(id, source).then(({ svg: renderedSvg }) => {
      if (active) setSvg(renderedSvg);
    }).catch(() => {
      if (active) setError("This generated diagram could not be rendered. Try generating it again.");
    });
    return () => {
      active = false;
    };
  }, [id, source]);

  if (error) return <p className="alert" role="alert">{error}</p>;
  if (!svg) return <p className="muted diagram-rendering">Rendering diagram…</p>;
  return <div className="diagram-canvas" dangerouslySetInnerHTML={{ __html: svg }} />;
}
