import React, { useEffect, useState } from "react";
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

  useEffect(() => {
    if (session?.current_url) setUrlInput(session.current_url);
  }, [session?.current_url]);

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

        <div className="tv2-browser-quick-links">
          {(
            [
              ["LinkedIn", "https://www.linkedin.com/feed/"],
              ["X", "https://x.com/messages"],
              ["LokaWorld", "https://lokaworld.vercel.app/"],
              ["Exchange", "https://loka-round-exchange.pages.dev/"],
            ] as [string, string][]
          ).map(([label, href]) => (
            <button
              key={label}
              type="button"
              className="tv2-filter-pill"
              style={{ padding: "3px 9px", fontSize: 11 }}
              onClick={() => onNavigate(href)}
            >
              {label}
            </button>
          ))}
          <span className="tv2-provider-chip" style={{ marginLeft: "auto" }}>
            {providerBadge}
          </span>
        </div>
      </div>

      {isTakeover ? (
        <div className="tv2-takeover-banner">
          <div>
            <strong>{tr("需要你接管浏览器完成登录 / 验证", "Human takeover requested")}</strong>
            <p>
              {session?.needs_takeover_reason ||
                tr("请在下方实时浏览器中输完账号密码或验证码，完成后点击右侧按钮交回分身。", "Sign in or finish verification below, then hand control back to your Twin.")}
            </p>
          </div>
          <button type="button" className="tv2-btn primary" disabled={busy} onClick={onTakeoverResume}>
            {tr("✓ 完成，交回分身", "✓ Hand back to Twin")}
          </button>
        </div>
      ) : (
        <div className="tv2-browser-status-bar">
          <span className="tv2-browser-live-label">
            <i />
            {tr("分身正在云端操控浏览器（Cookie 持久化保存）", "Twin controlling cloud browser (cookies persist)")}
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className="tv2-btn" style={{ padding: "4px 10px", fontSize: 11.5 }} onClick={onTakeoverStart}>
              {tr("接管浏览器", "Take over")}
            </button>
            <button type="button" className="tv2-btn danger" style={{ padding: "4px 9px", fontSize: 11.5 }} onClick={onCloseSession}>
              {tr("结束", "Stop")}
            </button>
          </div>
        </div>
      )}

      <div className="tv2-browser-viewport">
        {session?.live_view_url ? (
          <iframe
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
