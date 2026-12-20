import React, { useRef, useState } from "react";
import type { TwinPushController } from "./useTwinPush";
import type { ProactiveSettings } from "./proactiveApi";
import { DiagnosticDownload } from "./TwinDiagnostics";
import VisitorPreview from "./VisitorPreview";
import { lang, setLang, tr } from "../i18n";

export default function SettingsWorkspace({
  twinId,
  push,
  proactiveSettings,
  connectedScopes,
  onStartOAuth,
  onUploadFiles,
  onOpenCloudBrowser,
  onUpdateProactiveSettings,
  onTriggerBrief,
  onSwitchTwin,
}: {
  twinId: string;
  push: TwinPushController;
  proactiveSettings: ProactiveSettings | null;
  connectedScopes: Record<string, string>;
  onStartOAuth: (scope: string) => Promise<void>;
  onUploadFiles: (files: { name: string; text: string }[]) => Promise<void>;
  onOpenCloudBrowser: () => void;
  onUpdateProactiveSettings: (patch: Partial<ProactiveSettings>) => Promise<void>;
  onTriggerBrief: (kind: "morning" | "evening") => Promise<void>;
  onSwitchTwin: () => void;
}) {
  const [briefBusy, setBriefBusy] = useState(false);
  const [connecting, setConnecting] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const dataCards: {
    id: string;
    icon: string;
    titleZh: string;
    titleEn: string;
    descZh: string;
    descEn: string;
    kind: "oauth" | "upload" | "browser";
  }[] = [
    { id: "mail", icon: "✉️", titleZh: "Gmail", titleEn: "Gmail", descZh: "读发邮件、跟进回信", descEn: "Read & reply to emails", kind: "oauth" },
    { id: "calendar", icon: "📅", titleZh: "Google 日历", titleEn: "Google Calendar", descZh: "查询日程、生成晨报", descEn: "Check schedule & daily brief", kind: "oauth" },
    { id: "gdrive", icon: "📁", titleZh: "Google Drive", titleEn: "Google Drive", descZh: "阅读云端文档与笔记", descEn: "Read cloud docs & notes", kind: "oauth" },
    { id: "git", icon: "🐙", titleZh: "GitHub", titleEn: "GitHub", descZh: "跟进代码仓库与提交", descEn: "Track repos, PRs & commits", kind: "oauth" },
    { id: "slack", icon: "💬", titleZh: "Slack", titleEn: "Slack", descZh: "整理工作频道讨论", descEn: "Summarize team channels", kind: "oauth" },
    { id: "notion", icon: "📝", titleZh: "Notion", titleEn: "Notion", descZh: "读取工作区页面与知识", descEn: "Read pages, wikis & notes", kind: "oauth" },
    { id: "upload", icon: "📄", titleZh: "本地文档", titleEn: "Local Files", descZh: "上传 MD / TXT / 导出文件", descEn: "Upload MD, TXT or exports", kind: "upload" },
    { id: "browser", icon: "🌐", titleZh: "云端浏览器", titleEn: "Cloud Browser", descZh: "飞书 / X / LinkedIn 网页登录", descEn: "Open Feishu, X or LinkedIn", kind: "browser" },
  ];

  return (
    <div className="tv2-page">
      <div className="tv2-settings-wrap">
        <div className="tv2-page-head">
          <div>
            <h1>{tr("设置", "Settings")}</h1>
            <p className="tv2-page-sub">
              {tr("管理数据源一键授权、主动简报推送、访客隐私与语言", "Manage 1-click data sources, proactive briefs, privacy, and language")}
            </p>
          </div>
        </div>

        <section className="tv2-card">
          <div className="t-card-head">
            <h2>{tr("数据源一键授权", "Connected Data Sources")}</h2>
            <span className="t-muted" style={{ fontSize: 12 }}>
              {tr(
                `已连接 ${Object.keys(connectedScopes).length} 项`,
                `${Object.keys(connectedScopes).length} connected`,
              )}
            </span>
          </div>
          <p className="t-muted" style={{ marginBottom: 14 }}>
            {tr(
              "点一下即可跳转官方页面一键授权（无需填密码或 Token）；授权后分身会自动学习你的邮件、日程、文档与代码动态。",
              "Connect with 1-click official OAuth (no passwords or manual tokens). Your Twin learns from your emails, calendar, docs, and code.",
            )}
          </p>
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".txt,.md,.markdown,.json,.eml,.mbox,.ics,.csv"
            hidden
            onChange={async (e) => {
              const list = e.target.files;
              if (!list || list.length === 0) return;
              setConnecting("upload");
              try {
                const files: { name: string; text: string }[] = [];
                for (const f of Array.from(list).slice(0, 8)) {
                  files.push({ name: f.name, text: await f.text() });
                }
                await onUploadFiles(files);
              } finally {
                setConnecting(null);
                if (fileRef.current) fileRef.current.value = "";
              }
            }}
          />
          <div className="tv2-ob-grid" style={{ marginBottom: 4 }}>
            {dataCards.map((c) => {
              const account = connectedScopes[c.id];
              const isDone = Boolean(account);
              const isBusy = connecting === c.id;
              return (
                <div key={c.id} className={`tv2-ob-card${isDone ? " done" : ""}`}>
                  <div className="tv2-ob-card-top">
                    <span className="tv2-ob-card-ico" aria-hidden="true">{c.icon}</span>
                    <div style={{ minWidth: 0 }}>
                      <strong>{tr(c.titleZh, c.titleEn)}</strong>
                      <span>{isDone ? account : tr(c.descZh, c.descEn)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={`tv2-ob-card-btn${isDone ? " done" : ""}`}
                    disabled={isBusy}
                    onClick={async () => {
                      if (c.kind === "upload") {
                        fileRef.current?.click();
                        return;
                      }
                      if (c.kind === "browser") {
                        onOpenCloudBrowser();
                        return;
                      }
                      setConnecting(c.id);
                      try {
                        await onStartOAuth(c.id);
                      } finally {
                        setConnecting(null);
                      }
                    }}
                  >
                    {isBusy
                      ? tr("正在打开…", "Opening…")
                      : isDone
                        ? tr("✓ 已连接 · 重新授权", "✓ Connected · Reconnect")
                        : c.kind === "upload"
                          ? tr("选择文件", "Upload")
                          : c.kind === "browser"
                            ? tr("打开浏览器", "Open browser")
                            : tr("一键连接", "Connect")}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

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
            <p className="t-muted" style={{ marginTop: 8, color: "#047857", fontWeight: 500 }}>{push.notice}</p>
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
            <DiagnosticDownload />
            <button type="button" className="tv2-btn" onClick={onSwitchTwin}>
              {tr("切换分身 / 退出", "Switch Twin / Sign out")}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
