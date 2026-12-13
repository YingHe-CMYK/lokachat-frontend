import React, { useEffect, useMemo, useState } from "react";
import { tr } from "../i18n";
import type { ContactRecord, OutreachMessage } from "./peopleData";
import {
  profileOpenUrl,
  type OutreachChannelsStatus,
  type OutreachSendMode,
} from "./peopleApi";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function statusBadge(status: ContactRecord["status"]) {
  if (status === "needs_reply") return { cls: "paused", text: tr("需本人回复", "Needs your reply") };
  if (status === "draft_ready") return { cls: "approve", text: tr("草稿待审", "Draft ready") };
  if (status === "confirmed") return { cls: "auto", text: tr("已确认", "Confirmed") };
  if (status === "declined") return { cls: "shadow", text: tr("已婉拒", "Declined") };
  return { cls: "shadow", text: tr("等待对方回复", "Waiting") };
}

function deliveryBadge(m: OutreachMessage) {
  if (m.delivery_status === "delivered_email") {
    return { cls: "ok", text: tr("✓ 已通过真实邮件发出", "✓ Delivered via Email") };
  }
  if (m.delivery_status === "delivered_social") {
    const ch = m.delivery_channel === "linkedin_unipile" ? "LinkedIn" : "X";
    return { cls: "ok", text: tr(`✓ 已通过 ${ch} 自动私信发出`, `✓ Delivered via ${ch} DM`) };
  }
  if (m.delivery_status === "received_email") {
    return { cls: "ok", text: tr("← 来自对方回信", "← Email reply") };
  }
  if (m.delivery_status === "received_social") {
    const ch = m.delivery_channel === "linkedin_unipile" ? "LinkedIn" : "X";
    return { cls: "ok", text: tr(`← 来自对方 ${ch} 私信回复`, `← ${ch} DM reply`) };
  }
  if (m.delivery_status === "manual_social") {
    return { cls: "ok", text: tr("✓ 已标记站外私信发送", "✓ Marked sent on social") };
  }
  if (m.delivery_status === "email_failed" || m.delivery_status === "social_failed") {
    return {
      cls: "err",
      text: tr(
        `⚠ 发送失败：${m.delivery_error || "请检查通道授权"}`,
        `⚠ Send failed: ${m.delivery_error || "check channel auth"}`,
      ),
    };
  }
  return null;
}

export default function ContactsWorkspace({
  contacts,
  selectedId,
  channels,
  channelNotice,
  onClearChannelNotice,
  onConnectLinkedIn,
  onDisconnectLinkedIn,
  onConnectX,
  onDisconnectX,
  onSyncXReplies,
  onSelect,
  onToggleTakeOver,
  onTogglePolicy,
  onUpdateEmail,
  onApproveDraft,
  onSendMessage,
  onOpenPeopleLists,
  onOpenSettings,
}: {
  contacts: ContactRecord[];
  selectedId: string | null;
  channels: OutreachChannelsStatus | null;
  channelNotice: string;
  onClearChannelNotice: () => void;
  onConnectLinkedIn: () => void;
  onDisconnectLinkedIn: () => void;
  onConnectX: () => void;
  onDisconnectX: () => void;
  onSyncXReplies: () => void;
  onSelect: (id: string) => void;
  onToggleTakeOver: (id: string) => void;
  onTogglePolicy: (id: string) => void;
  onUpdateEmail: (contactId: string, email: string) => void;
  onApproveDraft: (contactId: string, msgId: string, mode?: OutreachSendMode) => void;
  onSendMessage: (contactId: string, text: string, mode?: OutreachSendMode) => void;
  onOpenPeopleLists: () => void;
  onOpenSettings: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "needs_reply" | "draft_ready" | "confirmed">("all");
  const [draft, setDraft] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = useMemo(
    () => (filter === "all" ? contacts : contacts.filter((c) => c.status === filter)),
    [contacts, filter],
  );

  const active = useMemo(
    () => contacts.find((c) => c.id === selectedId) ?? filtered[0] ?? contacts[0] ?? null,
    [contacts, filtered, selectedId],
  );

  useEffect(() => {
    setEditingEmail(false);
    setEmailInput(active?.person.email ?? "");
  }, [active?.id, active?.person.email]);

  const copyAndOpenSocial = (msgId: string, text: string) => {
    if (!active) return;
    navigator.clipboard?.writeText(text).catch(() => undefined);
    setCopiedId(msgId);
    setTimeout(() => setCopiedId((cur) => (cur === msgId ? null : cur)), 2400);
    window.open(profileOpenUrl(active.person), "_blank", "noopener,noreferrer");
  };

  const emailStatus = channels?.email ?? null;
  const linkedinConnected = Boolean(channels?.linkedin?.connected);
  const xConnected = Boolean(channels?.x?.connected);
  const canSendRealEmail = Boolean(active?.person.email && emailStatus?.configured);
  const canAutoLinkedIn = Boolean(active?.person.platform === "LinkedIn" && linkedinConnected);
  const canAutoX = Boolean(active?.person.platform === "X" && xConnected);
  const defaultSendMode: OutreachSendMode = canAutoLinkedIn
    ? "linkedin_auto"
    : canAutoX
      ? "x_auto"
      : active?.person.email
        ? "email"
        : "manual_social";

  return (
    <div className="tv2-page">
      <div className="tv2-contacts-wrap">
        <div className="tv2-page-head">
          <div>
            <h1>{tr("联系人与外联", "Contacts")}</h1>
            <p className="tv2-page-sub">
              {tr(
                "支持 Email 真实收发、LinkedIn (Unipile) 与 X (官方 OAuth DM) 自动代发与回信闭环",
                "Real Email send & reply plus automated LinkedIn (Unipile) & X (Official OAuth DM) outreach",
              )}
            </p>
          </div>
          <button type="button" className="tv2-btn primary" onClick={onOpenPeopleLists}>
            {tr("+ 浏览精选名单找人", "+ Browse people lists")}
          </button>
        </div>

        <div className="tv2-channels-strip">
          <div className="tv2-channel-card">
            <div className="tv2-channel-card-top">
              <strong>Email</strong>
              <span className={`tv2-channel-dot${emailStatus?.configured ? " on" : ""}`}>
                {emailStatus?.configured ? tr("已就绪", "Ready") : tr("未连接", "Off")}
              </span>
            </div>
            <small>
              {emailStatus?.configured
                ? emailStatus.from_email
                : tr("复用设置里的邮箱授权自动发信与收回信", "Reuse mailbox in Settings for real send & reply")}
            </small>
            <button type="button" className="tv2-btn" style={{ padding: "5px 10px", fontSize: 12 }} onClick={onOpenSettings}>
              {emailStatus?.configured ? tr("管理邮箱", "Manage") : tr("去授权邮箱 →", "Connect Email →")}
            </button>
          </div>

          <div className="tv2-channel-card">
            <div className="tv2-channel-card-top">
              <strong>LinkedIn · Unipile</strong>
              <span className={`tv2-channel-dot${linkedinConnected ? " on" : ""}`}>
                {linkedinConnected ? tr("自动代发已连", "Auto DM") : tr("未授权", "Not connected")}
              </span>
            </div>
            <small>
              {linkedinConnected
                ? channels?.linkedin.display_name || tr("分身可直接代发私信并接收回复", "Twin sends & receives LinkedIn DMs")
                : tr("接入 Unipile 后支持分身直接代发 LinkedIn 私信", "Connect via Unipile for automated LinkedIn DMs")}
            </small>
            <div style={{ display: "flex", gap: 6 }}>
              {linkedinConnected ? (
                <button type="button" className="tv2-btn danger" style={{ padding: "5px 10px", fontSize: 12 }} onClick={onDisconnectLinkedIn}>
                  {tr("断开", "Disconnect")}
                </button>
              ) : (
                <button type="button" className="tv2-btn" style={{ padding: "5px 10px", fontSize: 12 }} onClick={onConnectLinkedIn}>
                  {tr("授权 LinkedIn", "Connect LinkedIn")}
                </button>
              )}
            </div>
          </div>

          <div className="tv2-channel-card">
            <div className="tv2-channel-card-top">
              <strong>X · Official OAuth DM</strong>
              <span className={`tv2-channel-dot${xConnected ? " on" : ""}`}>
                {xConnected ? `@${channels?.x.username || "connected"}` : tr("未授权", "Not connected")}
              </span>
            </div>
            <small>
              {xConnected
                ? tr("已通过官方 OAuth 授权，可直接发/收私信", "Official OAuth connected for X DMs & replies")
                : tr("通过 X 官方 OAuth 授权后分身可直接发私信", "Connect Official X OAuth for automated X DMs")}
            </small>
            <div style={{ display: "flex", gap: 6 }}>
              {xConnected ? (
                <>
                  <button type="button" className="tv2-btn" style={{ padding: "5px 10px", fontSize: 12 }} onClick={onSyncXReplies}>
                    {tr("同步回信", "Sync replies")}
                  </button>
                  <button type="button" className="tv2-btn danger" style={{ padding: "5px 10px", fontSize: 12 }} onClick={onDisconnectX}>
                    {tr("断开", "Disconnect")}
                  </button>
                </>
              ) : (
                <button type="button" className="tv2-btn" style={{ padding: "5px 10px", fontSize: 12 }} onClick={onConnectX}>
                  {tr("授权 X 账号", "Connect X")}
                </button>
              )}
            </div>
          </div>
        </div>

        {channelNotice && (
          <div className="tv2-channel-notice">
            <span>{channelNotice}</span>
            <button type="button" className="t-icon-btn" onClick={onClearChannelNotice} aria-label={tr("关闭", "Dismiss")}>
              ×
            </button>
          </div>
        )}

        <div className="tv2-filter-row">
          {(
            [
              ["all", tr(`全部 (${contacts.length})`, `All (${contacts.length})`)],
              ["needs_reply", tr("需本人回复", "Needs reply")],
              ["draft_ready", tr("草稿待审", "Draft ready")],
              ["confirmed", tr("已确认", "Confirmed")],
            ] as ["all" | "needs_reply" | "draft_ready" | "confirmed", string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`tv2-filter-pill${filter === k ? " on" : ""}`}
              onClick={() => setFilter(k)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="tv2-contacts-grid">
          <aside className="tv2-card tv2-contacts-list-card">
            {filtered.length === 0 ? (
              <div style={{ padding: "14px 6px", display: "flex", flexDirection: "column", gap: 8 }}>
                <strong style={{ fontSize: 13.5, color: "var(--tv2-ink)" }}>
                  {contacts.length === 0
                    ? tr("还没有真实联系人", "No contacts yet")
                    : tr("当前筛选下暂无联系人", "No contacts match this filter")}
                </strong>
                <p className="t-muted" style={{ margin: 0, fontSize: 12.5 }}>
                  {tr(
                    "去「我的分身」搜索投资人/合作伙伴，对真实候选人点击「+ 加入联系人并草拟外联」后就会出现在这里。",
                    "Search for people in My Twin and click '+ Add & draft outreach' on any real candidate to track them here.",
                  )}
                </p>
              </div>
            ) : (
              <div className="tv2-contacts-list">
                {filtered.map((c) => {
                  const b = statusBadge(c.status);
                  const last = c.messages[c.messages.length - 1];
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`tv2-contact-row${active?.id === c.id ? " active" : ""}`}
                      onClick={() => onSelect(c.id)}
                    >
                      <span className={`tv2-avatar-pill${c.unread ? " unread" : ""}`}>
                        {initials(c.person.name)}
                      </span>
                      <div className="tv2-contact-row-body">
                        <div className="tv2-contact-row-top">
                          <strong>{c.person.name}</strong>
                          <small>{c.updatedAt}</small>
                        </div>
                        <small className="tv2-contact-row-sub">
                          {c.person.org} · {c.person.email ? "Email" : c.person.platform}
                        </small>
                        <p>{last?.text ?? c.goal}</p>
                        <div style={{ marginTop: 6 }}>
                          <span className={`tv2-status-tag ${b.cls}`}>
                            <i />
                            {b.text}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </aside>

          <section className="tv2-card tv2-contact-main-card">
            {!active ? (
              <p className="t-muted">{tr("选择左侧联系人查看详情。", "Select a contact to inspect their thread.")}</p>
            ) : (
              <div className="tv2-contact-detail">
                <div className="tv2-app-head">
                  <div className="tv2-person-id">
                    <span className="tv2-avatar-pill">{initials(active.person.name)}</span>
                    <div>
                      <div className="tv2-app-title-row">
                        <h2>{active.person.name}</h2>
                        <span className="t-badge">{active.person.platform}</span>
                        {active.person.via && (
                          <span className="tv2-warm-tag">
                            {tr(`熟人路径 · ${active.person.via}`, `Warm via ${active.person.via}`)}
                          </span>
                        )}
                      </div>
                      <p className="t-muted" style={{ margin: "2px 0 0" }}>
                        {tr(active.person.roleZh, active.person.roleEn)} · {active.person.org}
                        {active.person.location ? ` · ${active.person.location}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="tv2-head-actions">
                    <button
                      type="button"
                      className="tv2-btn"
                      onClick={() => onTogglePolicy(active.id)}
                    >
                      {active.policy === "draft_review"
                        ? tr("策略：草稿待审", "Policy: Review drafts")
                        : tr("策略：自动跟进", "Policy: Auto follow-up")}
                    </button>
                    <button
                      type="button"
                      className={`tv2-btn${active.takeOver ? "" : " primary"}`}
                      onClick={() => onToggleTakeOver(active.id)}
                    >
                      {active.takeOver ? tr("交回分身协助", "Twin assists") : tr("本人接管", "Take over")}
                    </button>
                  </div>
                </div>

                <div className="tv2-outreach-channel-bar">
                  <div className="tv2-channel-item">
                    <small>{tr("对方邮箱", "Recipient email")}</small>
                    {editingEmail ? (
                      <form
                        className="tv2-inline-email-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          onUpdateEmail(active.id, emailInput.trim());
                          setEditingEmail(false);
                        }}
                      >
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="name@company.com"
                          autoFocus
                        />
                        <button type="submit" className="tv2-btn primary" style={{ padding: "4px 10px", fontSize: 12 }}>
                          {tr("保存", "Save")}
                        </button>
                        <button
                          type="button"
                          className="tv2-btn"
                          style={{ padding: "4px 9px", fontSize: 12 }}
                          onClick={() => setEditingEmail(false)}
                        >
                          {tr("取消", "Cancel")}
                        </button>
                      </form>
                    ) : (
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        {active.person.email ? (
                          <span className="tv2-email-tag">{active.person.email}</span>
                        ) : (
                          <span className="t-muted" style={{ fontSize: 12.5 }}>
                            {tr("暂无邮箱（可手动补充以开启邮件直发）", "No email yet — add one to send directly")}
                          </span>
                        )}
                        <button
                          type="button"
                          className="tv2-inline-link"
                          onClick={() => {
                            setEmailInput(active.person.email ?? "");
                            setEditingEmail(true);
                          }}
                        >
                          {active.person.email ? tr("修改", "Edit") : tr("+ 补充邮箱", "+ Add email")}
                        </button>
                      </div>
                    )}
                  </div>
                  <a
                    className="tv2-btn"
                    style={{ padding: "5px 11px", fontSize: 12 }}
                    href={profileOpenUrl(active.person)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {tr(`打开 ${active.person.platform} 主页 ↗`, `Open ${active.person.platform} ↗`)}
                  </a>
                </div>

                <div className="tv2-panel-meta-box">
                  <small>{tr("匹配证据", "Match evidence")}</small>
                  <p className="tv2-person-evidence" style={{ margin: "4px 0 0" }}>
                    {tr(active.person.evidenceZh, active.person.evidenceEn)}
                  </p>
                </div>

                <div className="tv2-outreach-thread">
                  {active.messages.map((m) => {
                    const receipt = deliveryBadge(m);
                    return (
                      <div key={m.id} className={`tv2-outreach-msg ${m.sender} ${m.status ?? ""}`}>
                        <div className="tv2-outreach-msg-head">
                          <span>
                            {m.sender === "contact"
                              ? active.person.name
                              : m.sender === "me"
                                ? tr("我（亲自发送）", "You (direct)")
                                : tr("我的分身", "My Twin")}
                          </span>
                          <small>{m.at}</small>
                        </div>
                        <p>{m.text}</p>
                        {receipt && (
                          <span className={`tv2-delivery-badge ${receipt.cls}`}>{receipt.text}</span>
                        )}
                        {m.status === "draft" && (
                          <div className="tv2-action-row" style={{ marginTop: 8 }}>
                            {canAutoLinkedIn && (
                              <button
                                type="button"
                                className="tv2-btn primary"
                                onClick={() => onApproveDraft(active.id, m.id, "linkedin_auto")}
                              >
                                {tr("批准并自动发 LinkedIn 私信", "Approve & send LinkedIn DM")}
                              </button>
                            )}
                            {canAutoX && (
                              <button
                                type="button"
                                className="tv2-btn primary"
                                onClick={() => onApproveDraft(active.id, m.id, "x_auto")}
                              >
                                {tr("批准并自动发 X 私信", "Approve & send X DM")}
                              </button>
                            )}
                            {active.person.email && (
                              <button
                                type="button"
                                className={`tv2-btn${canAutoLinkedIn || canAutoX ? "" : " primary"}`}
                                onClick={() => onApproveDraft(active.id, m.id, "email")}
                              >
                                {emailStatus?.configured
                                  ? tr("批准并发送真实邮件", "Approve & send email")
                                  : tr("批准并发送（需先授权邮箱）", "Approve & send email")}
                              </button>
                            )}
                            <button
                              type="button"
                              className={`tv2-btn${canAutoLinkedIn || canAutoX || active.person.email ? "" : " primary"}`}
                              onClick={() => copyAndOpenSocial(m.id, m.text)}
                            >
                              {copiedId === m.id
                                ? tr("✓ 已复制，正在打开主页…", "✓ Copied & opening profile…")
                                : tr(`复制话术并打开 ${active.person.platform} ↗`, `Copy & open ${active.person.platform} ↗`)}
                            </button>
                            <button
                              type="button"
                              className="tv2-btn"
                              onClick={() => onApproveDraft(active.id, m.id, "manual_social")}
                            >
                              {tr("标记已发送", "Mark as sent")}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="tv2-composer-delivery-hint">
                  {canAutoLinkedIn
                    ? tr("将通过已授权的 LinkedIn (Unipile) 直接代发私信，对方回复会自动回流", "Sends directly via connected LinkedIn (Unipile) — replies sync back automatically")
                    : canAutoX
                      ? tr("将通过已授权的 X 官方 OAuth DM API 直接代发私信", "Sends directly via connected Official X OAuth DM API")
                      : canSendRealEmail
                        ? tr(
                            `将通过 ${emailStatus?.from_email} 真实发送邮件至 ${active.person.email}（对方回信会自动回到此对话流）`,
                            `Sends real email via ${emailStatus?.from_email} to ${active.person.email} (replies sync back here)`,
                          )
                        : active.person.email
                          ? tr(
                              `已填收件邮箱 ${active.person.email}，在「设置 → 邮箱」授权后即可真实发信`,
                              `Recipient ${active.person.email} saved — connect your mailbox in Settings to send live`,
                            )
                          : tr(
                              `未授权自动通道：发送仅记录在本地对话流，或用上方按钮一键复制去 ${active.person.platform} 粘贴发送`,
                              `No automated channel active yet: messages save to log, or use Copy & open ${active.person.platform} above`,
                            )}
                </div>

                <form
                  className="tv2-outreach-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    onSendMessage(active.id, draft.trim(), defaultSendMode);
                    setDraft("");
                  }}
                >
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={
                      active.takeOver
                        ? tr("你已接管此对话，直接发送回复…", "You took over this thread — write your reply…")
                        : tr("给对方发消息，或补充外联要求…", "Reply directly or refine this outreach…")
                    }
                  />
                  <button type="submit" className="tv2-btn primary" disabled={!draft.trim()}>
                    {canAutoLinkedIn
                      ? tr("发 LinkedIn", "Send DM")
                      : canAutoX
                        ? tr("发 X 私信", "Send X DM")
                        : canSendRealEmail
                          ? tr("发邮件", "Send email")
                          : tr("发送", "Send")}
                  </button>
                </form>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
