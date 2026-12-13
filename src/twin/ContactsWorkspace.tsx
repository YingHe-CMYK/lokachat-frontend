import React, { useEffect, useMemo, useState } from "react";
import { tr } from "../i18n";
import type { ContactRecord, OutreachMessage } from "./peopleData";
import { profileOpenUrl, type EmailChannelStatus } from "./peopleApi";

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
  if (m.delivery_status === "received_email") {
    return { cls: "ok", text: tr("← 来自对方回信", "← Email reply") };
  }
  if (m.delivery_status === "manual_social") {
    return { cls: "ok", text: tr("✓ 已标记站外私信发送", "✓ Marked sent on social") };
  }
  if (m.delivery_status === "email_failed") {
    return {
      cls: "err",
      text: tr(
        `⚠ 邮件发送失败：${m.delivery_error || "请检查邮箱配置"}`,
        `⚠ Email failed: ${m.delivery_error || "check email settings"}`,
      ),
    };
  }
  return null;
}

export default function ContactsWorkspace({
  contacts,
  selectedId,
  emailStatus,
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
  emailStatus: EmailChannelStatus | null;
  onSelect: (id: string) => void;
  onToggleTakeOver: (id: string) => void;
  onTogglePolicy: (id: string) => void;
  onUpdateEmail: (contactId: string, email: string) => void;
  onApproveDraft: (contactId: string, msgId: string, mode?: "email" | "manual_social") => void;
  onSendMessage: (contactId: string, text: string, mode?: "email" | "manual_social") => void;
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

  const canSendRealEmail = Boolean(active?.person.email && emailStatus?.configured);

  return (
    <div className="tv2-page">
      <div className="tv2-contacts-wrap">
        <div className="tv2-page-head">
          <div>
            <h1>{tr("联系人与外联", "Contacts")}</h1>
            <p className="tv2-page-sub">
              {tr(
                "支持真实邮件收发闭环与 LinkedIn / X 防封号一键外联；随时可「本人接管」或交回分身协助",
                "Real Email send & reply loop plus safe one-click LinkedIn / X outreach — switch between Twin assists and Take over anytime",
              )}
            </p>
          </div>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            {emailStatus?.configured ? (
              <span className="tv2-email-channel-pill ready">
                <i />
                {tr(`发信邮箱就绪：${emailStatus.from_email}`, `Email ready: ${emailStatus.from_email}`)}
              </span>
            ) : (
              <button
                type="button"
                className="tv2-btn"
                onClick={onOpenSettings}
                title={tr("去设置里授权邮箱即可开启真实邮件收发", "Connect your mailbox in Settings to enable real Email send & reply")}
              >
                {tr("未连发信邮箱 · 去授权 →", "Connect Email in Settings →")}
              </button>
            )}
            <button type="button" className="tv2-btn primary" onClick={onOpenPeopleLists}>
              {tr("+ 浏览精选名单找人", "+ Browse people lists")}
            </button>
          </div>
        </div>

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
              <p className="t-muted">{tr("当前筛选下暂无联系人。", "No contacts match this filter.")}</p>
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
                            {active.person.email && (
                              <button
                                type="button"
                                className="tv2-btn primary"
                                onClick={() => onApproveDraft(active.id, m.id, "email")}
                              >
                                {emailStatus?.configured
                                  ? tr("批准并发送真实邮件", "Approve & send email")
                                  : tr("批准并发送（需先授权邮箱）", "Approve & send email")}
                              </button>
                            )}
                            <button
                              type="button"
                              className={`tv2-btn${active.person.email ? "" : " primary"}`}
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
                  {canSendRealEmail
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
                          `未填邮箱：发送仅记录在本地对话流，或用上方按钮一键复制去 ${active.person.platform} 粘贴发送`,
                          `No email yet: messages save to log, or use Copy & open ${active.person.platform} above`,
                        )}
                </div>

                <form
                  className="tv2-outreach-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    onSendMessage(active.id, draft.trim(), active.person.email ? "email" : "manual_social");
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
                    {canSendRealEmail ? tr("发邮件", "Send email") : tr("发送", "Send")}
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
