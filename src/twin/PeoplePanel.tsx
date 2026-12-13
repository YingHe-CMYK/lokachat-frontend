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

export type PeoplePanelView = "plan" | "results" | "lists" | "schedules" | "contact";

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

function cadenceLabel(c: ScheduleCadence) {
  if (c === "every_6h") return tr("每 6 小时", "Every 6h");
  if (c === "weekly") return tr("每周一次", "Weekly");
  return tr("每天一次", "Daily");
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
  onToggleTakeOver,
  onUpdateEmail,
  onApproveDraft,
  onSendMessage,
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
  onToggleTakeOver: (contactId: string) => void;
  onUpdateEmail: (contactId: string, email: string) => void;
  onApproveDraft: (contactId: string, msgId: string, mode?: OutreachSendMode) => void;
  onSendMessage: (contactId: string, text: string, mode?: OutreachSendMode) => void;
  onClose: () => void;
}) {
  const [listFilter, setListFilter] = useState<"all" | AudienceKind>("all");
  const [listQuery, setListQuery] = useState("");
  const [replyDraft, setReplyDraft] = useState("");
  const [widened, setWidened] = useState(false);
  const [newCritText, setNewCritText] = useState("");
  const [scheduleCadence, setScheduleCadence] = useState<ScheduleCadence>("daily");
  const [scheduleSavedHint, setScheduleSavedHint] = useState(false);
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
      criteria: [
        ...draftPlan.criteria,
        { id: `c_${Date.now()}`, text: txt, required: true },
      ],
    });
    setNewCritText("");
  };

  const handleSaveSchedule = async () => {
    await onCreateSchedule(scheduleCadence);
    setScheduleSavedHint(true);
    setTimeout(() => setScheduleSavedHint(false), 2400);
  };

  const title =
    view === "plan"
      ? tr("找人条件", "Search criteria")
      : view === "results"
        ? tr("找人结果", "Search results")
        : view === "schedules"
          ? tr("定时找人", "Scheduled searches")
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
            {(draftPlan || view === "plan") && (
              <button
                type="button"
                role="tab"
                aria-selected={view === "plan"}
                className={view === "plan" ? "on" : ""}
                onClick={() => onChangeView("plan")}
              >
                {tr("条件", "Plan")}
              </button>
            )}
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
            <button
              type="button"
              role="tab"
              aria-selected={view === "schedules"}
              className={view === "schedules" ? "on" : ""}
              onClick={() => onChangeView("schedules")}
            >
              {tr("定时", "Schedules")}
              {schedules.length > 0 && <span className="tv2-tab-count">{schedules.length}</span>}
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
              <div className="tv2-filter-row" style={{ marginTop: 8 }}>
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
                <small>{tr("筛选与排序条件", "Search criteria")}</small>
                <span className="tv2-plan-hint">
                  {tr("必选 = 过滤 · 加分 = 排序", "Required filters · Preference ranks")}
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
                      title={
                        c.required
                          ? tr("当前为必选条件，点击切换为加分项", "Required (click to switch to Preference)")
                          : tr("当前为加分项，点击切换为必选条件", "Preference (click to switch to Required)")
                      }
                    >
                      {c.required ? tr("必选", "Required") : tr("加分", "Preference")}
                    </button>
                    <button
                      type="button"
                      className="tv2-crit-del"
                      onClick={() => removeCriterion(c.id)}
                      aria-label={tr("删除条件", "Remove criterion")}
                      title={tr("删除条件", "Remove")}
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
                  placeholder={tr("添加新条件，如：有 AI Infra 背景或常驻新加坡…", "Add a criterion, e.g. AI infra or Singapore-based…")}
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
              <p className="t-muted" style={{ margin: 0, fontSize: 12 }}>
                {tr(
                  "将通过多源瀑布流（Exa 语义检索 / 实时网页 / Firecrawl / 联系人补全）逐条核验证据并排序。",
                  "Runs multi-source waterfall (Exa neural / live web / Firecrawl / enrichment) with per-criterion verification.",
                )}
              </p>
              <button
                type="button"
                className="tv2-btn primary"
                style={{ width: "100%", padding: "10px 14px", fontSize: 13.5 }}
                disabled={searching || !draftPlan.query.trim()}
                onClick={() => onExecutePlan(draftPlan)}
              >
                {searching
                  ? tr("正在多源检索与证据核验…", "Searching & verifying sources…")
                  : tr("按以上条件开始找人", "Search people")}
              </button>
            </div>
          </div>
        )}

        {view === "results" && search && (
          <>
            <div className="tv2-panel-meta-box">
              <div className="tv2-meta-head-row">
                <small>{tr("当前检索需求", "Active search")}</small>
                <button
                  type="button"
                  className="tv2-inline-link"
                  onClick={onEditCriteriaFromSearch}
                >
                  {tr("修改条件", "Edit criteria")}
                </button>
              </div>
              <strong>{search.query}</strong>

              {search.providers_used.length > 0 && (
                <div className="tv2-provider-row">
                  <span className="tv2-provider-label">{tr("数据源：", "Sources:")}</span>
                  {search.providers_used.map((prov) => (
                    <span key={prov} className="tv2-provider-chip">
                      {providerLabel(prov)}
                    </span>
                  ))}
                </div>
              )}

              <div className="t-chip-row" style={{ marginTop: 8 }}>
                {search.criteria.map((c) => (
                  <span key={c.id} className={`t-chip${c.required ? " accent" : ""}`}>
                    {c.required ? tr("必选 · ", "Req · ") : ""}
                    {c.text}
                  </span>
                ))}
              </div>

              <div className="tv2-schedule-bar">
                <select
                  value={scheduleCadence}
                  onChange={(e) => setScheduleCadence(e.target.value as ScheduleCadence)}
                  aria-label={tr("定时找人频率", "Search schedule cadence")}
                >
                  <option value="every_6h">{tr("每 6 小时追踪", "Every 6 hours")}</option>
                  <option value="daily">{tr("每天定时追踪", "Daily check")}</option>
                  <option value="weekly">{tr("每周定时追踪", "Weekly check")}</option>
                </select>
                <button
                  type="button"
                  className="tv2-btn"
                  style={{ padding: "5px 10px", fontSize: 12 }}
                  onClick={() => void handleSaveSchedule()}
                >
                  {scheduleSavedHint ? tr("✓ 已保存定时", "✓ Scheduled") : tr("设为定时找人", "Schedule search")}
                </button>
              </div>
            </div>

            <div className="tv2-judgment-box">
              <div className="tv2-judgment-title">
                {tr(
                  "如果两位候选人都满足必选条件，你希望我优先展示谁？",
                  "If two people meet your requirements, who should I show first?",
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
                  <span>{tr("按背景与条件匹配度优先", "Rank by domain & evidence fit")}</span>
                </button>
                <button
                  type="button"
                  className={`tv2-judgment-btn${rankingPref === "warm" ? " on" : ""}`}
                  disabled={searching}
                  onClick={() => onChangeRankingPref("warm")}
                >
                  <strong>{tr("有熟人 / 易触达", "A connection I can start with")}</strong>
                  <span>{tr("优先有引荐路径或已补全邮箱", "Prefer warm paths & direct email")}</span>
                </button>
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
                          <small>{tr(p.roleZh, p.roleEn)}{p.org ? ` · ${p.org}` : ""}</small>
                        </div>
                      </div>
                      <div style={{ display: "flex", gap: 5, alignItems: "center", flexShrink: 0 }}>
                        {p.provider && (
                          <span className="tv2-provider-chip">{providerLabel(p.provider)}</span>
                        )}
                        <span className="t-badge">{p.platform}</span>
                      </div>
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
                      {p.via && <span className="tv2-warm-tag">{tr(`熟人路径 · ${p.via}`, `Warm via ${p.via}`)}</span>}
                      {p.email && <span className="tv2-email-tag">{p.email}</span>}
                      {p.source_url && (
                        <a
                          className="tv2-source-link"
                          href={p.source_url}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {tr("来源 ↗", "Source ↗")}
                        </a>
                      )}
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

        {view === "schedules" && (
          <div className="tv2-people-list">
            {schedules.length === 0 ? (
              <div className="tv2-panel-meta-box">
                <strong>{tr("还没有定时找人任务", "No scheduled searches yet")}</strong>
                <p className="t-muted" style={{ marginTop: 6 }}>
                  {tr(
                    "在找人结果页点击「设为定时找人」，云端分身就会按周期自动检索新候选人并推送给你。",
                    "Save any search as a schedule from the Results tab — your cloud Twin will run it automatically and notify you when new matches appear.",
                  )}
                </p>
              </div>
            ) : (
              schedules.map((sch) => (
                <article key={sch.id} className="tv2-schedule-card">
                  <div className="tv2-person-top">
                    <strong style={{ fontSize: 13.5 }}>{sch.query}</strong>
                    <span className="tv2-provider-chip">{cadenceLabel(sch.cadence)}</span>
                  </div>
                  <div className="tv2-person-meta">
                    <span>
                      {tr("下次执行：", "Next run: ")}
                      {sch.next_run_at.slice(0, 16).replace("T", " ")}
                    </span>
                    <span>
                      {tr(`上次命中 ${sch.last_match_count} 人`, `Last: ${sch.last_match_count} matches`)}
                    </span>
                  </div>
                  <div className="tv2-person-actions" style={{ justifyContent: "space-between" }}>
                    <button
                      type="button"
                      className="tv2-btn primary"
                      disabled={runningScheduleId === sch.id}
                      onClick={() => onRunScheduleNow(sch.id)}
                    >
                      {runningScheduleId === sch.id
                        ? tr("执行中…", "Running…")
                        : tr("立即运行一次", "Run now")}
                    </button>
                    <button
                      type="button"
                      className="tv2-btn danger"
                      onClick={() => onDeleteSchedule(sch.id)}
                    >
                      {tr("删除", "Delete")}
                    </button>
                  </div>
                </article>
              ))
            )}
          </div>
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
                          window.open(profileOpenUrl(activeContact.person), "_blank", "noopener,noreferrer");
                        }}
                      >
                        {copiedId === m.id
                          ? tr("✓ 已复制并打开", "✓ Copied")
                          : tr(`复制并去 ${activeContact.person.platform} ↗`, `Copy & open ${activeContact.person.platform} ↗`)}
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
