import React, { useRef, useState } from "react";
import type { ConnectBody, Grants as GrantsBody, Scope } from "../api/twin";
import type { TwinPushController } from "./useTwinPush";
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
              "当定时找人发现新候选人、联系人回信或生态应用触发关键事件时，云端分身会主动推送通知找你。",
              "Your cloud Twin proactively reaches out via live toast or browser push when matches appear, contacts reply, or events trigger.",
            )}
          </p>
          <div className="tv2-action-row" style={{ borderTop: 0, paddingTop: 0 }}>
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
              disabled={push.busy}
              onClick={() => void push.sendTestPush()}
            >
              {tr("发送测试主动推送", "Send test proactive push")}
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
