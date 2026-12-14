import React, { useRef, useState } from "react";
import type { ConnectBody, Grants as GrantsBody, Scope } from "../api/twin";
import type { TwinPushController } from "./useTwinPush";
import type { ProactiveSettings } from "./proactiveApi";
import VisitorPreview from "./VisitorPreview";
import { lang, setLang, tr } from "../i18n";

const ONE_CLICK_APPS: { id: string; labelZh: string; labelEn: string }[] = [
  { id: "mail", labelZh: "Gmail", labelEn: "Gmail" },
  { id: "git", labelZh: "GitHub", labelEn: "GitHub" },
  { id: "calendar", labelZh: "Google 日历", labelEn: "Google Calendar" },
  { id: "slack", labelZh: "Slack", labelEn: "Slack" },
  { id: "notion", labelZh: "Notion", labelEn: "Notion" },
];

export default function SettingsWorkspace({
  twinId,
  grants,
  busy,
  push,
  proactiveSettings,
  onUpdateProactiveSettings,
  onTriggerBrief,
  onOneClickOAuth,
  onSync,
  onDisconnect,
  onUpload,
  onSwitchTwin,
}: {
  twinId: string;
  grants: GrantsBody | null;
  busy: boolean;
  push: TwinPushController;
  proactiveSettings: ProactiveSettings | null;
  onUpdateProactiveSettings: (patch: Partial<ProactiveSettings>) => Promise<void>;
  onTriggerBrief: (kind: "morning" | "evening") => Promise<void>;
  onOneClickOAuth: (scope: string) => Promise<string | null>;
  onConnect: (body: ConnectBody) => Promise<void>;
  onSync: (scope: string) => void;
  onDisconnect: (scope: string) => void;
  onUpload: (scope: string, name: string, files: { name: string; text: string }[]) => Promise<void>;
  onSwitchTwin: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [oauthNotice, setOauthNotice] = useState("");
  const [connectingId, setConnectingId] = useState<string | null>(null);
  const [briefBusy, setBriefBusy] = useState(false);

  const connectedScopes: Scope[] = (grants?.may_request ?? []).filter((s) => Boolean(s.connection));
  const connectedIds = new Set(connectedScopes.map((s) => s.id));

  const triggerOAuth = async (scope: string) => {
    setOauthNotice("");
    setConnectingId(scope);
    try {
      const msg = await onOneClickOAuth(scope);
      if (msg) setOauthNotice(msg);
    } finally {
      setConnectingId(null);
    }
  };

  const handleFiles = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    const files: { name: string; text: string }[] = [];
    for (const f of Array.from(list).slice(0, 12)) {
      files.push({ name: f.name, text: await f.text() });
    }
    await onUpload("docs", files.length === 1 ? files[0].name : `${files.length} files`, files);
  };

  return (
    <div className="tv2-page">
      <div className="tv2-settings-wrap">
        <div className="tv2-page-head">
          <div>
            <h1>{tr("设置", "Settings")}</h1>
            <p className="tv2-page-sub">
              {tr("管理主动通知、一键授权连接、访客隐私与语言", "Manage proactive alerts, one-click connections, privacy, and language")}
            </p>
          </div>
        </div>

        <section className="tv2-card">
          <div className="t-card-head">
            <h2>{tr("云端主动交互与推送", "Proactive Push & Offline Alerts")}</h2>
            <span className={`tv2-channel-dot${push.wsState === "connected" ? " on" : ""}`}>
              {push.wsState === "connected"
                ? tr("云端实时通道已连接", "WebSocket live")
                : push.wsState === "connecting"
                  ? tr("正在连接…", "Connecting…")
                  : tr("通道离线", "Offline")}
            </span>
          </div>
          <p className="t-muted" style={{ marginBottom: 10 }}>
            {tr(
              "参考 Today AI 节律：每天定时汇总晨间简报与晚间收束，自动追踪聊天中的跟进承诺，只在高价值变化时主动推送。",
              "Today-style circadian rhythm: daily Morning Brief & Evening Wrap-up, automatic chat follow-up tracking, and high-value alerts only.",
            )}
          </p>
          {proactiveSettings && (
            <div className="tv2-filter-row" style={{ marginBottom: 12 }}>
              <button
                type="button"
                className={`tv2-filter-pill${proactiveSettings.morning_brief_enabled ? " on" : ""}`}
                onClick={() =>
                  void onUpdateProactiveSettings({
                    morning_brief_enabled: !proactiveSettings.morning_brief_enabled,
                  })
                }
              >
                {tr(
                  `☀️ 晨间简报 (${String(proactiveSettings.morning_hour).padStart(2, "0")}:00) · ${proactiveSettings.morning_brief_enabled ? "已开启" : "已关闭"}`,
                  `☀️ Morning Brief (${String(proactiveSettings.morning_hour).padStart(2, "0")}:00) · ${proactiveSettings.morning_brief_enabled ? "On" : "Off"}`,
                )}
              </button>
              <button
                type="button"
                className={`tv2-filter-pill${proactiveSettings.evening_brief_enabled ? " on" : ""}`}
                onClick={() =>
                  void onUpdateProactiveSettings({
                    evening_brief_enabled: !proactiveSettings.evening_brief_enabled,
                  })
                }
              >
                {tr(
                  `🌙 晚间收束 (${String(proactiveSettings.evening_hour).padStart(2, "0")}:00) · ${proactiveSettings.evening_brief_enabled ? "已开启" : "已关闭"}`,
                  `🌙 Evening Wrap (${String(proactiveSettings.evening_hour).padStart(2, "0")}:00) · ${proactiveSettings.evening_brief_enabled ? "On" : "Off"}`,
                )}
              </button>
            </div>
          )}
          <div className="tv2-action-row" style={{ borderTop: 0, paddingTop: 0, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`tv2-btn${push.subscribed ? "" : " primary"}`}
              disabled={push.busy || push.pushPermission === "unsupported"}
              onClick={() => void push.enableOfflinePush()}
            >
              {push.subscribed
                ? tr("✓ 已开启离线通知（重新订阅）", "✓ Offline push active (Resubscribe)")
                : tr("开启浏览器离线通知", "Enable offline push")}
            </button>
            <button
              type="button"
              className="tv2-btn"
              disabled={briefBusy}
              onClick={async () => {
                setBriefBusy(true);
                try {
                  const hour = new Date().getHours();
                  await onTriggerBrief(hour >= 18 ? "evening" : "morning");
                } finally {
                  setBriefBusy(false);
                }
              }}
            >
              {briefBusy
                ? tr("正在生成简报…", "Generating brief…")
                : tr("立即生成今日简报", "Generate Today's Brief now")}
            </button>
            <button
              type="button"
              className="tv2-btn"
              disabled={push.busy}
              onClick={() => void push.sendTestPush()}
            >
              {tr("测试推送", "Test push")}
            </button>
          </div>
          {push.notice && (
            <p className="t-muted" style={{ marginTop: 8, color: "#a7f3d0" }}>{push.notice}</p>
          )}
        </section>

        <section className="tv2-card">
          <div className="t-card-head" style={{ flexWrap: "wrap", gap: 8 }}>
            <h2>{tr("一键授权连接", "One-Click Connections")}</h2>
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".txt,.md,.markdown,.json,.eml,.mbox,.ics,.csv"
              hidden
              onChange={(e) => void handleFiles(e.target.files)}
            />
            <button type="button" className="tv2-btn" style={{ padding: "5px 11px", fontSize: 12 }} disabled={busy} onClick={() => fileRef.current?.click()}>
              {tr("+ 上传本地文件", "+ Upload files")}
            </button>
          </div>
          <p className="t-muted" style={{ margin: "4px 0 10px" }}>
            {tr(
              "点击即可跳转官方 OAuth 一键同意授权，无需填写密码或 Token。",
              "Click to authorize via official OAuth — no passwords or tokens required.",
            )}
          </p>

          <div className="tv2-filter-row">
            {ONE_CLICK_APPS.map((app) => {
              const isConnected = connectedIds.has(app.id);
              return (
                <button
                  key={app.id}
                  type="button"
                  className={`tv2-btn${isConnected ? "" : " primary"}`}
                  style={{ padding: "6px 13px", fontSize: 12.5 }}
                  disabled={busy || connectingId === app.id}
                  onClick={() => {
                    if (isConnected) onSync(app.id);
                    else void triggerOAuth(app.id);
                  }}
                >
                  {connectingId === app.id
                    ? tr("跳转授权中…", "Redirecting…")
                    : isConnected
                      ? `✓ ${tr(app.labelZh, app.labelEn)}`
                      : tr(`一键连接 ${app.labelZh}`, `Connect ${app.labelEn}`)}
                </button>
              );
            })}
          </div>

          {oauthNotice && (
            <p className="t-muted" style={{ marginTop: 10, color: "#fde68a", fontSize: 12.5 }}>
              {oauthNotice}
            </p>
          )}

          {connectedScopes.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 12 }}>
              {connectedScopes.map((s) => (
                <div
                  key={s.id}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "10px 12px",
                    borderRadius: 12,
                    background: "rgba(5, 8, 17, 0.55)",
                    border: "1px solid var(--tv2-line)",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <strong style={{ fontSize: 13.5, display: "block" }}>{s.label}</strong>
                    <small className="t-muted" style={{ fontSize: 12 }}>
                      {s.connection?.account} · {s.connection?.items ?? 0}
                    </small>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <button type="button" className="tv2-btn" style={{ padding: "5px 10px", fontSize: 12 }} disabled={busy} onClick={() => onSync(s.id)}>
                      {tr("同步", "Sync")}
                    </button>
                    <button type="button" className="tv2-btn danger" style={{ padding: "5px 10px", fontSize: 12 }} disabled={busy} onClick={() => onDisconnect(s.id)}>
                      {tr("断开", "Disconnect")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <VisitorPreview twinId={twinId} />

        <section className="tv2-card">
          <div className="t-card-head">
            <h2>{tr("语言与账号", "Language & Account")}</h2>
          </div>
          <div className="tv2-action-row" style={{ borderTop: 0 }}>
            <button type="button" className={`tv2-btn${lang() === "en" ? " primary" : ""}`} onClick={() => setLang("en")}>
              English
            </button>
            <button type="button" className={`tv2-btn${lang() === "zh" ? " primary" : ""}`} onClick={() => setLang("zh")}>
              简体中文
            </button>
            <span style={{ flex: 1 }} />
            <button type="button" className="tv2-btn" onClick={onSwitchTwin}>
              {tr("切换分身 / 退出", "Switch Twin / Sign out")}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
