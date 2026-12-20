import React from "react";
import { tr } from "../i18n";

const storageKey = "loka.twin.errors.v1";
const stages: { at: string; stage: string }[] = [];

export function traceChat(stage: "select" | "send" | "answer" | "history" | "stream-error") {
  stages.push({ at: new Date().toISOString(), stage });
  if (stages.length > 12) stages.shift();
}

function readErrors(): unknown[] {
  try {
    const saved = JSON.parse(sessionStorage.getItem(storageKey) ?? "[]");
    return Array.isArray(saved) ? saved.slice(-10) : [];
  } catch {
    return [];
  }
}

let errors = readErrors();

// Keep line numbers and component names. Omit raw error payloads, URLs and chat content.
function frames(stack = "") {
  return stack.split("\n").flatMap((line) => {
    const source = line.match(/([\w.-]+\.(?:[cm]?js|tsx?))(?:\?[^\s):]*)?:(\d+):(\d+)/);
    const name = line.match(/^\s*at ([\w.$<>]+)/)?.[1];
    if (source) return [[name, source[1], source[2], source[3]].filter(Boolean).join(":")];
    return name ? [name] : [];
  }).slice(0, 20);
}

function report(kind: string, error: unknown, componentStack?: string | null) {
  const exception = error instanceof Error ? error : undefined;
  const message = exception?.message ?? "";
  const summary = message.match(/Minified React error #\d+|Cannot read properties of (?:undefined|null)|Maximum update depth exceeded|Rendered (?:more|fewer) hooks|Maximum call stack size exceeded|is not a function|is not defined/)?.[0];
  const entry = {
    at: new Date().toISOString(), kind, summary,
    type: exception?.name?.match(/^[A-Za-z]+Error$|^Error$/)?.[0] ?? "Unknown",
    stack: frames(exception?.stack), components: frames(componentStack ?? ""),
    stages: [...stages],
  };
  errors = [...errors.slice(-9), entry];
  console.error("[Loka Twin]", entry);
  try {
    sessionStorage.setItem(storageKey, JSON.stringify(errors));
  } catch {
    // The download still works in memory when browser storage is unavailable.
  }
}

export function installTwinDiagnostics() {
  window.addEventListener("error", (event) => report("window", event.error));
  window.addEventListener("unhandledrejection", (event) => report("promise", event.reason));
}

export function DiagnosticDownload({ always = false }: { always?: boolean }) {
  if (!always && !errors.length) return null;
  const download = () => {
    const file = new Blob([JSON.stringify(errors, null, 2)], { type: "application/json" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "loka-twin-errors.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return <button type="button" className="tv2-btn" onClick={download}>
    {tr("下载错误日志", "Download error log")}
  </button>;
}

export class TwinErrorBoundary extends React.Component<React.PropsWithChildren, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    report("react", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" style={{ padding: 32, background: "white", color: "#17233b" }}>
        <p>{tr("页面显示出错，已记录诊断信息。", "A display error occurred. Diagnostics recorded.")}</p>
        <button type="button" className="tv2-btn primary" onClick={() => location.reload()}>
          {tr("重新加载", "Reload")}
        </button>
        <DiagnosticDownload always />
      </main>
    );
  }
}
