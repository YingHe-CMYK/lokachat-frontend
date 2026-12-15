import React, { useMemo, useRef, useState } from "react";
import { tr } from "../i18n";
import {
  PEOPLE_CATALOG,
  type AudienceKind,
  type ContactRecord,
  type PersonCandidate,
} from "./peopleData";
import {
  profileOpenUrl,
  type EditableCriterion,
  type EmailChannelStatus,
  type EnrichedCandidate,
  type LiveSearchResult,
  type OutreachSendMode,
  type PeoplePlan,
  type PeopleSchedule,
  type RankingPref,
  type ScheduleCadence,
} from "./peopleApi";

import CloudBrowserPanel from "./CloudBrowserPanel";
import type { CloudBrowserSession } from "./agentApi";

export type PeoplePanelView = "plan" | "results" | "lists" | "schedules" | "contact" | "browser";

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

function providerLabel(key: string) {
  const k = key.toLowerCase();
  if (k === "exa") return "Exa";
  if (k === "searxng") return "SearXNG";
  if (k === "firecrawl") return "Firecrawl";
  if (k === "apollo") return "Apollo";
  if (k === "hunter") return "Hunter";
  if (k === "curated") return tr("精选库", "Curated");
  return key;
}

export default function PeoplePanel({
  view,
  width,
  onResize,
  draftPlan,
  search,
  searching,
  rankingPref,
  schedules,
  runningScheduleId,
  contacts,
  activeContactId,
  emailStatus,
  onChangeView,
  onUpdateDraftPlan,
  onExecutePlan,
  onEditCriteriaFromSearch,
  onChangeRankingPref,
  onCreateSchedule,
  onRunScheduleNow,
  onDeleteSchedule,
  onSelectContact,
  onAddContact,
  onBatchAddContacts,
  onToggleTakeOver,
  onUpdateEmail,
  onApproveDraft,
  onSendMessage,
  onQuickConnectEmail,
  onOpenInCloudBrowser,
  browserSession,
  browserBusy,
  onBrowserNavigate,
  onBrowserTakeoverStart,
  onBrowserTakeoverResume,
  onBrowserCloseSession,
  onClose,
}: {
  view: PeoplePanelView;
  width: number;
  onResize: (nextWidth: number) => void;
  draftPlan: PeoplePlan | null;
  search: LiveSearchResult | null;
  searching: boolean;
  rankingPref: RankingPref;
  schedules: PeopleSchedule[];
  runningScheduleId: string | null;
  contacts: ContactRecord[];
  activeContactId: string | null;
  emailStatus: EmailChannelStatus | null;
  onChangeView: (v: PeoplePanelView) => void;
  onUpdateDraftPlan: (next: PeoplePlan) => void;
  onExecutePlan: (plan: PeoplePlan) => void;
  onEditCriteriaFromSearch: () => void;
  onChangeRankingPref: (pref: RankingPref) => void;
  onCreateSchedule: (cadence: ScheduleCadence) => Promise<void>;
  onRunScheduleNow: (scheduleId: string) => void;
  onDeleteSchedule: (scheduleId: string) => void;
  onSelectContact: (contactId: string) => void;
  onAddContact: (person: EnrichedCandidate | PersonCandidate, goal?: string) => void;
  onBatchAddContacts?: (people: (EnrichedCandidate | PersonCandidate)[], goal?: string) => Promise<void>;
  onToggleTakeOver: (contactId: string) => void;
  onUpdateEmail: (contactId: string, email: string) => void;
  onApproveDraft: (contactId: string, msgId: string, mode?: OutreachSendMode) => void;
  onSendMessage: (contactId: string, text: string, mode?: OutreachSendMode) => void;
  onQuickConnectEmail?: () => void;
  onOpenInCloudBrowser?: (url: string, draftText?: string) => void;
  browserSession?: CloudBrowserSession | null;
  browserBusy?: boolean;
  onBrowserNavigate?: (url: string) => void;
  onBrowserTakeoverStart?: () => void;
  onBrowserTakeoverResume?: () => void;
  onBrowserCloseSession?: () => void;
  onClose: () => void;
}) {
  const [listFilter, setListFilter] = useState<"all" | AudienceKind>("all");
  const [listQuery, setListQuery] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [widened, setWidened] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [batchBusy, setBatchBusy] = useState(false);
  const [newCritText, setNewCritText] = useState("");
  const [trackingOpen, setTrackingOpen] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailInput, setEmailInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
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

  const matchingSchedule = useMemo(() => {
    if (!search) return null;
    const q = search.query.trim().toLowerCase();
    return schedules.find((s) => s.query.trim().toLowerCase() === q) ?? null;
  }, [search, schedules]);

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
      const next = Math.max(360, Math.min(700, startW + (startX - ev.clientX)));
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

  const updateCriterion = (id: string, patch: Partial<EditableCriterion>) => {
    if (!draftPlan) return;
    onUpdateDraftPlan({
      ...draftPlan,
      criteria: draftPlan.criteria.map((c) => (c.id === id ? { ...c, ...patch } : c)),
    });
  };

  const removeCriterion = (id: string) => {
    if (!draftPlan) return;
    onUpdateDraftPlan({
      ...draftPlan,
      criteria: draftPlan.criteria.filter((c) => c.id !== id),
    });
  };

  const addCriterion = () => {
    if (!draftPlan) return;
    const txt = newCritText.trim();
    if (!txt) return;
    onUpdateDraftPlan({
      ...draftPlan,
      criteria: [...draftPlan.criteria, { id: `c_${Date.now()}`, text: txt, required: true }],
    });
    setNewCritText("");
  };

  const toggleAutoTrack = async () => {
    if (matchingSchedule) {
      setTrackingOpen((o) => !o);
      return;
    }
    await onCreateSchedule("daily");
  };

  const showBack =
    view === "contact" || (view === "plan" && Boolean(search)) || (view === "lists" && Boolean(search));

  const handleBack = () => {
    if (view === "contact") onChangeView(search ? "results" : "lists");
    else if (view === "plan" && search) onChangeView("results");
    else if (view === "lists" && search) onChangeView("results");
  };

  const title =
    view === "browser"
      ? tr("分身的电脑 · 云端浏览器", "Twin's Computer")
      : view === "plan"
        ? tr("找人条件", "Search criteria")
        : view === "results"
          ? tr("找人结果", "People found")
          : view === "lists"
            ? tr("精选名单", "People lists")
            : activeContact?.person.name ?? tr("联系人详情", "Contact");

  return (
    <aside
      className="tv2-right-panel"
      style={{ width: widened ? Math.max(width, 600) : width }}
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
          {showBack && (
            <button
              type="button"
              className="t-icon-btn"
              title={tr("返回", "Back")}
              aria-label={tr("返回", "Back")}
              onClick={handleBack}
            >
              ‹
            </button>
          )}
          <h2>{title}</h2>
        </div>
        <div className="tv2-panel-actions">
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
        {view === "browser" && (
          <CloudBrowserPanel
            session={browserSession ?? null}
            busy={Boolean(browserBusy)}
            onNavigate={(url) => onBrowserNavigate?.(url)}
            onTakeoverStart={() => onBrowserTakeoverStart?.()}
            onTakeoverResume={() => onBrowserTakeoverResume?.()}
            onCloseSession={() => onBrowserCloseSession?.()}
          />
        )}

        {view === "plan" && draftPlan && (
          <div className="tv2-plan-card">
            <div className="tv2-plan-block">
              <small>{tr("你想找什么样的人", "Who are you looking for")}</small>
              <input
                className="tv2-search"
                value={draftPlan.query}
                onChange={(e) => onUpdateDraftPlan({ ...draftPlan, query: e.target.value })}
                placeholder={tr("描述目标人群、赛道、阶段或背景…", "Describe role, domain, stage, or background…")}
              />
              <div className="tv2-filter-row" style={{ marginTop: 6 }}>
                {(
                  [
                    ["all", tr("不限", "Any")],
                    ["investors", tr("投资人", "Investors")],
                    ["projects", tr("项目方", "Projects")],
                    ["partners", tr("合作", "Partners")],
                    ["users", tr("用户", "Users")],
                  ] as [AudienceKind | "all", string][]
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    className={`tv2-filter-pill${draftPlan.kind === k ? " on" : ""}`}
                    onClick={() => onUpdateDraftPlan({ ...draftPlan, kind: k })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="tv2-plan-block">
              <div className="tv2-plan-block-head">
                <small>{tr("筛选条件", "Criteria")}</small>
                <span className="tv2-plan-hint">
                  {tr("必选过滤 · 加分排序", "Required filters · Preference ranks")}
                </span>
              </div>

              <div className="tv2-criteria-list">
                {draftPlan.criteria.map((c) => (
                  <div key={c.id} className="tv2-criterion-row">
                    <input
                      value={c.text}
                      onChange={(e) => updateCriterion(c.id, { text: e.target.value })}
                      aria-label={tr("条件内容", "Criterion text")}
                    />
                    <button
                      type="button"
                      className={`tv2-req-toggle${c.required ? " required" : ""}`}
                      onClick={() => updateCriterion(c.id, { required: !c.required })}
                    >
                      {c.required ? tr("必选", "Required") : tr("加分", "Preference")}
                    </button>
                    <button
                      type="button"
                      className="tv2-crit-del"
                      onClick={() => removeCriterion(c.id)}
                      aria-label={tr("删除条件", "Remove criterion")}
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>

              <div className="tv2-add-crit-row">
                <input
                  value={newCritText}
                  onChange={(e) => setNewCritText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addCriterion();
                    }
                  }}
                  placeholder={tr("补充一条条件…", "Add a criterion…")}
                />
                <button
                  type="button"
                  className="tv2-btn"
                  disabled={!newCritText.trim()}
                  onClick={addCriterion}
                >
                  {tr("+ 添加", "+ Add")}
                </button>
              </div>
            </div>

            <div className="tv2-plan-footer">
              <button
                type="button"
                className="tv2-btn primary"
                style={{ width: "100%", padding: "10px 14px", fontSize: 13.5 }}
                disabled={searching || !draftPlan.query.trim()}
                onClick={() => onExecutePlan(draftPlan)}
              >
                {searching
                  ? tr("正在多源检索与核验…", "Searching & verifying…")
                  : tr("开始找人", "Search people")}
              </button>
            </div>
          </div>
        )}

        {view === "results" && searching && !search && (
          <div className="tv2-panel-meta-box" style={{ textAlign: "center", padding: "28px 16px" }}>
            <strong style={{ display: "block", marginBottom: 6 }}>
              {tr("分身正在全网检索并核验候选人…", "Finding & verifying matched people…")}
            </strong>
            <small className="t-muted">
              {tr("正在自动比对背景、主页与联系方式，马上呈现结果", "Matching profiles, evidence, and contact paths")}
            </small>
          </div>
        )}

        {view === "results" && search && (
          <>
            <div className="tv2-panel-meta-box">
              <div className="tv2-meta-head-row">
                <div className="tv2-provider-row" style={{ marginTop: 0 }}>
                  {searching && (
                    <span className="tv2-provider-chip">{tr("检索中…", "Searching…")}</span>
                  )}
                  {search.providers_used.map((prov) => (
                    <span key={prov} className="tv2-provider-chip">
                      {providerLabel(prov)}
                    </span>
                  ))}
                </div>
              </div>
              <strong style={{ display: "block", marginTop: 4 }}>{search.query}</strong>

              <div className="tv2-autotrack-row">
                <button
                  type="button"
                  className={`tv2-autotrack-btn${matchingSchedule ? " on" : ""}`}
                  onClick={() => void toggleAutoTrack()}
                >
                  <i />
                  {matchingSchedule
                    ? tr("每日自动追踪中 ▾", "Tracking daily ▾")
                    : tr("开启每日自动追踪", "Auto-track daily")}
                </button>
                {schedules.length > 0 && !matchingSchedule && (
                  <button
                    type="button"
                    className="tv2-inline-link"
                    onClick={() => setTrackingOpen((o) => !o)}
                  >
                    {tr(`已追踪 ${schedules.length} 项`, `${schedules.length} active`)}
                  </button>
                )}
              </div>

              {trackingOpen && schedules.length > 0 && (
                <div className="tv2-autotrack-drawer">
                  {schedules.map((sch) => (
                    <div key={sch.id} className="tv2-autotrack-item">
                      <span>{sch.query}</span>
                      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                        <button
                          type="button"
                          className="tv2-inline-link"
                          disabled={runningScheduleId === sch.id}
                          onClick={() => onRunScheduleNow(sch.id)}
                        >
                          {runningScheduleId === sch.id ? tr("运行中…", "Running…") : tr("立即搜", "Run")}
                        </button>
                        <button
                          type="button"
                          className="tv2-inline-link"
                          style={{ color: "#fca5a5" }}
                          onClick={() => onDeleteSchedule(sch.id)}
                        >
                          {tr("停止", "Stop")}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="tv2-judgment-box">
              <div className="tv2-judgment-title">
                {tr(
                  "两位都符合条件时，优先把谁排前面？",
                  "If two people match, who should come first?",
                )}
              </div>
              <div className="tv2-judgment-opts">
                <button
                  type="button"
                  className={`tv2-judgment-btn${rankingPref === "fit" ? " on" : ""}`}
                  disabled={searching}
                  onClick={() => onChangeRankingPref("fit")}
                >
                  <strong>{tr("最贴合业务", "Closest to the work")}</strong>
                  <span>{tr("按背景匹配度优先", "Best domain fit")}</span>
                </button>
                <button
                  type="button"
                  className={`tv2-judgment-btn${rankingPref === "warm" ? " on" : ""}`}
                  disabled={searching}
                  onClick={() => onChangeRankingPref("warm")}
                >
                  <strong>{tr("更容易触达", "Easier to reach")}</strong>
                  <span>{tr("优先熟人路径或有邮箱", "Warm path or email")}</span>
                </button>
              </div>
            </div>

            <div className="tv2-batch-bar">
              {(() => {
                const selectable = search.matches.filter((p) => !contactByPersonId.has(p.id));
                const validSelected = selectedIds.filter((id) => selectable.some((p) => p.id === id));
                const allSelected = selectable.length > 0 && validSelected.length === selectable.length;
                return (
                  <>
                    <button
                      type="button"
                      className="tv2-inline-link"
                      disabled={selectable.length === 0}
                      onClick={() =>
                        setSelectedIds(allSelected ? [] : selectable.map((p) => p.id))
                      }
                    >
                      {allSelected
                        ? tr("取消全选", "Clear selection")
                        : tr(`全选未添加 (${selectable.length})`, `Select all (${selectable.length})`)}
                    </button>
                    {validSelected.length > 0 && onBatchAddContacts && (
                      <button
                        type="button"
                        className="tv2-btn primary"
                        style={{ padding: "5px 12px", fontSize: 12 }}
                        disabled={batchBusy}
                        onClick={async () => {
                          const targets = selectable.filter((p) => validSelected.includes(p.id));
                          if (!targets.length) return;
                          setBatchBusy(true);
                          try {
                            await onBatchAddContacts(targets, search.query);
                            setSelectedIds([]);
                          } finally {
                            setBatchBusy(false);
                          }
                        }}
                      >
                        {batchBusy
                          ? tr("正在批量加入…", "Adding…")
                          : tr(`✨ 批量加入并草拟外联 (${validSelected.length})`, `✨ Add & draft (${validSelected.length})`)}
                      </button>
                    )}
                  </>
                );
              })()}
            </div>

            <div className="tv2-people-list">
              {search.matches.map((p) => {
                const existing = contactByPersonId.get(p.id);
                const checked = !existing && selectedIds.includes(p.id);
                return (
                  <article key={p.id} className={`tv2-person-card${checked ? " selected" : ""}`}>
                    <div className="tv2-person-top">
                      <div className="tv2-person-id">
                        {!existing && (
                          <input
                            type="checkbox"
                            className="tv2-person-check"
                            checked={checked}
                            aria-label={tr(`选择 ${p.name}`, `Select ${p.name}`)}
                            onChange={(e) => {
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id),
                              );
                            }}
                          />
                        )}
                        <span className="tv2-avatar-pill">{initials(p.name)}</span>
                        <div style={{ minWidth: 0 }}>
                          <strong>{p.name}</strong>
                          <small>{tr(p.roleZh, p.roleEn)}{p.org ? ` · ${p.org}` : ""}</small>
                        </div>
                      </div>
                      <span className="t-badge">{p.platform}</span>
                    </div>

                    <p className="tv2-person-evidence">{tr(p.evidenceZh, p.evidenceEn)}</p>

                    {p.checks && p.checks.length > 0 && (
                      <div className="tv2-checks-row">
                        {p.checks.map((ck) => (
                          <span
                            key={ck.id}
                            className={`tv2-check-chip ${ck.state}`}
                            title={ck.text}
                          >
                            {ck.state === "supported" ? "✓" : "?"} {ck.text}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="tv2-person-meta">
                      {p.location && <span>{p.location}</span>}
                      {p.via && <span className="tv2-warm-tag">{tr(`熟人 · ${p.via}`, `Warm via ${p.via}`)}</span>}
                      {p.email && <span className="tv2-email-tag">{p.email}</span>}
                      {p.source_url && (
                        <a
                          className="tv2-source-link"
                          href={p.source_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {tr("主页 ↗", "Profile ↗")}
                        </a>
                      )}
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

              <div className="tv2-panel-email-row">
                {editingEmail ? (
                  <form
                    className="tv2-inline-email-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      onUpdateEmail(activeContact.id, emailInput.trim());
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
                    <button type="submit" className="tv2-btn primary" style={{ padding: "4px 9px", fontSize: 11.5 }}>
                      {tr("保存", "Save")}
                    </button>
                  </form>
                ) : (
                  <>
                    {activeContact.person.email ? (
                      <span className="tv2-email-tag">{activeContact.person.email}</span>
                    ) : (
                      <span className="t-muted" style={{ fontSize: 12 }}>
                        {tr("未填邮箱", "No email")}
                      </span>
                    )}
                    <button
                      type="button"
                      className="tv2-inline-link"
                      onClick={() => {
                        setEmailInput(activeContact.person.email ?? "");
                        setEditingEmail(true);
                      }}
                    >
                      {activeContact.person.email ? tr("改邮箱", "Edit") : tr("+ 填邮箱", "+ Add email")}
                    </button>
                    <a
                      className="tv2-source-link"
                      href={profileOpenUrl(activeContact.person)}
                      target="_blank"
                      rel="noreferrer"
                      style={{ marginLeft: "auto" }}
                    >
                      {activeContact.person.platform} ↗
                    </a>
                  </>
                )}
              </div>

              {!emailStatus?.configured && onQuickConnectEmail && (
                <div className="tv2-proactive-nudge">
                  <span>{tr("连上 Gmail 后，分身可直接发出邮件并自动盯回信", "Connect Gmail so your Twin can send & track replies")}</span>
                  <button type="button" className="tv2-inline-link" onClick={onQuickConnectEmail}>
                    {tr("立即授权 →", "Connect →")}
                  </button>
                </div>
              )}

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
                  {m.delivery_status === "delivered_email" && (
                    <span className="tv2-delivery-badge ok">{tr("✓ 已通过真实邮件发出", "✓ Delivered via Email")}</span>
                  )}
                  {m.delivery_status === "manual_social" && (
                    <span className="tv2-delivery-badge ok">{tr("✓ 已标记站外发送", "✓ Marked sent on social")}</span>
                  )}
                  {m.delivery_status === "email_failed" && (
                    <span className="tv2-delivery-badge err">
                      {tr(`⚠ 邮件失败：${m.delivery_error || ""}`, `⚠ Email failed: ${m.delivery_error || ""}`)}
                    </span>
                  )}
                  {m.status === "draft" && (
                    <div className="tv2-action-row" style={{ marginTop: 6 }}>
                      {activeContact.person.email && (
                        <button
                          type="button"
                          className="tv2-btn primary"
                          onClick={() => onApproveDraft(activeContact.id, m.id, "email")}
                        >
                          {emailStatus?.configured
                            ? tr("批准并发送邮件", "Approve & send email")
                            : tr("批准发信", "Approve & send")}
                        </button>
                      )}
                      <button
                        type="button"
                        className={`tv2-btn${activeContact.person.email ? "" : " primary"}`}
                        onClick={() => {
                          navigator.clipboard?.writeText(m.text).catch(() => undefined);
                          setCopiedId(m.id);
                          setTimeout(() => setCopiedId((cur) => (cur === m.id ? null : cur)), 2400);
                          const targetUrl = profileOpenUrl(activeContact.person);
                          if (onOpenInCloudBrowser) {
                            onOpenInCloudBrowser(targetUrl, m.text);
                          } else {
                            window.open(targetUrl, "_blank", "noopener,noreferrer");
                          }
                        }}
                      >
                        {copiedId === m.id
                          ? tr("✓ 已复制并打开内置浏览器", "✓ Copied & opening browser")
                          : tr(`在内置浏览器私信 (${activeContact.person.platform})`, `DM in Cloud Browser (${activeContact.person.platform})`)}
                      </button>
                      <button
                        type="button"
                        className="tv2-btn"
                        onClick={() => onApproveDraft(activeContact.id, m.id, "manual_social")}
                      >
                        {tr("标为已发", "Mark sent")}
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
                onSendMessage(activeContact.id, replyDraft.trim(), activeContact.person.email ? "email" : "manual_social");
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
                {activeContact.person.email && emailStatus?.configured ? tr("发邮件", "Email") : tr("发送", "Send")}
              </button>
            </form>
          </div>
        )}
      </div>
    </aside>
  );
}
