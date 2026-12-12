import React, { useMemo, useState } from "react";
import { tr } from "../i18n";
import type { ContactRecord } from "./peopleData";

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

export default function ContactsWorkspace({
  contacts,
  selectedId,
  onSelect,
  onToggleTakeOver,
  onTogglePolicy,
  onApproveDraft,
  onSendMessage,
  onOpenPeopleLists,
}: {
  contacts: ContactRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onToggleTakeOver: (id: string) => void;
  onTogglePolicy: (id: string) => void;
  onApproveDraft: (contactId: string, msgId: string) => void;
  onSendMessage: (contactId: string, text: string) => void;
  onOpenPeopleLists: () => void;
}) {
  const [filter, setFilter] = useState<"all" | "needs_reply" | "draft_ready" | "confirmed">("all");
  const [draft, setDraft] = useState("");

  const filtered = useMemo(
    () => (filter === "all" ? contacts : contacts.filter((c) => c.status === filter)),
    [contacts, filter],
  );

  const active = useMemo(
    () => contacts.find((c) => c.id === selectedId) ?? filtered[0] ?? contacts[0] ?? null,
    [contacts, filtered, selectedId],
  );

  return (
    <div className="tv2-page">
      <div className="tv2-contacts-wrap">
        <div className="tv2-page-head">
          <div>
            <h1>{tr("联系人与外联", "Contacts")}</h1>
            <p className="tv2-page-sub">
              {tr(
                "查看分身帮你找到并触达的联系人、往来记录与草稿；随时一键「本人接管」或交回分身协助",
                "Track everyone your Twin reached out to, review drafts, and switch between Twin assists and Take over anytime",
              )}
            </p>
          </div>
          <button type="button" className="tv2-btn primary" onClick={onOpenPeopleLists}>
            {tr("+ 浏览精选名单找人", "+ Browse people lists")}
          </button>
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
                          {c.person.org} · {c.person.platform}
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
                        {tr(active.person.roleZh, active.person.roleEn)} · {active.person.org} · {active.person.location}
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

                <div className="tv2-panel-meta-box">
                  <small>{tr("匹配证据", "Match evidence")}</small>
                  <p className="tv2-person-evidence" style={{ margin: "4px 0 0" }}>
                    {tr(active.person.evidenceZh, active.person.evidenceEn)}
                  </p>
                </div>

                <div className="tv2-outreach-thread">
                  {active.messages.map((m) => (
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
                      {m.status === "draft" && (
                        <div className="tv2-action-row" style={{ marginTop: 6 }}>
                          <button
                            type="button"
                            className="tv2-btn primary"
                            onClick={() => onApproveDraft(active.id, m.id)}
                          >
                            {tr("批准并发送", "Approve & send")}
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                <form
                  className="tv2-outreach-composer"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!draft.trim()) return;
                    onSendMessage(active.id, draft.trim());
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
                    {tr("发送", "Send")}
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
