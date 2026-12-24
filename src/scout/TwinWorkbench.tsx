import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LangSwitch, tr } from "../i18n";
import {
  twinClient,
  type ChatSessionSummary,
  type ThreadMessage,
} from "../api/twin";
import {
  createScoutApi,
  type OpenOAuthGrant,
  type ScoutBrowserSession,
  type ScoutEvidenceMatch,
  type ScoutPlaybook,
  type ScoutRoom,
  type ScoutSearchResponse,
  type ScoutSourcesResponse,
  type TwinV2Bet,
  type TwinV2IntentCard,
  type TwinV2Intervention,
  type TwinV2Profile,
  type TwinV2Similarity,
} from "./scoutApi";
import TwinGrowthModal from "./TwinGrowthModal";
import ScoutBrowserDrawer from "./ScoutBrowserDrawer";
import "./scout.css";
import "./workbench.css";

const LOKAWORLD_URL =
  (import.meta.env.VITE_LOKAWORLD_EMBED_URL as string | undefined)?.trim() ||
  "https://world.loka.global/#studio";

const NAME_PRESETS = ["Nora", "Atlas", "Lin", "Milo"];
const ROLES = [
  { id: "Founder", zh: "创始人", en: "Founder" },
  { id: "Investor", zh: "投资者", en: "Investor" },
  { id: "Operator", zh: "操盘手", en: "Operator" },
  { id: "Researcher", zh: "研究员", en: "Researcher" },
];
const BIASES = [
  { id: "evidence", zh: "先校对证据", en: "Evidence-first" },
  { id: "demand", zh: "优先能聊上", en: "Fast signal" },
  { id: "owner", zh: "一线负责人", en: "Hands-on owner" },
  { id: "balanced", zh: "均衡", en: "Balanced" },
];
const TONES = [
  { id: "Brief", zh: "简洁", en: "Brief" },
  { id: "Warm", zh: "温暖", en: "Warm" },
  { id: "Direct", zh: "直接", en: "Direct" },
];
const QUICK_EXAMPLES = [
  {
    zh: "找投过 AI Infra / DePIN 的种子轮投资人，要求有真实领投记录",
    en: "Seed investors who led AI Infra or DePIN rounds with public portfolio proof",
  },
  {
    zh: "谁做过订阅制扣款失败挽回工具？需要创始人本人背景",
    en: "Founders who built failed-subscription payment recovery tools firsthand",
  },
  {
    zh: "寻找做过现金流交易市场或企业级双边撮合的操盘手",
    en: "Operators who built B2B recurring-revenue exchanges or institutional marketplaces",
  },
];

const DEFAULT_PROFILE: TwinV2Profile = {
  owner_id: "",
  twin_name: "Nora",
  role: "Founder",
  bias: "evidence",
  tone: "Brief",
  goal: "",
  exclusions: "",
  onboarded: true,
  manual_links: {},
  feedback_prefs: {},
  excluded_ids: [],
  updated_at: "",
};

const DEFAULT_SIM: TwinV2Similarity = {
  similarity_pct: 36,
  connected_count: 0,
  training_steps_done: 1,
  training_steps_total: 5,
  traces_monitored: 0,
  breakdown: {},
};

type WorkspaceMode = "chat" | "people" | "lokaworld" | "cashflow" | "ledger" | "messages";

export default function TwinWorkbench({
  getToken,
  onLogout,
}: {
  getToken?: () => Promise<string | null>;
  onLogout?: () => void;
}) {
  const api = useMemo(() => createScoutApi(getToken), [getToken]);
  const tClient = useMemo(
    () => twinClient({ getToken: getToken || (async () => null) }),
    [getToken],
  );

  const [loading, setLoading] = useState(true);
  const [twinId, setTwinId] = useState("");
  const [profile, setProfile] = useState<TwinV2Profile>(DEFAULT_PROFILE);
  const [similarity, setSimilarity] = useState<TwinV2Similarity>(DEFAULT_SIM);
  const [intentCard, setIntentCard] = useState<TwinV2IntentCard | null>(null);
  const [interventions, setInterventions] = useState<TwinV2Intervention[]>([]);
  const [bets, setBets] = useState<TwinV2Bet[]>([]);
  const [sources, setSources] = useState<ScoutSourcesResponse | null>(null);
  const [oauthGrants, setOauthGrants] = useState<OpenOAuthGrant[]>([]);
  const [rooms, setRooms] = useState<ScoutRoom[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  // Real Twin Chat state (preserves all existing sessions & messages!)
  const [sessions, setSessions] = useState<ChatSessionSummary[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string>("main");
  const [chatMessages, setChatMessages] = useState<ThreadMessage[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);

  // WorkBuddy Mode: default = "chat" (Twin Chat), switching to "people" or "lokaworld" nests it in the right pane!
  const [mode, setMode] = useState<WorkspaceMode>("chat");
  const [twinModalOpen, setTwinModalOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [obStep, setObStep] = useState(1);
  const [obName, setObName] = useState("Nora");
  const [obRole, setObRole] = useState("Founder");
  const [obBias, setObBias] = useState("evidence");
  const [obTone, setObTone] = useState("Brief");
  const [obGoal, setObGoal] = useState("");
  const [obExclusions, setObExclusions] = useState("");

  // Find People Agent state
  const [query, setQuery] = useState("");
  const [activeBias, setActiveBias] = useState("evidence");
  const [pickedIvIds, setPickedIvIds] = useState<string[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchResult, setSearchResult] = useState<ScoutSearchResponse | null>(null);
  const [showGatedOut, setShowGatedOut] = useState(false);
  const [expandedChecks, setExpandedChecks] = useState<Record<string, boolean>>({});
  const [feedbackMap, setFeedbackMap] = useState<Record<string, "useful" | "not_useful">>({});
  const [draftOpenId, setDraftOpenId] = useState<string | null>(null);
  const [draftTexts, setDraftTexts] = useState<Record<string, string>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [lockedToast, setLockedToast] = useState("");
  const [activeRoomId, setActiveRoomId] = useState<string | null>(null);
  const [roomReply, setRoomReply] = useState("");
  const [copiedRoomId, setCopiedRoomId] = useState("");

  // Cloud Browser Drawer
  const [browserOpen, setBrowserOpen] = useState(false);
  const [browserSession, setBrowserSession] = useState<ScoutBrowserSession | null>(null);
  const [browserBusy, setBrowserBusy] = useState(false);
  const [browserErr, setBrowserErr] = useState("");

  // LokaWorld iframe reload key
  const [lwKey, setLwKey] = useState(0);

  // Settle bet form
  const [settlingBetId, setSettlingBetId] = useState<string | null>(null);
  const [settleOutcome, setSettleOutcome] = useState<"met" | "second_meeting" | "closed" | "declined" | "no_reply">("met");
  const [settleReason] = useState("fit");
  const [settleNote, setSettleNote] = useState("");

  const searchAbort = useRef<AbortController | null>(null);
  const chatBottomRef = useRef<HTMLDivElement | null>(null);

  const loadChatSession = useCallback(
    async (tid: string, sid: string) => {
      if (!tid) return;
      try {
        const thread = await tClient.messages(tid, undefined, sid);
        setChatMessages(thread.messages || []);
      } catch {
        // ignore if empty
      }
    },
    [tClient],
  );

  const loadAll = useCallback(async () => {
    try {
      const [v2, src, grants, rm] = await Promise.all([
        api.getV2State(),
        api.getSources().catch(() => null),
        api.listOAuthGrants().catch(() => []),
        api.listRooms().catch(() => ({ rooms: [], unread: 0 })),
      ]);
      setTwinId(v2.twin_id);
      setProfile(v2.profile);
      setSimilarity(v2.similarity);
      setIntentCard(v2.intent_card);
      setInterventions(v2.interventions || []);
      setBets(v2.bets || []);
      setActiveBias(v2.profile.bias || "evidence");
      setObName(v2.profile.twin_name || "Nora");
      setObRole(v2.profile.role || "Founder");
      setObBias(v2.profile.bias || "evidence");
      setObTone(v2.profile.tone || "Brief");
      setObGoal(v2.profile.goal || "");
      setObExclusions(v2.profile.exclusions || "");
      // ONLY show 3-step onboarding for genuinely brand-new blank accounts (0 memories, not onboarded, no goal)
      if (!v2.profile.onboarded && !v2.profile.goal && (v2.memory_count || 0) === 0) {
        setOnboardingOpen(true);
      }
      if (src) setSources(src);
      setOauthGrants(grants);
      setRooms(rm.rooms);
      setUnreadCount(rm.unread);

      if (v2.twin_id) {
        const [sessRes, msgRes] = await Promise.all([
          tClient.sessions(v2.twin_id).catch(() => ({ sessions: [] })),
          tClient.messages(v2.twin_id, undefined, "main").catch(() => null),
        ]);
        setSessions(sessRes.sessions || []);
        if (msgRes?.messages) {
          setChatMessages(msgRes.messages);
        }
      }
    } catch {
      // keep safe defaults
    } finally {
      setLoading(false);
    }
  }, [api, tClient]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (mode === "chat") {
      chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages.length, mode]);

  const showToast = (msg: string) => {
    setLockedToast(msg);
    setTimeout(() => setLockedToast(""), 3200);
  };

  const handleSaveProfile = async (patch: Partial<TwinV2Profile>) => {
    const v2 = await api.updateV2Profile(patch);
    setTwinId(v2.twin_id);
    setProfile(v2.profile);
    setSimilarity(v2.similarity);
    setIntentCard(v2.intent_card);
    setInterventions(v2.interventions || []);
    setBets(v2.bets || []);
    setActiveBias(v2.profile.bias || "evidence");
    showToast(tr("分身配置已更新并同步至 15D 识海", "Twin profile saved & synced to 15D Memory Sea"));
  };

  const finishOnboarding = async () => {
    await handleSaveProfile({
      twin_name: obName.trim() || "Nora",
      role: obRole,
      bias: obBias,
      tone: obTone,
      goal: obGoal.trim(),
      exclusions: obExclusions.trim(),
      onboarded: true,
    });
    setOnboardingOpen(false);
    setObStep(1);
  };

  const sendTwinChat = async (overrideText?: string) => {
    const text = (overrideText ?? chatInput).trim();
    if (!text || !twinId || chatBusy) return;
    setChatInput("");
    setMode("chat");
    const optimisticUser: ThreadMessage = { kind: "said_by_user", at: new Date().toISOString(), text };
    setChatMessages((prev) => [...prev, optimisticUser]);
    setChatBusy(true);
    try {
      const res = await tClient.tell(twinId, text);
      const replyMsg: ThreadMessage = {
        kind: "replied_by_twin",
        at: new Date().toISOString(),
        text: res.reply,
        bubbles: res.bubbles,
        why_not: null,
      };
      setChatMessages((prev) => [...prev, replyMsg]);
      // Refresh sessions list
      tClient.sessions(twinId).then((r) => setSessions(r.sessions || [])).catch(() => {});
    } catch (e) {
      const errMsg: ThreadMessage = {
        kind: "replied_by_twin",
        at: new Date().toISOString(),
        text: tr("发送失败，请稍后重试。", "Failed to reply, please retry.") + ` (${String((e as Error)?.message || e)})`,
        why_not: null,
      };
      setChatMessages((prev) => [...prev, errMsg]);
    } finally {
      setChatBusy(false);
    }
  };

  const runSearch = async (overrideQuery?: string, overrideBias?: string) => {
    const q = (overrideQuery ?? query).trim() || intentCard?.want || profile.goal;
    if (!q) return;
    if (overrideQuery !== undefined) setQuery(overrideQuery);
    const useBias = overrideBias || activeBias;
    if (overrideBias) setActiveBias(overrideBias);

    searchAbort.current?.abort();
    const ctrl = new AbortController();
    searchAbort.current = ctrl;

    setSearching(true);
    setSearchError("");
    setMode("people");
    try {
      const [res, intentRes] = await Promise.all([
        api.search(q, ctrl.signal, useBias),
        api.getV2Intent(q).catch(() => null),
      ]);
      if (ctrl.signal.aborted) return;
      setSearchResult(res);
      if (intentRes) {
        setIntentCard(intentRes.intent_card);
        setInterventions(intentRes.interventions || []);
      }
    } catch (e) {
      if (!ctrl.signal.aborted) {
        setSearchError(tr("检索暂时失败，请稍后重试。", "Search failed, please try again.") + ` (${String((e as Error)?.message || e)})`);
      }
    } finally {
      if (!ctrl.signal.aborted) setSearching(false);
    }
  };

  const applyIntervention = (iv: TwinV2Intervention) => {
    setPickedIvIds((prev) => (prev.includes(iv.id) ? prev : [...prev, iv.id]));
    const baseQ = query.trim() || intentCard?.want || profile.goal || "AI infra seed investor";
    const nextQ = iv.query_append && !baseQ.toLowerCase().includes(iv.query_append.toLowerCase())
      ? `${baseQ} ${iv.query_append}`
      : baseQ;
    void runSearch(nextQ, iv.bias_override || activeBias);
  };

  const handleFeedback = async (c: ScoutEvidenceMatch, verdict: "useful" | "not_useful") => {
    setFeedbackMap((prev) => ({ ...prev, [c.id]: verdict }));
    await api.sendV2Feedback({
      candidate_id: c.id,
      verdict,
      tags: [c.topic_tag, c.role, c.company].filter(Boolean),
      exclude: false,
    }).catch(() => {});
    showToast(
      verdict === "useful"
        ? tr("已记住：提高此类人选权重", "Saved: boosting similar matches")
        : tr("已记住：降低此类人选权重", "Saved: down-ranking similar matches"),
    );
  };

  const handleLockBet = async (c: ScoutEvidenceMatch, pb: ScoutPlaybook) => {
    const res = await api.lockV2Bet({
      candidate_id: c.id,
      candidate_name: c.name,
      candidate_company: c.company,
      playbook_id: pb.id,
      playbook_title: tr(pb.title_zh, pb.title_en),
      query: searchResult?.query || query,
      fpt: c.fpt || {},
      predictions: { p_meet: pb.p_meet, p_second: pb.p_second, p_deal: pb.p_deal },
    });
    setBets((prev) => [res.bet, ...prev]);
    showToast(tr("已锁定不可篡改押注到账本 ✓", "Immutable bet locked to Ledger ✓"));
  };

  const handleSettleBet = async (betId: string) => {
    const res = await api.settleV2Bet(betId, {
      outcome: settleOutcome,
      reason: settleReason,
      note: settleNote.trim(),
    });
    setBets((prev) => prev.map((b) => (b.bet_id === betId ? res.bet : b)));
    setSettlingBetId(null);
    setSettleNote("");
    showToast(tr("真实结局已入账并写入 15D 识海 ✓", "Outcome settled & synced to 15D Memory Sea ✓"));
  };

  const openDraftFor = (c: ScoutEvidenceMatch, opener?: string) => {
    setDraftOpenId(c.id);
    setDraftTexts((prev) => ({ ...prev, [c.id]: opener || prev[c.id] || c.ask_first }));
  };

  const sendInviteRoom = async (c: ScoutEvidenceMatch) => {
    const body = (draftTexts[c.id] || c.ask_first || "").trim();
    if (!body) return;
    setSendingId(c.id);
    try {
      const room = await api.createOrSendRoom(
        {
          id: c.id,
          name: c.name,
          role: c.role,
          company: c.company,
          email: c.email,
          linkedin: c.linkedin,
          source: c.source_url,
        },
        body,
        profile.twin_name || "You",
      );
      setRooms((prev) => [room, ...prev.filter((r) => r.room_id !== room.room_id)]);
      setActiveRoomId(room.room_id);
      setDraftOpenId(null);
      setMode("messages");
      showToast(tr("已生成站内双向接待房与一次性邀请链接", "Receptionist room & invite link created"));
    } finally {
      setSendingId(null);
    }
  };

  const copyInviteLink = async (room: ScoutRoom) => {
    const frag = room.invite_fragment || (room.guest_token ? `#join=${room.room_id}.${room.guest_token}` : "");
    if (!frag) return;
    const url = `${window.location.origin}/twin${frag}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopiedRoomId(room.room_id);
    setTimeout(() => setCopiedRoomId(""), 2200);
  };

  const sendRoomFollowup = async (room: ScoutRoom) => {
    const text = roomReply.trim();
    if (!text) return;
    const updated = await api.sendOwnerMessage(room.room_id, text, profile.twin_name || "You");
    setRooms((prev) => prev.map((r) => (r.room_id === updated.room_id ? updated : r)));
    setRoomReply("");
  };

  const handleConnectOAuth = async (scope: string) => {
    const res = await api.connectSource(scope);
    if (res.url) {
      window.location.href = res.url;
    } else {
      showToast(res.error || tr("该数据源尚未在服务器配置 OAuth", "OAuth not configured on server for this source"));
    }
  };

  const handleRevokeGrant = async (grantId: string) => {
    await api.revokeOAuthGrant(grantId);
    setOauthGrants((prev) => prev.filter((g) => g.grant_id !== grantId));
    showToast(tr("已撤销外部应用授权", "External app access revoked"));
  };

  const openCloudBrowser = async (url: string) => {
    if (!twinId) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    setBrowserOpen(true);
    setBrowserBusy(true);
    setBrowserErr("");
    try {
      const sess = await api.startBrowser(twinId, url);
      setBrowserSession(sess);
    } catch (e) {
      setBrowserErr(String((e as Error)?.message || e));
    } finally {
      setBrowserBusy(false);
    }
  };

  const navigateCloudBrowser = async (url: string) => {
    if (!twinId) return;
    setBrowserBusy(true);
    setBrowserErr("");
    try {
      const sess = await api.browserAction(twinId, "navigate", url);
      setBrowserSession(sess);
    } catch (e) {
      setBrowserErr(String((e as Error)?.message || e));
    } finally {
      setBrowserBusy(false);
    }
  };

  const toggleCloudTakeover = async () => {
    if (!twinId || !browserSession) return;
    setBrowserBusy(true);
    try {
      const act = browserSession.status === "human_takeover" ? "takeover_resume" : "takeover_start";
      const sess = await api.browserAction(twinId, act);
      setBrowserSession(sess);
    } finally {
      setBrowserBusy(false);
    }
  };

  const closeCloudBrowser = () => {
    setBrowserOpen(false);
    if (twinId) void api.closeBrowser(twinId);
    setBrowserSession(null);
  };

  const activeRoom = rooms.find((r) => r.room_id === activeRoomId) || rooms[0] || null;
  const twinName = profile.twin_name || "Nora";

  return (
    <div className="wb-shell">
      <div className="wb-layout">
        {/* ── WorkBuddy Left Sidebar (Always docked: Twin Profile + Agents + Chat History + Messages) ── */}
        <aside className="wb-sidebar">
          <div className="wb-sidebar-head">
            <button
              type="button"
              className="wb-nora-pill"
              style={{ width: "100%", justifyContent: "space-between" }}
              onClick={() => setTwinModalOpen(true)}
              title={tr("点击查看 1:1 分身成长与 15D 识海", "Open 1:1 Twin Growth & 15D Memory Sea")}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <span className="wb-dot" />
                <span>{twinName}</span>
              </span>
              <span className="wb-sim-chip">{similarity.similarity_pct}%</span>
            </button>
          </div>

          <div className="wb-sidebar-scroll">
            <div>
              <button
                type="button"
                className="wb-btn-sm is-primary"
                style={{ width: "100%", padding: "8px 12px" }}
                onClick={() => {
                  setMode("chat");
                  setActiveSessionId("main");
                  void loadChatSession(twinId, "main");
                }}
              >
                + {tr("回到分身主对话", "Twin Main Chat")}
              </button>
            </div>

            {/* Nested Agents */}
            <div>
              <div className="wb-rail-section-title">{tr("嵌套 Agent 与应用", "Nested Agents")}</div>
              <button
                type="button"
                className={`wb-rail-btn ${mode === "chat" ? "is-active" : ""}`}
                onClick={() => setMode("chat")}
              >
                <span className="wb-rail-btn-label">💬 {tr("我的分身对话", "Twin Chat")}</span>
              </button>
              <button
                type="button"
                className={`wb-rail-btn ${mode === "people" ? "is-active" : ""}`}
                onClick={() => setMode("people")}
              >
                <span className="wb-rail-btn-label">🔍 {tr("找人 Agent", "Find People")}</span>
                <span className="wb-agent-tag">F×P×T</span>
              </button>
              <button
                type="button"
                className={`wb-rail-btn ${mode === "lokaworld" ? "is-active" : ""}`}
                onClick={() => setMode("lokaworld")}
              >
                <span className="wb-rail-btn-label">🌍 LokaWorld</span>
                <span className="wb-agent-tag">Studio</span>
              </button>
              <button
                type="button"
                className={`wb-rail-btn ${mode === "cashflow" ? "is-active" : ""}`}
                onClick={() => setMode("cashflow")}
              >
                <span className="wb-rail-btn-label">💱 Cashflow Exchange</span>
                <span className="wb-agent-tag">{tr("预览", "Soon")}</span>
              </button>
            </div>

            {/* Receptionist Messages & Ledger */}
            <div>
              <div className="wb-rail-section-title">{tr("外联与对账", "Outreach & Ledger")}</div>
              <button
                type="button"
                className={`wb-rail-btn ${mode === "messages" ? "is-active" : ""}`}
                onClick={() => setMode("messages")}
              >
                <span className="wb-rail-btn-label">📨 {tr("接待消息列表", "Messages")}</span>
                {(unreadCount > 0 || rooms.length > 0) && (
                  <span className="wb-badge">{unreadCount > 0 ? unreadCount : rooms.length}</span>
                )}
              </button>
              <button
                type="button"
                className={`wb-rail-btn ${mode === "ledger" ? "is-active" : ""}`}
                onClick={() => setMode("ledger")}
              >
                <span className="wb-rail-btn-label">📒 {tr("押注账本", "Bet Ledger")}</span>
                {bets.length > 0 && <span className="wb-badge">{bets.length}</span>}
              </button>
            </div>

            {/* Real Historical Chat Sessions */}
            <div>
              <div className="wb-rail-section-title">{tr("历史对话记录", "Chat History")}</div>
              {sessions.length === 0 ? (
                <div style={{ fontSize: 12, color: "#8093a6", padding: "4px 10px" }}>
                  {tr("主对话 · 随时可聊", "Main thread active")}
                </div>
              ) : (
                sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    className={`wb-rail-btn ${mode === "chat" && activeSessionId === s.id ? "is-active" : ""}`}
                    onClick={() => {
                      setMode("chat");
                      setActiveSessionId(s.id);
                      void loadChatSession(twinId, s.id);
                    }}
                  >
                    <span className="wb-rail-btn-label">· {s.title || tr("主对话", "Main chat")}</span>
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="wb-sidebar-foot">
            <LangSwitch />
            {onLogout && (
              <button type="button" className="wb-btn-sm" onClick={onLogout}>
                {tr("退出", "Sign out")}
              </button>
            )}
          </div>
        </aside>

        {/* ── Right Main Workspace Pane ── */}
        <div className={`wb-workspace ${mode === "lokaworld" || mode === "people" ? "is-embed" : ""}`}>
          {lockedToast && (
            <div
              style={{
                position: "fixed",
                bottom: 22,
                right: 22,
                zIndex: 120,
                background: "#18344c",
                color: "#fff",
                padding: "10px 16px",
                borderRadius: 12,
                fontSize: 13,
                fontWeight: 600,
                boxShadow: "0 10px 28px rgba(15, 27, 40, 0.22)",
              }}
            >
              {lockedToast}
            </div>
          )}

          {loading ? (
            <div style={{ margin: "auto", color: "#5c7084", fontSize: 14 }}>
              {tr("正在唤醒你的 1:1 数字分身…", "Waking up your 1:1 Digital Twin…")}
            </div>
          ) : onboardingOpen ? (
            /* ── 3-Step Lightweight Onboarding (Brand-new accounts only, or Replay) ── */
            <main className="wb-main">
              <section className="wb-ob-card">
                <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
                  <img src="/twin-mascot.webp" alt="Twin" style={{ width: 54, height: 54, borderRadius: 14, background: "#eef4fa", padding: 4 }} />
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: "#1e875c" }}>
                      {tr(`3 步校准分身 · 第 ${obStep}/3 步`, `3-step Twin setup · Step ${obStep}/3`)}
                    </div>
                    <h2 style={{ margin: "2px 0 0", fontSize: 19 }}>
                      {obStep === 1
                        ? tr("给你的分身起个名字，并选择你的角色", "Name your Twin and choose your role")
                        : obStep === 2
                          ? tr("它帮你筛人时，优先看什么？", "How should your Twin rank candidates?")
                          : tr("一句话说清你当前最重要的目标", "What is your main goal right now?")}
                    </h2>
                  </div>
                </div>

                {obStep === 1 && (
                  <>
                    <input className="wb-input" value={obName} onChange={(e) => setObName(e.target.value)} placeholder="Nora" />
                    <div className="wb-chip-row">
                      {NAME_PRESETS.map((n) => (
                        <button key={n} type="button" className={`wb-lens-pill ${obName === n ? "is-active" : ""}`} onClick={() => setObName(n)}>
                          {n}
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "#52677b" }}>{tr("你的角色", "Your role")}</div>
                    <div className="wb-chip-row">
                      {ROLES.map((r) => (
                        <button key={r.id} type="button" className={`wb-lens-pill ${obRole === r.id ? "is-active" : ""}`} onClick={() => setObRole(r.id)}>
                          {tr(r.zh, r.en)}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {obStep === 2 && (
                  <>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "#52677b" }}>{tr("判断偏好", "Judgment lens")}</div>
                    <div className="wb-chip-row">
                      {BIASES.map((b) => (
                        <button key={b.id} type="button" className={`wb-lens-pill ${obBias === b.id ? "is-active" : ""}`} onClick={() => setObBias(b.id)}>
                          {tr(b.zh, b.en)}
                        </button>
                      ))}
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "#52677b" }}>{tr("对外沟通语气", "Outreach tone")}</div>
                    <div className="wb-chip-row">
                      {TONES.map((t) => (
                        <button key={t.id} type="button" className={`wb-lens-pill ${obTone === t.id ? "is-active" : ""}`} onClick={() => setObTone(t.id)}>
                          {tr(t.zh, t.en)}
                        </button>
                      ))}
                    </div>
                  </>
                )}

                {obStep === 3 && (
                  <div style={{ display: "grid", gap: 10, marginBottom: 14 }}>
                    <textarea
                      className="wb-input"
                      rows={3}
                      value={obGoal}
                      onChange={(e) => setObGoal(e.target.value)}
                      placeholder={tr("例如：正在推进 AI Infra 种子轮募资，找投过算力/基础设施的机构合伙人", "e.g. Raising seed round for AI infra, looking for hands-on lead investors")}
                    />
                    <input
                      className="wb-input"
                      value={obExclusions}
                      onChange={(e) => setObExclusions(e.target.value)}
                      placeholder={tr("硬排除项（可选，逗号分隔，如：中介, 挂名顾问）", "Hard exclusions (optional, e.g. broker, agency)")}
                    />
                  </div>
                )}

                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 }}>
                  <button type="button" className="wb-btn-sm" onClick={() => (obStep > 1 ? setObStep((s) => s - 1) : setOnboardingOpen(false))}>
                    {obStep > 1 ? tr("上一步", "Back") : tr("先跳过", "Skip for now")}
                  </button>
                  {obStep < 3 ? (
                    <button type="button" className="wb-send-btn" onClick={() => setObStep((s) => s + 1)}>
                      {tr("下一步 →", "Next →")}
                    </button>
                  ) : (
                    <button type="button" className="wb-send-btn" onClick={() => void finishOnboarding()}>
                      {tr("进入工作台", "Launch Workbench")}
                    </button>
                  )}
                </div>
              </section>
            </main>
          ) : mode === "lokaworld" ? (
            /* ── Nested LokaWorld Studio (Docked cleanly inside right pane alongside sidebar!) ── */
            <div style={{ display: "flex", flexDirection: "column", height: "100%", width: "100%" }}>
              <div className="wb-embed-bar">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="wb-dot" />
                  <strong>LokaWorld Studio</strong>
                  <span style={{ color: "#60758a", fontSize: 12 }}>{LOKAWORLD_URL}</span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="wb-agent-tag">
                    {oauthGrants.some((g) => g.client_id === "lokaworld")
                      ? tr("分身已授权 ✓", "Twin authorized ✓")
                      : tr("开放接口已就绪", "Open API ready")}
                  </span>
                  <button type="button" className="wb-btn-sm" onClick={() => setLwKey((k) => k + 1)}>
                    ↻ {tr("刷新", "Reload")}
                  </button>
                  <a href={LOKAWORLD_URL} target="_blank" rel="noopener noreferrer" className="wb-btn-sm" style={{ textDecoration: "none" }}>
                    {tr("新标签打开 ↗", "Open ↗")}
                  </a>
                </div>
              </div>
              <iframe
                key={lwKey}
                src={LOKAWORLD_URL}
                title="LokaWorld Studio"
                className="wb-embed-iframe"
                allow="clipboard-read; clipboard-write; microphone"
              />
            </div>
          ) : mode === "chat" ? (
            /* ── Default WorkBuddy Home: Real Twin Chat + History + Peeking Mascot + Quick Agent Switch ── */
            <div className="wb-chat-wrap">
              {chatMessages.length === 0 ? (
                <div style={{ margin: "auto 0", display: "flex", flexDirection: "column", alignItems: "center" }}>
                  <button
                    type="button"
                    className="wb-mascot-peek"
                    onClick={() => setTwinModalOpen(true)}
                  >
                    <img src="/twin-mascot.webp" alt={twinName} className="wb-mascot-img" />
                    <span className="wb-mascot-tip">
                      {twinName} · {similarity.similarity_pct}% {tr("1:1 相似 · 点我查看 15D 识海与授权", "1:1 Match · View 15D Sea & Sources")}
                    </span>
                  </button>
                </div>
              ) : (
                <div className="wb-chat-stream">
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", paddingBottom: 8, borderBottom: "1px solid #e6ecf3" }}>
                    <button
                      type="button"
                      className="wb-nora-pill"
                      onClick={() => setTwinModalOpen(true)}
                    >
                      <img src="/twin-mascot.webp" alt={twinName} style={{ width: 22, height: 22, borderRadius: 6 }} />
                      <span>{twinName}</span>
                      <span className="wb-sim-chip">{similarity.similarity_pct}%</span>
                      <span style={{ fontSize: 12, color: "#60758a" }}>· {tr("点击查看 15D 识海", "View 15D Sea")}</span>
                    </button>
                    <span style={{ fontSize: 12, color: "#687d92" }}>
                      {tr(`已同步 ${similarity.traces_monitored} 条记忆与痕迹`, `${similarity.traces_monitored} memories synced`)}
                    </span>
                  </div>

                  {chatMessages.map((m, idx) => {
                    const isUser = m.kind === "said_by_user";
                    const body = m.text || "";
                    return (
                      <div key={`${m.at}-${idx}`} className={`wb-msg-row ${isUser ? "is-user" : "is-twin"}`}>
                        <div className="wb-msg-bubble">{body}</div>
                        <span className="wb-msg-meta">
                          {isUser ? tr("我", "You") : twinName} · {m.at ? new Date(m.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""}
                        </span>
                      </div>
                    );
                  })}
                  {chatBusy && (
                    <div className="wb-msg-row is-twin">
                      <div className="wb-msg-bubble" style={{ color: "#60758a" }}>
                        {twinName} {tr("正在思考并检索 15D 识海…", "is thinking with your 15D Memory Sea…")}
                      </div>
                    </div>
                  )}
                  <div ref={chatBottomRef} />
                </div>
              )}

              <div className="wb-chat-composer-dock">
                <div className="wb-composer">
                  <textarea
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void sendTwinChat();
                      }
                    }}
                    placeholder={tr(`和 ${twinName} 聊点什么，或点击下方胶囊切换嵌套 Agent…`, `Ask ${twinName} anything, or switch to a nested Agent below…`)}
                  />
                  <div className="wb-composer-footer">
                    <div className="wb-lens-row">
                      <button type="button" className="wb-lens-pill" onClick={() => setMode("people")}>
                        🔍 {tr("切换找人 Agent", "Find People Agent")}
                      </button>
                      <button type="button" className="wb-lens-pill" onClick={() => setMode("lokaworld")}>
                        🌍 LokaWorld Studio
                      </button>
                      <button type="button" className="wb-lens-pill" onClick={() => setTwinModalOpen(true)}>
                        🧠 {tr("15D 识海与成长", "15D Sea & Growth")}
                      </button>
                    </div>
                    <button type="button" className="wb-send-btn" disabled={chatBusy || !chatInput.trim()} onClick={() => void sendTwinChat()}>
                      {chatBusy ? tr("思考中…", "Sending…") : tr("发送 →", "Send →")}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ) : mode === "ledger" ? (
            /* ── Immutable Bet Ledger ── */
            <main className="wb-main">
              <section className="wb-section" style={{ marginTop: 0 }}>
                <div className="wb-card">
                  <div className="wb-card-head">
                    <span className="wb-card-title">📒 {tr("不可篡改押注账本 · 现实对账", "Immutable Bet Ledger · Reality Settlement")}</span>
                    <span style={{ fontSize: 12, color: "#556a7e" }}>
                      {tr("每次押注锁定概率，见面后结算真实结果并校准下一次排序", "Lock predicted probabilities before outreach, settle reality to calibrate ranking")}
                    </span>
                  </div>
                  {bets.length === 0 ? (
                    <p style={{ color: "#5c7084", fontSize: 13.5, margin: "12px 0" }}>
                      {tr("还没有锁定的押注。在「找人 Agent」结果卡的玩法里点「锁定押注」即可开始对账。", "No locked bets yet. Click 'Lock Bet' on any candidate playbook in Find People.")}
                    </p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      {bets.map((b) => (
                        <div key={b.bet_id} className="wb-pb-card">
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                            <div>
                              <strong>{b.candidate_name}</strong> <span style={{ fontSize: 12.5, color: "#5c7084" }}>· {b.candidate_company}</span>
                              <div style={{ fontSize: 12, color: "#3d566d", marginTop: 2 }}>{b.playbook_title}</div>
                            </div>
                            <span className="wb-sim-chip" style={b.status === "settled" ? undefined : { background: "#eef3f8", color: "#214a6b" }}>
                              {b.status === "settled" ? `${tr("已结算", "Settled")}: ${b.outcome}` : tr("已锁定 · 待结算", "Locked · Pending")}
                            </span>
                          </div>
                          <div className="wb-pb-probs">
                            <span>{tr("合×路×时机", "F×P×T")}: {b.fpt?.product ?? "-"}/27</span>
                            <span>{tr("会见面", "Meet")}: {b.predictions?.p_meet != null ? `${b.predictions.p_meet}%` : tr("不敢猜", "Uncertain")}</span>
                            <span>{tr("二次会", "2nd Call")}: {b.predictions?.p_second != null ? `${b.predictions.p_second}%` : tr("不敢猜", "Uncertain")}</span>
                            <span>{tr("成单", "Deal")}: {b.predictions?.p_deal != null ? `${b.predictions.p_deal}%` : tr("不敢猜", "Uncertain")}</span>
                          </div>
                          {b.status === "settled" ? (
                            <div style={{ fontSize: 12, color: "#52677b" }}>
                              {tr("归因", "Reason")}: {b.outcome_reason || "-"} {b.outcome_note ? `· ${b.outcome_note}` : ""}
                            </div>
                          ) : settlingBetId === b.bet_id ? (
                            <div style={{ marginTop: 8, display: "grid", gap: 8 }}>
                              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                {(["met", "second_meeting", "closed", "declined", "no_reply"] as const).map((o) => (
                                  <button key={o} type="button" className={`wb-lens-pill ${settleOutcome === o ? "is-active" : ""}`} onClick={() => setSettleOutcome(o)}>
                                    {o}
                                  </button>
                                ))}
                              </div>
                              <input
                                className="wb-input"
                                style={{ padding: "7px 10px", fontSize: 12.5 }}
                                value={settleNote}
                                onChange={(e) => setSettleNote(e.target.value)}
                                placeholder={tr("一句话复盘原因", "One-line lesson")}
                              />
                              <div style={{ display: "flex", gap: 8 }}>
                                <button type="button" className="wb-btn-sm is-green" onClick={() => void handleSettleBet(b.bet_id)}>
                                  {tr("确认结算并写入识海", "Confirm & Sync to 15D Sea")}
                                </button>
                                <button type="button" className="wb-btn-sm" onClick={() => setSettlingBetId(null)}>
                                  {tr("取消", "Cancel")}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button type="button" className="wb-btn-sm" onClick={() => setSettlingBetId(b.bet_id)}>
                              {tr("记录真实结局", "Settle reality")}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </main>
          ) : mode === "messages" ? (
            /* ── Two-Way Receptionist Invitation Messages ── */
            <main className="wb-main">
              <section className="wb-section" style={{ marginTop: 0 }}>
                <div className="wb-card">
                  <div className="wb-card-head">
                    <span className="wb-card-title">📨 {tr("接待分身 · 站内双向私信", "Receptionist · Two-Way Invite Rooms")}</span>
                    <span style={{ fontSize: 12, color: "#556a7e" }}>
                      {tr("复制一次性邀请链接发给对方，对方免注册即可直接回复", "Share the one-time invite link — recipients reply with zero sign-up")}
                    </span>
                  </div>
                  {rooms.length === 0 ? (
                    <p style={{ color: "#5c7084", fontSize: 13.5 }}>
                      {tr("暂无站内会话。在「找人 Agent」结果中点击「起草与邀请」即可生成专属接待链接。", "No rooms yet. Click 'Draft & Invite' on any match in Find People.")}
                    </p>
                  ) : (
                    <div style={{ display: "grid", gridTemplateColumns: "220px 1fr", gap: 14 }}>
                      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                        {rooms.map((rm) => (
                          <button
                            key={rm.room_id}
                            type="button"
                            onClick={() => setActiveRoomId(rm.room_id)}
                            style={{
                              textAlign: "left",
                              padding: "10px 12px",
                              borderRadius: 12,
                              border: activeRoom?.room_id === rm.room_id ? "1px solid #18344c" : "1px solid #e4ebf3",
                              background: activeRoom?.room_id === rm.room_id ? "#eef5fb" : "#fff",
                              cursor: "pointer",
                            }}
                          >
                            <strong style={{ fontSize: 13, display: "block" }}>{rm.contact_name}</strong>
                            <small style={{ fontSize: 11.5, color: "#5c7084" }}>
                              {rm.status === "active" ? tr("对方已加入", "Joined") : tr("等待加入", "Waiting")}
                            </small>
                          </button>
                        ))}
                      </div>
                      {activeRoom && (
                        <div style={{ border: "1px solid #e4ebf3", borderRadius: 14, padding: 14, background: "#fcfdff" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                            <div>
                              <strong>{activeRoom.contact_name}</strong>{" "}
                              <span style={{ fontSize: 12, color: "#5c7084" }}>{activeRoom.contact_role} · {activeRoom.contact_company}</span>
                            </div>
                            <button type="button" className="wb-btn-sm is-primary" onClick={() => void copyInviteLink(activeRoom)}>
                              {copiedRoomId === activeRoom.room_id ? tr("已复制邀请链接 ✓", "Invite link copied ✓") : tr("复制免注册邀请链接", "Copy guest invite link")}
                            </button>
                          </div>
                          <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto", marginBottom: 10 }}>
                            {(activeRoom.messages || []).map((m) => (
                              <div
                                key={m.msg_id}
                                style={{
                                  alignSelf: m.sender === "owner" ? "flex-end" : "flex-start",
                                  maxWidth: "82%",
                                  padding: "8px 12px",
                                  borderRadius: 12,
                                  background: m.sender === "owner" ? "#18344c" : "#eef3f8",
                                  color: m.sender === "owner" ? "#fff" : "#142230",
                                  fontSize: 13,
                                  lineHeight: 1.45,
                                }}
                              >
                                <div style={{ fontSize: 10.5, opacity: 0.72, marginBottom: 2 }}>{m.sender_name}</div>
                                {m.body}
                              </div>
                            ))}
                          </div>
                          <div style={{ display: "flex", gap: 8 }}>
                            <input
                              className="wb-input"
                              value={roomReply}
                              onChange={(e) => setRoomReply(e.target.value)}
                              onKeyDown={(e) => e.key === "Enter" && void sendRoomFollowup(activeRoom)}
                              placeholder={tr("继续补充消息…", "Write a follow-up…")}
                            />
                            <button type="button" className="wb-send-btn" onClick={() => void sendRoomFollowup(activeRoom)}>
                              {tr("发送", "Send")}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </section>
            </main>
          ) : mode === "cashflow" ? (
            /* ── Cashflow Exchange Preview ── */
            <main className="wb-main">
              <section className="wb-section">
                <div className="wb-card" style={{ textAlign: "center", padding: "36px 24px" }}>
                  <span className="wb-agent-tag">{tr("即将开放 · Demo 预览", "Coming next · Preview")}</span>
                  <h3 style={{ margin: "12px 0 8px", fontSize: 20 }}>Cashflow Exchange</h3>
                  <p style={{ margin: "0 auto 16px", maxWidth: 520, fontSize: 13.5, color: "#52677b", lineHeight: 1.6 }}>
                    {tr(
                      "复用你的 1:1 分身相似度档案与同一套 10 题证据核验引擎，承销经常性收入现金流、对比机构买方报价并核验队列条款，零重复配置。",
                      "Underwrite recurring-revenue cash flows, compare institutional buyer bids, and verify cohort terms using the same 10-question proof engine.",
                    )}
                  </p>
                  <button type="button" className="wb-btn-sm is-primary" onClick={() => setMode("people")}>
                    ← {tr("切换到找人 Agent", "Go to Find People")}
                  </button>
                </div>
              </section>
            </main>
          ) : (
            /* ── Nested Find People Agent Workspace (Same embedded app frame & bar as LokaWorld) ── */
            <div style={{ display: "flex", flexDirection: "column", height: "100%", width: "100%" }}>
              <div className="wb-embed-bar">
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span className="wb-dot" />
                  <strong>🔍 {tr("找人 Agent", "Find People Agent")}</strong>
                  <span className="wb-agent-tag">{tr("3 硬门 · 合×路×时机", "3 Hard Gates · F×P×T")}</span>
                  <span style={{ color: "#60758a", fontSize: 12 }}>
                    {tr(`已挂载分身 ${twinName} (${similarity.similarity_pct}%)`, `Grounded in ${twinName} (${similarity.similarity_pct}%)`)}
                  </span>
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  {searchResult && (
                    <button type="button" className="wb-btn-sm" onClick={() => setSearchResult(null)}>
                      ↺ {tr("新检索 / 意图卡", "Intent Card")}
                    </button>
                  )}
                  <button type="button" className="wb-btn-sm" onClick={() => setMode("ledger")}>
                    📒 {tr("押注账本", "Ledger")} {bets.length > 0 ? `(${bets.length})` : ""}
                  </button>
                  <button type="button" className="wb-btn-sm" onClick={() => setMode("messages")}>
                    📨 {tr("接待消息", "Messages")} {rooms.length > 0 ? `(${rooms.length})` : ""}
                  </button>
                  <button type="button" className="wb-btn-sm" onClick={() => setMode("chat")}>
                    ← {tr("回分身对话", "Back to Chat")}
                  </button>
                </div>
              </div>
              <div style={{ flex: 1, overflowY: "auto" }}>
                <main className="wb-main" style={{ paddingTop: 18 }}>
                  <section className={`wb-hero-wrap ${searchResult ? "is-compact" : ""}`} style={{ marginTop: 4 }}>
                    <button type="button" className="wb-mascot-peek" onClick={() => setTwinModalOpen(true)}>
                      <img src="/twin-mascot.webp" alt={twinName} className="wb-mascot-img" />
                      <span className="wb-mascot-tip">
                        🔍 {tr("找人 Agent · 已挂载", "Find People Agent · Connected to")} {twinName} ({similarity.similarity_pct}%)
                      </span>
                    </button>

                    <div className="wb-composer">
                      <textarea
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && !e.shiftKey) {
                            e.preventDefault();
                            void runSearch();
                          }
                        }}
                        placeholder={tr(
                          `告诉 ${twinName} 你想解决什么问题、想找什么样的人（或直接点下方意图卡/可干预点开始）…`,
                          `Tell ${twinName} the problem or who you need to reach — or start from the Intent Card below…`,
                        )}
                      />
                      <div className="wb-composer-footer">
                        <div className="wb-lens-row">
                          {BIASES.map((b) => (
                            <button key={b.id} type="button" className={`wb-lens-pill ${activeBias === b.id ? "is-active" : ""}`} onClick={() => setActiveBias(b.id)}>
                              {tr(b.zh, b.en)}
                            </button>
                          ))}
                        </div>
                        <button type="button" className="wb-send-btn" disabled={searching} onClick={() => void runSearch()}>
                          {searching ? tr("正在核验检索…", "Searching & verifying…") : tr("开始找人 →", "Find People →")}
                        </button>
                      </div>
                    </div>
                  </section>

              {searchError && (
                <div className="wb-section">
                  <div className="wb-card" style={{ borderColor: "#f3c4c4", background: "#fff5f5", color: "#9b2c2c", fontSize: 13 }}>
                    {searchError}
                  </div>
                </div>
              )}

              {!searchResult && (
                <section className="wb-section" style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                    {QUICK_EXAMPLES.map((ex, i) => (
                      <button key={i} type="button" className="wb-btn-sm" onClick={() => void runSearch(tr(ex.zh, ex.en))}>
                        {tr(ex.zh, ex.en)} ↗
                      </button>
                    ))}
                  </div>
                </section>
              )}

              {intentCard && !searchResult && (
                <section className="wb-section">
                  <div className="wb-card">
                    <div className="wb-card-head">
                      <span className="wb-card-title">🎯 {tr("分身先猜好的 6 栏意图卡", "Proactive 6-Field Intent Card")}</span>
                      <div style={{ display: "flex", gap: 8 }}>
                        <button type="button" className="wb-btn-sm" onClick={() => setTwinModalOpen(true)}>
                          {tr("修改偏好/排除项", "Edit preferences")}
                        </button>
                        <button type="button" className="wb-btn-sm is-primary" onClick={() => void runSearch(intentCard.want)}>
                          {tr("按此意图试挑 5 位 →", "Run Try-Pick 5 →")}
                        </button>
                      </div>
                    </div>
                    <div className="wb-intent-grid">
                      <div className="wb-intent-cell"><label>{tr("想要什么", "Want")}</label><p>{intentCard.want}</p></div>
                      <div className="wb-intent-cell"><label>{tr("成了长什么样", "Success looks like")}</label><p>{intentCard.success_looks_like}</p></div>
                      <div className="wb-intent-cell"><label>{tr("不要什么（硬门 1）", "Avoid (Hard Gate 1)")}</label><p>{intentCard.avoid}</p></div>
                      <div className="wb-intent-cell"><label>{tr("场景与节奏", "Type & Horizon")}</label><p>{intentCard.goal_type} · {intentCard.horizon}</p></div>
                    </div>
                    {interventions.length > 0 && (
                      <>
                        <div style={{ marginTop: 16, fontSize: 12.5, fontWeight: 700, color: "#4d6276" }}>
                          ⚡ {tr("可干预点（每次只动一个条件，点「采纳并试挑」立即校准）", "Actionable Interventions (change 1 lever at a time)")}
                        </div>
                        <div className="wb-iv-list">
                          {interventions.map((iv) => {
                            const picked = pickedIvIds.includes(iv.id);
                            return (
                              <div key={iv.id} className={`wb-iv-card ${picked ? "is-picked" : ""}`}>
                                <span className="wb-iv-cat">{iv.category}</span>
                                <div className="wb-iv-title">{tr(iv.title_zh, iv.title_en)}</div>
                                <div className="wb-iv-meta">
                                  <div><strong>{tr("动哪里：", "Change: ")}</strong>{tr(iv.change_what_zh, iv.change_what_en)}</div>
                                  <div><strong>{tr("代价：", "Cost: ")}</strong>{tr(iv.cost_zh, iv.cost_en)}</div>
                                </div>
                                <div className="wb-iv-actions">
                                  <button type="button" className="wb-btn-sm is-primary" onClick={() => applyIntervention(iv)}>
                                    {picked ? tr("已采纳 · 重跑", "Applied · Rerun") : tr("采纳并试挑", "Apply & Run")}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )}
                  </div>
                </section>
              )}

              {searchResult && (
                <section className="wb-section">
                  <div className="wb-receipt">
                    <div>
                      <strong>{tr("3 道硬门覆盖回执", "3 Hard Gates Receipt")}:</strong>{" "}
                      {tr(
                        `核验 ${searchResult.coverage_receipt?.total_evaluated ?? searchResult.best_matches.length} 位 · 通过 ${searchResult.best_matches.length} 位 · 剔除 ${searchResult.gated_out?.length ?? 0} 位 · 最高分 ${searchResult.coverage_receipt?.top_product ?? 0}/27 · 均分 ${searchResult.coverage_receipt?.avg_score_pct ?? 0}%`,
                        `Evaluated ${searchResult.coverage_receipt?.total_evaluated ?? searchResult.best_matches.length} · Passed ${searchResult.best_matches.length} · Gated out ${searchResult.gated_out?.length ?? 0} · Top F×P×T ${searchResult.coverage_receipt?.top_product ?? 0}/27 · Avg ${searchResult.coverage_receipt?.avg_score_pct ?? 0}%`,
                      )}
                    </div>
                    <div style={{ display: "flex", gap: 6 }}>
                      {(searchResult.gated_out?.length ?? 0) > 0 && (
                        <button type="button" className="wb-btn-sm" onClick={() => setShowGatedOut((v) => !v)}>
                          {showGatedOut ? tr("收起已剔除", "Hide gated out") : tr(`被硬门剔除 (${searchResult.gated_out?.length})`, `Gated out (${searchResult.gated_out?.length})`)}
                        </button>
                      )}
                      <button type="button" className="wb-btn-sm" onClick={() => setSearchResult(null)}>
                        {tr("返回意图卡", "Back to Intent Card")}
                      </button>
                    </div>
                  </div>

                  {showGatedOut && (searchResult.gated_out?.length ?? 0) > 0 && (
                    <div className="wb-card" style={{ marginBottom: 14, background: "#fffaf8", borderColor: "#f0d9cf" }}>
                      <strong style={{ fontSize: 13 }}>{tr("未通过硬门的人选", "Gated-out candidates")}</strong>
                      {(searchResult.gated_out || []).map((g) => (
                        <div key={g.id} style={{ fontSize: 12.5, color: "#6c483d", marginTop: 6 }}>
                          • <strong>{g.name}</strong> ({g.company || g.role}) — {(g.gates || []).filter((x) => !x.passed).map((x) => x.detail).join("; ")}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="wb-cand-list">
                    {searchResult.best_matches.map((c) => {
                      const fb = feedbackMap[c.id];
                      const checksOpen = !!expandedChecks[c.id];
                      const fpt = c.fpt;
                      return (
                        <article key={c.id} className="wb-cand-card">
                          <div className="wb-cand-top">
                            <div className="wb-cand-who">
                              <div className="wb-avatar">{c.initials}</div>
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                  <strong style={{ fontSize: 16 }}>{c.name}</strong>
                                  <span style={{ fontSize: 12.5, color: "#52677b" }}>{c.role} · {c.company}</span>
                                  {c.warm_path && <span className="wb-sim-chip">🤝 {c.warm_path}</span>}
                                </div>
                                <div style={{ fontSize: 12, color: "#60758a", marginTop: 2 }}>
                                  #{c.rank} · {c.source_label} {c.source_date ? `(${c.source_date})` : ""}
                                </div>
                              </div>
                            </div>
                            <div className="wb-score-cluster">
                              {fpt && <span className="wb-fpt-pill">{tr("合×路×时机", "F×P×T")} {fpt.product}/{fpt.max_product}</span>}
                              <span className="wb-pct-pill">{c.score_pct ?? 75}% · {c.passed_checks ?? 7}/{c.total_checks ?? 10}</span>
                            </div>
                          </div>

                          <p style={{ margin: "10px 0 0", fontSize: 13.5, lineHeight: 1.55, color: "#223548" }}>{c.evidence}</p>

                          {fpt && (
                            <div className="wb-fpt-grid">
                              <div className="wb-fpt-box"><strong><span>{tr("合 · Fit", "Fit")}</span><span>{fpt.fit}/3</span></strong><small>{fpt.fit_reason}</small></div>
                              <div className="wb-fpt-box"><strong><span>{tr("路 · Path", "Path")}</span><span>{fpt.path}/3</span></strong><small>{fpt.path_reason}</small></div>
                              <div className="wb-fpt-box"><strong><span>{tr("时机 · Timing", "Timing")}</span><span>{fpt.timing}/3</span></strong><small>{fpt.timing_reason}</small></div>
                            </div>
                          )}

                          {(c.playbooks?.length ?? 0) > 0 && (
                            <div className="wb-playbook-grid">
                              {(c.playbooks || []).map((pb) => (
                                <div key={pb.id} className={`wb-pb-card ${pb.recommended ? "is-rec" : ""}`}>
                                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 6 }}>
                                    <strong style={{ fontSize: 12.5 }}>{tr(pb.title_zh, pb.title_en)}</strong>
                                    {pb.recommended && <span className="wb-sim-chip">{tr("推荐", "Best")}</span>}
                                  </div>
                                  {pb.confidence === "uncertain" ? (
                                    <div style={{ fontSize: 11.5, color: "#9a5b13", margin: "6px 0", fontWeight: 600 }}>⚠ {pb.uncertain_label}</div>
                                  ) : (
                                    <div className="wb-pb-probs">
                                      <span>{tr("见面", "Meet")} {pb.p_meet}%</span>
                                      <span>{tr("二次", "2nd")} {pb.p_second}%</span>
                                      <span>{tr("成交", "Deal")} {pb.p_deal}%</span>
                                    </div>
                                  )}
                                  <div style={{ fontSize: 11.5, color: "#5c7084", marginBottom: 8 }}>{tr("卡点：", "Bottleneck: ")}{pb.bottleneck}</div>
                                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                    <button type="button" className="wb-btn-sm is-primary" onClick={() => openDraftFor(c, pb.opener_skeleton)}>
                                      {tr("起草与邀请", "Draft & Invite")}
                                    </button>
                                    <button type="button" className="wb-btn-sm" onClick={() => void handleLockBet(c, pb)}>
                                      🔒 {tr("锁定押注", "Lock Bet")}
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}

                          <div style={{ marginTop: 12, display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              <button type="button" className={`wb-btn-sm ${fb === "useful" ? "is-green" : ""}`} onClick={() => void handleFeedback(c, "useful")}>
                                👍 {tr("对的人", "Good match")}
                              </button>
                              <button type="button" className="wb-btn-sm" style={fb === "not_useful" ? { borderColor: "#d9534f", color: "#b52b27" } : undefined} onClick={() => void handleFeedback(c, "not_useful")}>
                                👎 {tr("不合适", "Not a fit")}
                              </button>
                              <button type="button" className="wb-btn-sm" onClick={() => setExpandedChecks((prev) => ({ ...prev, [c.id]: !prev[c.id] }))}>
                                {checksOpen ? tr("收起 10 题核验", "Hide 10 checks") : tr("展开 10 题核验与出处", "10 checks & sources")}
                              </button>
                            </div>
                            {(c.linkedin || c.x || c.source_url) && (
                              <button type="button" className="wb-btn-sm" onClick={() => void openCloudBrowser(c.linkedin || c.x || c.source_url)}>
                                🌐 {tr("内置浏览器查看", "Open in Cloud Browser")}
                              </button>
                            )}
                          </div>

                          {checksOpen && (
                            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid #edf1f6", fontSize: 12 }}>
                              <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6 }}>
                                {(c.ten_checks || []).map((chk) => (
                                  <div key={chk.id} style={{ color: chk.passed ? "#166a47" : "#7c8d9e" }}>
                                    {chk.passed ? "✓" : "○"} <strong>{chk.id}</strong> [{chk.dim}] {chk.q}
                                  </div>
                                ))}
                              </div>
                              {(c.why_match?.length ?? 0) > 0 && (
                                <div style={{ marginTop: 10 }}>
                                  <strong>{tr("公开出处：", "Public sources: ")}</strong>
                                  {c.why_match.map((w, idx) => (
                                    <a key={idx} href={w.url} target="_blank" rel="noopener noreferrer" style={{ marginRight: 10, color: "#1d4e78" }}>
                                      {w.source} ↗
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {draftOpenId === c.id && (
                            <div style={{ marginTop: 12, padding: 12, borderRadius: 12, background: "#f7fafd", border: "1px solid #d7e4f1" }}>
                              <div style={{ fontSize: 12, fontWeight: 700, color: "#214a6b", marginBottom: 6 }}>
                                {tr("第一句话骨架（出站由你确认，发送后生成站内免注册接待链接）", "First-message skeleton (creates a private guest receptionist room)")}
                              </div>
                              <textarea className="wb-input" rows={3} value={draftTexts[c.id] || ""} onChange={(e) => setDraftTexts((prev) => ({ ...prev, [c.id]: e.target.value }))} />
                              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                                <button type="button" className="wb-send-btn" disabled={sendingId === c.id} onClick={() => void sendInviteRoom(c)}>
                                  {sendingId === c.id ? tr("创建中…", "Creating…") : tr("生成接待房与邀请链接", "Create Room & Invite Link")}
                                </button>
                                <button type="button" className="wb-btn-sm" onClick={() => setDraftOpenId(null)}>
                                  {tr("取消", "Cancel")}
                                </button>
                              </div>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                </section>
              )}
            </main>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── 1:1 Twin Growth + 15D Memory Sea Modal ── */}
      <TwinGrowthModal
        open={twinModalOpen}
        onClose={() => setTwinModalOpen(false)}
        twinId={twinId}
        profile={profile}
        similarity={similarity}
        sources={sources}
        oauthGrants={oauthGrants}
        getToken={getToken}
        onSaveProfile={handleSaveProfile}
        onConnectOAuth={handleConnectOAuth}
        onRevokeGrant={handleRevokeGrant}
        onReplayOnboarding={() => {
          setObStep(1);
          setOnboardingOpen(true);
        }}
      />

      {/* ── On-demand Cloud Browser Drawer ── */}
      <ScoutBrowserDrawer
        open={browserOpen}
        session={browserSession}
        busy={browserBusy}
        error={browserErr}
        onNavigate={navigateCloudBrowser}
        onTakeoverToggle={toggleCloudTakeover}
        onClose={closeCloudBrowser}
      />
    </div>
  );
}
