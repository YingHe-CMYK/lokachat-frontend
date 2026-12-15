import React, { useEffect, useRef, useState } from "react";
import { tr } from "../i18n";
import type { CloudBrowserSession } from "./agentApi";

export default function CloudBrowserPanel({
  session,
  busy,
  onNavigate,
  onTakeoverStart,
  onTakeoverResume,
  onCloseSession,
}: {
  session: CloudBrowserSession | null;
  busy: boolean;
  onNavigate: (url: string) => void;
  onTakeoverStart: () => void;
  onTakeoverResume: () => void;
  onCloseSession: () => void;
}) {
  const [urlInput, setUrlInput] = useState(session?.current_url ?? "https://www.linkedin.com/feed/");
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const lastPostedUrlRef = useRef<string>("");

  useEffect(() => {
    if (session?.current_url) {
      setUrlInput(session.current_url);
      if (session.current_url !== lastPostedUrlRef.current) {
        lastPostedUrlRef.current = session.current_url;
        iframeRef.current?.contentWindow?.postMessage(
          { type: "navigate", url: session.current_url },
          "*",
        );
      }
    }
  }, [session?.current_url]);

  useEffect(() => {
    const onMsg = (ev: MessageEvent) => {
      if (ev.data && ev.data.type === "loka-browser-url" && typeof ev.data.url === "string") {
        lastPostedUrlRef.current = ev.data.url;
        setUrlInput(ev.data.url);
      }
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const isTakeover = session?.status === "needs_takeover";
  const providerBadge =
    session?.provider === "browserbase"
      ? "Browserbase Live"
      : session?.provider === "steel"
        ? "Steel Live"
        : tr("云端沙盒预览", "Cloud Sandbox");

  return (
    <div className={`tv2-browser-shell${isTakeover ? " takeover" : ""}`}>
      <div className="tv2-browser-chrome">
        <form
          className="tv2-browser-url-form"
          onSubmit={(e) => {
            e.preventDefault();
            const raw = urlInput.trim();
            if (!raw) return;
            const target = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
            lastPostedUrlRef.current = target;
            iframeRef.current?.contentWindow?.postMessage({ type: "navigate", url: target }, "*");
            onNavigate(target);
          }}
        >
          <span className="tv2-browser-dot" />
          <input
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://www.linkedin.com/in/..."
            aria-label={tr("浏览器地址栏", "Browser URL")}
          />
          <button type="submit" className="tv2-btn" style={{ padding: "4px 10px", fontSize: 11.5 }} disabled={busy}>
            {tr("前往", "Go")}
          </button>
        </form>
      </div>

      {isTakeover && (
        <div className="tv2-takeover-banner">
          <div>
            <strong>{tr("请在下方浏览器中完成登录", "Sign in directly below")}</strong>
            <p>
              {session?.needs_takeover_reason ||
                tr("直接在下方浏览器扫码或输入账号登录后，点右侧按钮让我继续读取。", "Sign in directly below, then click the button so your Twin can continue reading.")}
            </p>
          </div>
          <button type="button" className="tv2-btn primary" disabled={busy} onClick={onTakeoverResume}>
            {tr("✓ 登录好了，继续", "✓ Signed in, continue")}
          </button>
        </div>
      )}

      <div className="tv2-browser-viewport">
        {session?.live_view_url ? (
          <iframe
            ref={iframeRef}
            src={session.live_view_url}
            title={tr("分身云端实时浏览器", "Twin Live Cloud Browser")}
            className="tv2-browser-iframe"
            allow="clipboard-read; clipboard-write"
          />
        ) : (
          <div className="tv2-browser-sandbox">
            <div className="tv2-browser-sandbox-head">
              <strong>{tr("分身的云端电脑 · 实时操作流", "Twin's Cloud Computer · Live Feed")}</strong>
              {session?.current_url && (
                <a className="tv2-source-link" href={session.current_url} target="_blank" rel="noreferrer">
                  {tr("在新标签打开 ↗", "Open tab ↗")}
                </a>
              )}
            </div>

            <div className="tv2-browser-log">
              {(session?.action_log ?? []).map((entry, idx) => (
                <div key={idx} className="tv2-browser-log-row">
                  <span className="tv2-browser-log-tag">{entry.action}</span>
                  <span>{entry.detail}</span>
                </div>
              ))}
            </div>

            <div className="tv2-browser-upgrade-note">
              {tr(
                "已就绪 Browserbase / Steel.dev 实时可接管协议：在服务器 infra/twin.env 填入 LOKA_BROWSERBASE_API_KEY + LOKA_BROWSERBASE_PROJECT_ID（或 LOKA_STEEL_URL）后，此处将直接显示可交互的云端 Chromium 实时画面，支持网页内直接登录 X / LinkedIn 并永久保存登录态。",
                "Browserbase / Steel.dev live takeover protocol ready: add LOKA_BROWSERBASE_API_KEY + LOKA_BROWSERBASE_PROJECT_ID (or LOKA_STEEL_URL) in infra/twin.env to stream an interactive remote Chromium desktop here with persistent login cookies.",
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
