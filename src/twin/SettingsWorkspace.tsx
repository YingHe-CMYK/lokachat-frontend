import React, { useState } from "react";
import type { TwinPushController } from "./useTwinPush";
import type { ProactiveSettings } from "./proactiveApi";
import VisitorPreview from "./VisitorPreview";
import { lang, setLang, tr } from "../i18n";

export default function SettingsWorkspace({
  twinId,
  push,
  proactiveSettings,
  onUpdateProactiveSettings,
  onTriggerBrief,
  onSwitchTwin,
}: {
  twinId: string;
  push: TwinPushController;
  proactiveSettings: ProactiveSettings | null;
  onUpdateProactiveSettings: (patch: Partial<ProactiveSettings>) => Promise<void>;
  onTriggerBrief: (kind: "morning" | "evening") => Promise<void>;
  onSwitchTwin: () => void;
}) {
  const [briefBusy, setBriefBusy] = useState(false);

  return (
    <div className="tv2-page">
      <div className="tv2-settings-wrap">
        <div className="tv2-page-head">
          <div>
            <h1>{tr("设置", "Settings")}</h1>
            <p className="tv2-page-sub">
              {tr("管理主动简报与推送、访客隐私与语言", "Manage proactive briefs & alerts, privacy, and language")}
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
