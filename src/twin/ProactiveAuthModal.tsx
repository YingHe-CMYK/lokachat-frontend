import React, { useState } from "react";
import type { ConnectBody } from "../api/twin";
import { tr } from "../i18n";

export type QuickConnectScope = "mail" | "git";

export function ProactiveAuthCard({
  mailConnected,
  gitConnected,
  onOpenConnect,
  onDismiss,
}: {
  mailConnected: boolean;
  gitConnected: boolean;
  onOpenConnect: (scope: QuickConnectScope) => void;
  onDismiss: () => void;
}) {
  if (mailConnected && gitConnected) return null;

  return (
    <div className="tv2-proactive-auth-card">
      <div className="tv2-proactive-auth-head">
        <span className="tv2-proactive-auth-badge">
          <i />
          {tr("分身主动建议", "Twin suggestion")}
        </span>
        <button
          type="button"
          className="t-icon-btn"
          style={{ width: 24, height: 24, fontSize: 14 }}
          onClick={onDismiss}
          aria-label={tr("稍后再说", "Dismiss")}
        >
          ×
        </button>
      </div>
      <strong>
        {tr(
          "授权常用数据源，让分身主动认识你并直接发信",
          "Connect Gmail or GitHub so your Twin learns & acts automatically",
        )}
      </strong>
      <p>
        {tr(
          "只需授权一次（加密持久化，重启不丢），分身会自动学习你的项目背景，并在找人外联时直接发出邮件与追踪回信。",
          "Authorize once (encrypted in Postgres) — your Twin learns your project context and sends/tracks real outreach emails.",
        )}
      </p>
      <div className="tv2-proactive-auth-actions">
        {!mailConnected && (
          <button
            type="button"
            className="tv2-btn primary"
            style={{ padding: "6px 13px", fontSize: 12.5 }}
            onClick={() => onOpenConnect("mail")}
          >
            {tr("连接 Gmail / 邮箱", "Connect Gmail / Mail")}
          </button>
        )}
        {!gitConnected && (
          <button
            type="button"
            className="tv2-btn"
            style={{ padding: "6px 13px", fontSize: 12.5 }}
            onClick={() => onOpenConnect("git")}
          >
            {tr("连接 GitHub", "Connect GitHub")}
          </button>
        )}
        <button type="button" className="tv2-inline-link" onClick={onDismiss}>
          {tr("稍后再说", "Later")}
        </button>
      </div>
    </div>
  );
}

export default function QuickConnectModal({
  scope,
  busy,
  onConnect,
  onClose,
}: {
  scope: QuickConnectScope | null;
  busy: boolean;
  onConnect: (body: ConnectBody) => Promise<void>;
  onClose: () => void;
}) {
  const [mailProvider, setMailProvider] = useState("gmail");
  const [mailHost, setMailHost] = useState("imap.gmail.com");
  const [mailUser, setMailUser] = useState("");
  const [mailPass, setMailPass] = useState("");
  const [ghToken, setGhToken] = useState("");
  const [err, setErr] = useState("");

  if (!scope) return null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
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
      } else {
        await onConnect({ scope: "git", token: ghToken.trim() });
      }
      setMailPass("");
      setGhToken("");
      onClose();
    } catch (error) {
      setErr(String((error as Error)?.message || error));
    }
  };

  return (
    <div className="tv2-auth-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <div className="tv2-auth-modal" style={{ textAlign: "left", alignItems: "stretch" }} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="t-icon-btn tv2-auth-close" onClick={onClose} aria-label={tr("关闭", "Close")}>
          ×
        </button>

        <h3 style={{ marginTop: 0 }}>
          {scope === "mail"
            ? tr("授权连接邮箱（自动学习 + 真实外联）", "Connect Email (Learn + Real Outreach)")
            : tr("授权连接 GitHub（同步近期项目）", "Connect GitHub (Sync Recent Repos)")}
        </h3>
        <p className="tv2-auth-sub" style={{ maxWidth: "none" }}>
          {scope === "mail"
            ? tr(
                "连接后凭据将加密持久化保存。Gmail 请填写 16 位应用专用密码（可在 Google 账号「应用专用密码」生成）。",
                "Encrypted in Postgres across restarts. For Gmail, use a 16-character App Password.",
              )
            : tr(
                "粘贴只读 GitHub Personal Access Token (ghp_...)，分身将同步最近活跃的仓库上下文。",
                "Paste a read-only GitHub Personal Access Token (ghp_...) to sync recent repositories.",
              )}
        </p>

        <form onSubmit={(e) => void submit(e)} style={{ display: "grid", gap: 10, marginTop: 6 }}>
          {scope === "mail" ? (
            <>
              <select
                className="tv2-search"
                value={mailProvider}
                onChange={(e) => setMailProvider(e.target.value)}
              >
                <option value="gmail">Gmail</option>
                <option value="qq">QQ Mail</option>
                <option value="163">163 Mail</option>
                <option value="feishu">{tr("飞书邮箱", "Feishu Mail")}</option>
                <option value="icloud">iCloud Mail</option>
                <option value="custom">{tr("自定义 IMAP", "Custom IMAP")}</option>
              </select>
              {mailProvider === "custom" && (
                <input
                  className="tv2-search"
                  value={mailHost}
                  onChange={(e) => setMailHost(e.target.value)}
                  placeholder="imap.company.com"
                />
              )}
              <input
                className="tv2-search"
                type="email"
                value={mailUser}
                onChange={(e) => setMailUser(e.target.value)}
                placeholder={tr("完整邮箱地址，如 name@gmail.com", "Email address, e.g. name@gmail.com")}
                required
              />
              <input
                className="tv2-search"
                type="password"
                value={mailPass}
                onChange={(e) => setMailPass(e.target.value)}
                placeholder={tr("16 位应用专用密码 / 授权码", "16-char App Password")}
                required
              />
            </>
          ) : (
            <input
              className="tv2-search"
              type="password"
              value={ghToken}
              onChange={(e) => setGhToken(e.target.value)}
              placeholder="ghp_..."
              required
            />
          )}

          {err && <p className="t-err" style={{ margin: 0 }}>{err}</p>}

          <button
            type="submit"
            className="tv2-btn primary tv2-auth-confirm"
            disabled={busy || (scope === "mail" ? !mailUser.trim() || !mailPass.trim() : !ghToken.trim())}
          >
            {busy ? tr("正在验证并连接…", "Connecting…") : tr("确认授权并同步", "Authorize & sync")}
          </button>
        </form>
      </div>
    </div>
  );
}
