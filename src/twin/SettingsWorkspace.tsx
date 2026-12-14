import React, { useRef, useState } from "react";
import type { ConnectBody, Grants as GrantsBody, Scope } from "../api/twin";
import type { TwinPushController } from "./useTwinPush";
import VisitorPreview from "./VisitorPreview";
import { lang, setLang, tr } from "../i18n";

const CONNECTABLE = new Set(["mail", "git", "calendar", "notion", "slack", "gdrive"]);

const TOKEN_PLACEHOLDER: Record<string, [string, string]> = {
  git: ["粘贴只读 GitHub Personal Access Token (ghp_...)", "GitHub Personal Access Token (ghp_...)"],
  notion: ["粘贴 Notion Internal Integration Secret (ntn_...)", "Notion Integration Secret (ntn_...)"],
  slack: ["粘贴只读 Slack Token (xoxb-... / xoxp-...)", "Slack read-only Token (xoxb-... / xoxp-...)"],
  gdrive: ["粘贴只读 Google Drive OAuth Access Token", "Google Drive Access Token"],
};

export default function SettingsWorkspace({
  twinId,
  grants,
  busy,
  push,
  onConnect,
  onSync,
  onDisconnect,
  onUpload,
  onSwitchTwin,
}: {
  twinId: string;
  grants: GrantsBody | null;
  busy: boolean;
  push: TwinPushController;
  onConnect: (body: ConnectBody) => Promise<void>;
  onSync: (scope: string) => void;
  onDisconnect: (scope: string) => void;
  onUpload: (scope: string, name: string, files: { name: string; text: string }[]) => Promise<void>;
  onSwitchTwin: () => void;
}) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selectedScope, setSelectedScope] = useState<string | null>(null);
  const [token, setToken] = useState("");
  const [mailProvider, setMailProvider] = useState("gmail");
  const [mailHost, setMailHost] = useState("imap.gmail.com");
  const [mailUser, setMailUser] = useState("");
  const [mailPass, setMailPass] = useState("");
  const [calUrl, setCalUrl] = useState("");
  const [err, setErr] = useState("");

  const allScopes: Scope[] = (grants?.may_request ?? []).filter((s) => CONNECTABLE.has(s.id));
  const connectedScopes = allScopes.filter((s) => Boolean(s.connection));
  const availableScopes = allScopes.filter((s) => !s.connection);

  const submitConnect = async (scope: string) => {
    setErr("");
    try {
      if (scope === "mail") {
        await onConnect({
          scope: "mail",
          provider: mailProvider,
          host: mailProvider === "custom" ? mailHost.trim() : undefined,
          user: mailUser.trim(),
          password: mailPass.trim(),
        });
      } else if (scope === "calendar") {
        await onConnect({ scope: "calendar", url: calUrl.trim() });
      } else {
        await onConnect({ scope, token: token.trim() });
      }
      setSelectedScope(null);
      setPickerOpen(false);
      setToken("");
      setMailPass("");
      setCalUrl("");
    } catch (e) {
      setErr(String((e as Error)?.message || e));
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
              {tr("管理主动通知、已授权连接、访客隐私与语言", "Manage proactive alerts, active connections, privacy, and language")}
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
            <h2>{tr("已授权连接与本地资料", "Active Connections & Local Notes")}</h2>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {availableScopes.length > 0 && (
                <button
                  type="button"
                  className="tv2-btn primary"
                  style={{ padding: "5px 11px", fontSize: 12 }}
                  disabled={busy}
                  onClick={() => {
                    setErr("");
                    setPickerOpen((o) => !o);
                  }}
                >
                  {pickerOpen ? tr("收起", "Close") : tr("+ 授权平台", "+ Connect app")}
                </button>
              )}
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
          </div>

          {pickerOpen && availableScopes.length > 0 && (
            <div style={{ marginTop: 10, padding: 12, borderRadius: 12, background: "rgba(5, 8, 17, 0.6)", border: "1px solid var(--tv2-line-strong)", display: "grid", gap: 10 }}>
              <div className="tv2-filter-row">
                {availableScopes.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`tv2-filter-pill${selectedScope === s.id ? " on" : ""}`}
                    onClick={() => {
                      setErr("");
                      setToken("");
                      setSelectedScope(s.id);
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {selectedScope === "mail" && (
                <div style={{ display: "grid", gap: 8 }}>
                  <select className="tv2-search" value={mailProvider} onChange={(e) => setMailProvider(e.target.value)}>
                    <option value="gmail">Gmail</option>
                    <option value="qq">QQ Mail</option>
                    <option value="163">163 Mail</option>
                    <option value="feishu">{tr("飞书邮箱", "Feishu Mail")}</option>
                    <option value="icloud">iCloud Mail</option>
                    <option value="custom">{tr("自定义 IMAP", "Custom IMAP")}</option>
                  </select>
                  {mailProvider === "custom" && (
                    <input className="tv2-search" value={mailHost} onChange={(e) => setMailHost(e.target.value)} placeholder="IMAP Host (e.g. imap.company.com)" />
                  )}
                  <input className="tv2-search" type="email" value={mailUser} onChange={(e) => setMailUser(e.target.value)} placeholder={tr("完整邮箱地址", "Email address")} />
                  <input className="tv2-search" type="password" value={mailPass} onChange={(e) => setMailPass(e.target.value)} placeholder={tr("16 位应用专用密码 / 授权码", "16-char App Password")} />
                  <div style={{ display: "flex", justifyContent: "flex-end" }}>
                    <button type="button" className="tv2-btn primary" disabled={busy || !mailUser.trim() || !mailPass.trim()} onClick={() => void submitConnect("mail")}>
                      {tr("确认授权", "Authorize")}
                    </button>
                  </div>
                </div>
              )}

              {selectedScope && TOKEN_PLACEHOLDER[selectedScope] && (
                <div className="t-visitor-form" style={{ marginTop: 0 }}>
                  <input
                    type="password"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder={tr(TOKEN_PLACEHOLDER[selectedScope][0], TOKEN_PLACEHOLDER[selectedScope][1])}
                  />
                  <button type="button" disabled={busy || !token.trim()} onClick={() => void submitConnect(selectedScope)}>
                    {tr("确认授权", "Authorize")}
                  </button>
                </div>
              )}

              {selectedScope === "calendar" && (
                <div className="t-visitor-form" style={{ marginTop: 0 }}>
                  <input value={calUrl} onChange={(e) => setCalUrl(e.target.value)} placeholder="Private iCal (.ics) URL" />
                  <button type="button" disabled={busy || !calUrl.trim()} onClick={() => void submitConnect("calendar")}>
                    {tr("确认授权", "Authorize")}
                  </button>
                </div>
              )}

              {err && <p className="t-err" style={{ margin: 0 }}>{err}</p>}
            </div>
          )}

          {connectedScopes.length === 0 ? (
            <p className="t-muted" style={{ margin: "8px 0 0" }}>
              {tr(
                "暂未连接外部平台。点击右上角「+ 授权平台」即可连接邮箱、GitHub、Slack、Notion、日历或 Google Drive（加密持久化，重启不丢）。",
                "No external accounts connected yet. Click '+ Connect app' above to authorize Email, GitHub, Slack, Notion, Calendar, or Google Drive.",
              )}
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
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
