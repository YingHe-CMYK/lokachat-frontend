import React, { useMemo, useRef, useState } from "react";
import { tr } from "../i18n";
import {
  PEOPLE_CATALOG,
  type AudienceKind,
  type ContactRecord,
  type PersonCandidate,
  type SearchResultBundle,
} from "./peopleData";

export type PeoplePanelView = "results" | "lists" | "contact";

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

function kindText(kind: AudienceKind) {
  if (kind === "investors") return tr("投资人", "Investor");
  if (kind === "projects") return tr("项目方", "Project team");
  if (kind === "partners") return tr("合作伙伴", "Partner");
  return tr("试用用户", "User");
}

export default function PeoplePanel({
  view,
  width,
  onResize,
  search,
  contacts,
  activeContactId,
  onChangeView,
  onSelectContact,
  onAddContact,
  onToggleTakeOver,
  onApproveDraft,
  onSendMessage,
  onClose,
}: {
  view: PeoplePanelView;
  width: number;
  onResize: (nextWidth: number) => void;
  search: SearchResultBundle | null;
  contacts: ContactRecord[];
  activeContactId: string | null;
  onChangeView: (v: PeoplePanelView) => void;
  onSelectContact: (contactId: string) => void;
  onAddContact: (person: PersonCandidate, goal?: string) => void;
  onToggleTakeOver: (contactId: string) => void;
  onApproveDraft: (contactId: string, msgId: string) => void;
  onSendMessage: (contactId: string, text: string) => void;
  onClose: () => void;
}) {
  const [listFilter, setListFilter] = useState<"all" | AudienceKind>("all");
  const [listQuery, setListQuery] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [widened, setWidened] = useState(false);
  const draggingRef = useRef(false);

  const activeContact = useMemo(
    () => contacts.find((c) => c.id === activeContactId) ?? null,
    [contacts, activeContactId],
  );

  const contactByPersonId = useMemo(() => {
    const map = new Map<string, ContactRecord>();
    for (const c of contacts) map.set(c.person.id, c);
    return map;
  }, [contacts]);

  const filteredList = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    return PEOPLE_CATALOG.filter((p) => {
      if (listFilter !== "all" && p.kind !== listFilter) return false;
      if (!q) return true;
      return `${p.name} ${p.roleZh} ${p.roleEn} ${p.org} ${p.evidenceZh} ${p.evidenceEn}`.toLowerCase().includes(q);
    });
  }, [listFilter, listQuery]);

  const startDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    draggingRef.current = true;
    const startX = e.clientX;
    const startW = width;
    const onMove = (ev: PointerEvent) => {
      if (!draggingRef.current) return;
      const next = Math.max(340, Math.min(680, startW + (startX - ev.clientX)));
      onResize(next);
    };
    const onUp = () => {
      draggingRef.current = false;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const title =
    view === "results"
      ? tr("找人结果", "Search results")
      : view === "lists"
        ? tr("精选名单", "People lists")
        : activeContact?.person.name ?? tr("联系人详情", "Contact");

  return (
    <aside
      className="tv2-right-panel"
      style={{ width: widened ? Math.max(width, 580) : width }}
      aria-label={title}
    >
      <div
        className="tv2-panel-resizer"
        role="separator"
        aria-orientation="vertical"
        aria-label={tr("拖动调整右侧栏宽度", "Resize detail panel")}
        onPointerDown={startDrag}
      />

      <div className="tv2-panel-head">
        <div className="tv2-panel-title-wrap">
          {view === "contact" && (
            <button
              type="button"
              className="t-icon-btn"
              title={tr("返回", "Back")}
              aria-label={tr("返回", "Back")}
              onClick={() => onChangeView(search ? "results" : "lists")}
            >
              ‹
            </button>
          )}
          <h2>{title}</h2>
        </div>
        <div className="tv2-panel-actions">
          <div className="tv2-panel-tabs" role="tablist">
            {search && (
              <button
                type="button"
                role="tab"
                aria-selected={view === "results"}
                className={view === "results" ? "on" : ""}
                onClick={() => onChangeView("results")}
              >
                {tr("结果", "Results")}
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={view === "lists"}
              className={view === "lists" ? "on" : ""}
              onClick={() => onChangeView("lists")}
            >
              {tr("名单", "Lists")}
            </button>
          </div>
          <button
            type="button"
            className="t-icon-btn"
            title={widened ? tr("恢复宽度", "Restore width") : tr("加宽面板", "Widen panel")}
            aria-label={widened ? tr("恢复宽度", "Restore width") : tr("加宽面板", "Widen panel")}
            onClick={() => setWidened((w) => !w)}
          >
            ⇔
          </button>
          <button
            type="button"
            className="t-icon-btn"
            title={tr("收起面板", "Close panel")}
            aria-label={tr("收起面板", "Close panel")}
            onClick={onClose}
          >
            ×
          </button>
        </div>
      </div>

      <div className="tv2-panel-body">
        {view === "results" && search && (
          <>
            <div className="tv2-panel-meta-box">
              <small>{tr("当前检索需求", "Active search")}</small>
              <strong>{search.query}</strong>
              <div className="t-chip-row" style={{ marginTop: 8 }}>
                {search.criteria.map((c) => (
                  <span key={c} className="t-chip">{c}</span>
                ))}
              </div>
            </div>

            <div className="tv2-people-list">
              {search.matches.map((p) => {
                const existing = contactByPersonId.get(p.id);
                return (
                  <article key={p.id} className="tv2-person-card">
                    <div className="tv2-person-top">
                      <div className="tv2-person-id">
                        <span className="tv2-avatar-pill">{initials(p.name)}</span>
                        <div style={{ minWidth: 0 }}>
                          <strong>{p.name}</strong>
                          <small>{tr(p.roleZh, p.roleEn)} · {p.org}</small>
                        </div>
                      </div>
                      <span className="t-badge">{p.platform}</span>
                    </div>

                    <p className="tv2-person-evidence">{tr(p.evidenceZh, p.evidenceEn)}</p>

                    <div className="tv2-person-meta">
                      <span>{p.location}</span>
                      {p.via && <span className="tv2-warm-tag">{tr(`熟人路径 · ${p.via}`, `Warm via ${p.via}`)}</span>}
                    </div>

                    <div className="tv2-person-verify">
                      {tr("待核实：", "To verify: ")}
                      {tr(p.verifyZh, p.verifyEn)}
                    </div>

                    <div className="tv2-person-actions">
                      {existing ? (
                        <button
                          type="button"
                          className="tv2-btn"
                          onClick={() => {
                            onSelectContact(existing.id);
                            onChangeView("contact");
                          }}
                        >
                          {tr("查看往来与草稿 →", "Open outreach →")}
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="tv2-btn primary"
                          onClick={() => onAddContact(p, search.query)}
                        >
                          {tr("+ 加入联系人并草拟外联", "+ Add & draft outreach")}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {view === "lists" && (
          <>
            <input
              className="tv2-search"
              type="search"
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
              placeholder={tr("搜索姓名、机构或领域…", "Filter by name, org, or topic…")}
            />
            <div className="tv2-filter-row">
              {(
                [
                  ["all", tr("全部", "All")],
                  ["investors", tr("投资人", "Investors")],
                  ["projects", tr("项目方", "Projects")],
                  ["partners", tr("合作", "Partners")],
                  ["users", tr("用户", "Users")],
                ] as ["all" | AudienceKind, string][]
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  className={`tv2-filter-pill${listFilter === k ? " on" : ""}`}
                  onClick={() => setListFilter(k)}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="tv2-people-list">
              {filteredList.map((p) => {
                const existing = contactByPersonId.get(p.id);
                return (
                  <article key={p.id} className="tv2-person-card">
                    <div className="tv2-person-top">
                      <div className="tv2-person-id">
                        <span className="tv2-avatar-pill">{initials(p.name)}</span>
                        <div style={{ minWidth: 0 }}>
                          <strong>{p.name}</strong>
                          <small>{tr(p.roleZh, p.roleEn)} · {p.org}</small>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`tv2-btn${existing ? "" : " primary"}`}
                        style={{ padding: "5px 11px", fontSize: 12 }}
                        onClick={() => {
                          if (existing) {
                            onSelectContact(existing.id);
                            onChangeView("contact");
                          } else {
                            onAddContact(p);
                          }
                        }}
                      >
                        {existing ? tr("查看", "Open") : tr("+ 联络", "+ Add")}
                      </button>
                    </div>
                    <p className="tv2-person-evidence">{tr(p.evidenceZh, p.evidenceEn)}</p>
                    <div className="tv2-person-meta">
                      <span>{kindText(p.kind)}</span>
                      <span>{p.platform} · {p.location}</span>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}

        {view === "contact" && activeContact && (
          <div className="tv2-contact-detail">
            <div className="tv2-panel-meta-box">
              <div className="tv2-person-top">
                <div className="tv2-person-id">
                  <span className="tv2-avatar-pill">{initials(activeContact.person.name)}</span>
                  <div>
                    <strong>{activeContact.person.name}</strong>
                    <small>{tr(activeContact.person.roleZh, activeContact.person.roleEn)} · {activeContact.person.org}</small>
                  </div>
                </div>
                <span className="t-badge">{activeContact.person.platform}</span>
              </div>
              <p className="tv2-person-evidence" style={{ marginTop: 8 }}>
                {tr(activeContact.person.evidenceZh, activeContact.person.evidenceEn)}
              </p>
              <div className="tv2-takeover-bar">
                <div>
                  <strong>
                    {activeContact.takeOver
                      ? tr("当前：本人接管中", "Mode: Taken over by you")
                      : tr("当前：分身协助草拟", "Mode: Twin assists")}
                  </strong>
                  <small>
                    {activeContact.takeOver
                      ? tr("分身自动回复已暂停，你可直接发送消息", "Twin auto-replies paused while you reply directly")
                      : tr("涉及条款或承诺时，分身会生成草稿等你确认", "Sensitive terms or commitments always wait for approval")}
                  </small>
                </div>
                <button
                  type="button"
                  className={`tv2-btn${activeContact.takeOver ? "" : " primary"}`}
                  onClick={() => onToggleTakeOver(activeContact.id)}
                >
                  {activeContact.takeOver ? tr("交回分身协助", "Twin assists") : tr("本人接管", "Take over")}
                </button>
              </div>
            </div>

            <div className="tv2-outreach-thread">
              {activeContact.messages.map((m) => (
                <div key={m.id} className={`tv2-outreach-msg ${m.sender} ${m.status ?? ""}`}>
                  <div className="tv2-outreach-msg-head">
                    <span>
                      {m.sender === "contact"
                        ? activeContact.person.name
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
                        onClick={() => onApproveDraft(activeContact.id, m.id)}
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
                if (!replyDraft.trim()) return;
                onSendMessage(activeContact.id, replyDraft.trim());
                setReplyDraft("");
              }}
            >
              <input
                value={replyDraft}
                onChange={(e) => setReplyDraft(e.target.value)}
                placeholder={
                  activeContact.takeOver
                    ? tr("以本人身份直接回复…", "Reply directly as yourself…")
                    : tr("补充指示或直接回复…", "Send a reply or guidance…")
                }
              />
              <button type="submit" className="tv2-btn primary" disabled={!replyDraft.trim()}>
                {tr("发送", "Send")}
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
}
