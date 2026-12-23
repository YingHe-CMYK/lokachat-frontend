import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LangSwitch, tr, useLang } from "../i18n";
import {
  createScoutApi,
  extractCompaniesFromCsv,
  type OpenOAuthGrant,
  type ScoutBrowserSession,
  type ScoutConnectedSource,
  type ScoutCuratedList,
  type ScoutDirectoryPerson,
  type ScoutEvidenceMatch,
  type ScoutProfile,
  type ScoutRoom,
  type ScoutSearchResponse,
} from "./scoutApi";
import ScoutBrowserDrawer from "./ScoutBrowserDrawer";
import "./scout.css";

type RoleTab = "featured" | "founders" | "investors" | "deals" | "developers" | "researchers";

const ROLE_TABS: { id: RoleTab; labelEn: string; labelZh: string }[] = [
  { id: "featured", labelEn: "Featured", labelZh: "精选场景" },
  { id: "founders", labelEn: "Founders", labelZh: "创业者" },
  { id: "investors", labelEn: "Investors", labelZh: "投资人" },
  { id: "deals", labelEn: "Deal experts", labelZh: "交易撮合" },
  { id: "developers", labelEn: "Developers", labelZh: "开发者" },
  { id: "researchers", labelEn: "Researchers", labelZh: "研究者" },
];

const EXAMPLE_PROMPTS: Record<RoleTab, { en: string; zh: string; tagEn: string; tagZh: string }[]> = {
  featured: [
    {
      en: "We have sellers on our marketplace, but no buyers yet. Who’s solved this?",
      zh: "我们的双边市场已经有卖家了，但还没有首批买家。谁亲自解决过冷启动？",
      tagEn: "Marketplace liquidity",
      tagZh: "双边冷启动",
    },
    {
      en: "Find pre-seed and seed investors who actively back AI infrastructure or developer tools.",
      zh: "找正在积极投 AI 基础设施或开发者工具的 Pre-seed / 种子轮投资人。",
      tagEn: "Pre-seed & seed",
      tagZh: "早期投资人",
    },
    {
      en: "Who has built a real-time Voice AI product from scratch and shipped it to paying teams?",
      zh: "谁从零做过实时语音 AI 产品并交付给了付费团队？",
      tagEn: "Voice AI",
      tagZh: "语音 AI",
    },
  ],
  founders: [
    {
      en: "Founders who built a B2B marketplace from zero to their first 50 paying customers.",
      zh: "从 0 到前 50 个付费客户，做过 B2B 双边市场的创始人。",
      tagEn: "0 to 1 B2B",
      tagZh: "B2B 从 0 到 1",
    },
    {
      en: "Founders who pivoted an AI prototype into enterprise contracts.",
      zh: "把 AI 原型成功转成企业付费合同的创始人。",
      tagEn: "Enterprise GTM",
      tagZh: "企业级转化",
    },
    {
      en: "Founders who scaled outbound sales tech for small teams.",
      zh: "帮小团队跑通自动化外联与销售增长工具的创始人。",
      tagEn: "Sales tech",
      tagZh: "销售增长",
    },
  ],
  investors: [
    {
      en: "Seed investors who lead first checks in applied AI and agent products.",
      zh: "在应用 AI 和 Agent 方向领投第一笔支票的种子轮投资人。",
      tagEn: "Lead investors",
      tagZh: "种子领投",
    },
    {
      en: "Operator angels who previously founded marketplaces or fintech platforms.",
      zh: "自己做过交易平台或金融科技公司的 Operator 天使投资人。",
      tagEn: "Operator angels",
      tagZh: "实战型天使",
    },
    {
      en: "Pre-seed funds investing globally in AI infrastructure and open-source teams.",
      zh: "全球范围投 AI 基础设施和开源团队的 Pre-seed 基金。",
      tagEn: "Global pre-seed",
      tagZh: "全球早期基金",
    },
  ],
  deals: [
    {
      en: "Operators who personally closed early acquisition or cashflow deals and verified seller revenue.",
      zh: "亲自撮合过早期并购或现金流交易、并核验过卖家真实收入的操盘手。",
      tagEn: "Revenue verification",
      tagZh: "收入核验",
    },
    {
      en: "Who recruited the first committed institutional buyers for a new asset marketplace?",
      zh: "谁为新型资产交易平台招募过第一批有出价意愿的机构买家？",
      tagEn: "Institutional buyers",
      tagZh: "机构买方冷启动",
    },
    {
      en: "Founders who built liquidity in secondary or private-market trading platforms.",
      zh: "在二级市场或私募交易平台跑通流动性的创始人。",
      tagEn: "Market liquidity",
      tagZh: "交易流动性",
    },
  ],
  developers: [
    {
      en: "Developer tool founders who grew adoption through open-source and CLI workflows.",
      zh: "靠开源社区和 CLI 工作流做起增长的开发者工具创始人。",
      tagEn: "OSS & CLI",
      tagZh: "开源与开发者工具",
    },
    {
      en: "Engineers who built low-latency inference or GPU scheduling systems.",
      zh: "做过低延迟大模型推理或 GPU 调度系统的工程负责人。",
      tagEn: "AI infra",
      tagZh: "AI 基础设施",
    },
    {
      en: "Founders shipping browser automation or sandboxed agent infrastructure.",
      zh: "做浏览器自动化或沙盒 Agent 基础设施的创始人。",
      tagEn: "Agent infra",
      tagZh: "Agent 沙盒",
    },
  ],
  researchers: [
    {
      en: "Researchers who turned academic work into a venture-backed AI company.",
      zh: "把学术论文成果成功转化成融资 AI 公司的科研背景创始人。",
      tagEn: "Lab to startup",
      tagZh: "科研转创业",
    },
    {
      en: "AI researchers working on verification, reasoning, or multi-agent systems.",
      zh: "专注推理验证或多智能体系统落地的 AI 研究者。",
      tagEn: "Reasoning & agents",
      tagZh: "推理与多智能体",
    },
    {
      en: "Founders with PhD backgrounds building applied speech or vision models.",
      zh: "有博士背景、正在做语音或视觉模型落地的创始人。",
      tagEn: "Applied ML",
      tagZh: "应用机器学习",
    },
  ],
};

const PERSONALIZE_ROLES = ["Founder", "Investor", "Engineer", "Growth lead", "Researcher"] as const;

const TWIN_SOURCES: { scope: string; labelEn: string; labelZh: string }[] = [
  { scope: "mail", labelEn: "Gmail", labelZh: "Gmail 邮箱" },
  { scope: "git", labelEn: "GitHub", labelZh: "GitHub" },
  { scope: "notion", labelEn: "Notion", labelZh: "Notion" },
  { scope: "calendar", labelEn: "Calendar", labelZh: "Google 日历" },
  { scope: "gdrive", labelEn: "Drive", labelZh: "Google Drive" },
  { scope: "slack", labelEn: "Slack", labelZh: "Slack" },
];

export default function ScoutApp({
  getToken,
  onLogout,
}: {
  getToken?: () => Promise<string | null>;
  onLogout?: () => void;
}) {
  useLang();
  const api = useMemo(() => createScoutApi(getToken), [getToken]);

  // Directory & personalization state
  const [lists, setLists] = useState<ScoutCuratedList[]>([]);
  const [people, setPeople] = useState<ScoutDirectoryPerson[]>([]);
  const [profile, setProfile] = useState<ScoutProfile>({
    role: "",
    goal: "",
    recent_query: "",
    connection_domains: [],
  });
  const [activeListTitle, setActiveListTitle] = useState<string>("");
  const [dirPage, setDirPage] = useState(0);
  const [listPage, setListPage] = useState(0);
  const [roleTab, setRoleTab] = useState<RoleTab>("featured");

  // Search state
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchResult, setSearchResult] = useState<ScoutSearchResponse | null>(null);
  const [searchError, setSearchError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const briefRef = useRef<HTMLTextAreaElement | null>(null);

  // Inline composer on search cards
  const [openInlineId, setOpenInlineId] = useState<string | null>(null);
  const [inlineDrafts, setInlineDrafts] = useState<Record<string, string>>({});
  const [sendingId, setSendingId] = useState<string | null>(null);

  // Detail modal (from landing or related card)
  const [selectedPerson, setSelectedPerson] = useState<ScoutDirectoryPerson | null>(null);
  const [modalDraft, setModalDraft] = useState("");
  const [modalSending, setModalSending] = useState(false);

  // Personalize modal
  const [personalizeOpen, setPersonalizeOpen] = useState(false);
  const [pRole, setPRole] = useState("");
  const [pGoal, setPGoal] = useState("");
  const [pDomains, setPDomains] = useState<string[]>([]);
  const [pStatus, setPStatus] = useState("");
  const [pSaving, setPSaving] = useState(false);

  // Twin auto-learn OAuth sources
  const [twinId, setTwinId] = useState("");
  const [connectedSources, setConnectedSources] = useState<ScoutConnectedSource[]>([]);
  const [memoryCount, setMemoryCount] = useState(0);
  const [connectingScope, setConnectingScope] = useState<string | null>(null);
  const [oauthToast, setOauthToast] = useState("");
  const [authorizedApps, setAuthorizedApps] = useState<OpenOAuthGrant[]>([]);

  // Optional slide-over Cloud Browser drawer
  const [browserOpen, setBrowserOpen] = useState(false);
  const [browserSession, setBrowserSession] = useState<ScoutBrowserSession | null>(null);
  const [browserBusy, setBrowserBusy] = useState(false);
  const [browserError, setBrowserError] = useState("");

  // Messages modal (invitation-based 2-way chat)
  const [inboxOpen, setInboxOpen] = useState(false);
  const [rooms, setRooms] = useState<ScoutRoom[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [activeRoom, setActiveRoom] = useState<ScoutRoom | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [replySending, setReplySending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const chatLogRef = useRef<HTMLDivElement | null>(null);

  const loadDirectory = useCallback(async () => {
    try {
      const data = await api.getDirectory();
      setLists(data.lists);
      setPeople(data.people);
      setProfile(data.profile);
      setPRole(data.profile.role || "");
      setPGoal(data.profile.goal || "");
      setPDomains(data.profile.connection_domains || []);
      if (typeof data.memory_count === "number") setMemoryCount(data.memory_count);
    } catch {
      /* ignore transient offline error */
    }
  }, [api]);

  const loadSources = useCallback(async () => {
    try {
      const [s, grants] = await Promise.all([api.getSources(), api.listOAuthGrants()]);
      if (s.twin_id) setTwinId(s.twin_id);
      setConnectedSources(s.connected || []);
      setMemoryCount(s.memory_count || 0);
      setAuthorizedApps(grants);
    } catch {
      /* ignore */
    }
  }, [api]);

  const loadRooms = useCallback(async () => {
    try {
      const data = await api.listRooms();
      setRooms(data.rooms);
      setUnreadCount(data.unread);
      setActiveRoom((cur) => {
        if (!cur) return null;
        return data.rooms.find((r) => r.room_id === cur.room_id) || cur;
      });
    } catch {
      /* ignore */
    }
  }, [api]);

  useEffect(() => {
    void loadDirectory();
    void loadSources();
    void loadRooms();
    const params = new URLSearchParams(window.location.search);
    const connected = params.get("connected");
    if (connected) {
      const srcMeta = TWIN_SOURCES.find((s) => s.scope === connected);
      const niceName = srcMeta ? tr(srcMeta.labelZh, srcMeta.labelEn) : connected;
      setOauthToast(
        tr(
          `✓ 已连接 ${niceName}，你的分身正在后台持续学习并优化找人推荐`,
          `✓ Connected ${niceName} — your Twin is learning in the background to sharpen matches`,
        ),
      );
      params.delete("connected");
      const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
      window.history.replaceState({}, "", nextUrl);
      window.setTimeout(() => setOauthToast(""), 6000);
    }
  }, [loadDirectory, loadSources, loadRooms]);

  // Poll rooms every 5s when Messages modal is open
  useEffect(() => {
    if (!inboxOpen) return;
    const timer = window.setInterval(() => void loadRooms(), 5000);
    return () => window.clearInterval(timer);
  }, [inboxOpen, loadRooms]);

  useEffect(() => {
    if (chatLogRef.current) {
      chatLogRef.current.scrollTop = chatLogRef.current.scrollHeight;
    }
  }, [activeRoom?.messages.length]);

  const runSearch = async (textOverride?: string) => {
    const q = (textOverride ?? query).trim();
    if (!q) return;
    if (textOverride !== undefined) setQuery(q);
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setSearching(true);
    setSearchError("");
    setOpenInlineId(null);
    try {
      const res = await api.search(q, ctrl.signal);
      setSearchResult(res);
      void loadDirectory();
    } catch (err) {
      if ((err as Error)?.name !== "AbortError") {
        setSearchError(tr("检索暂时失败，请稍后重试。", "Search failed — please try again."));
      }
    } finally {
      if (abortRef.current === ctrl) {
        setSearching(false);
      }
    }
  };

  const resetToHome = () => {
    abortRef.current?.abort();
    setSearching(false);
    setSearchResult(null);
    setSearchError("");
    setQuery("");
    setOpenInlineId(null);
  };

  const openPersonModal = (p: ScoutDirectoryPerson) => {
    setSelectedPerson(p);
    setModalDraft(p.opener || `Hi ${p.name.split(" ")[0]} — came across your work at ${p.company || "your company"}. Would love to ask one quick question.`);
  };

  const sendFromModal = async () => {
    if (!selectedPerson || !modalDraft.trim() || modalSending) return;
    setModalSending(true);
    try {
      const room = await api.createOrSendRoom(
        {
          id: selectedPerson.id,
          name: selectedPerson.name,
          role: selectedPerson.role,
          company: selectedPerson.company,
          email: selectedPerson.email,
          linkedin: selectedPerson.linkedin,
          source: selectedPerson.source,
        },
        modalDraft.trim(),
      );
      setSelectedPerson(null);
      setActiveRoom(room);
      setInboxOpen(true);
      void loadRooms();
    } finally {
      setModalSending(false);
    }
  };

  const sendFromInline = async (m: ScoutEvidenceMatch) => {
    const text = (inlineDrafts[m.id] ?? m.ask_first).trim();
    if (!text || sendingId) return;
    setSendingId(m.id);
    try {
      const room = await api.createOrSendRoom(
        {
          id: m.id,
          name: m.name,
          role: m.role,
          company: m.company,
          email: m.email,
          linkedin: m.linkedin,
          source: m.source_url,
        },
        text,
      );
      setOpenInlineId(null);
      setActiveRoom(room);
      setInboxOpen(true);
      void loadRooms();
    } finally {
      setSendingId(null);
    }
  };

  const openRoom = async (room: ScoutRoom) => {
    setActiveRoom(room);
    try {
      const fresh = await api.getRoom(room.room_id);
      setActiveRoom(fresh);
      void loadRooms();
    } catch {
      /* keep cached */
    }
  };

  const sendReplyInRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoom || !replyDraft.trim() || replySending) return;
    setReplySending(true);
    try {
      const updated = await api.sendOwnerMessage(activeRoom.room_id, replyDraft.trim());
      setActiveRoom(updated);
      setReplyDraft("");
      void loadRooms();
    } finally {
      setReplySending(false);
    }
  };

  const removeRoom = async (roomId: string) => {
    await api.deleteRoom(roomId);
    setActiveRoom(null);
    void loadRooms();
  };

  const inviteUrlFor = (room: ScoutRoom) => {
    const frag = room.invite_fragment || (room.guest_token ? `#join=${room.room_id}.${room.guest_token}` : "");
    return `${window.location.origin}${window.location.pathname}${frag}`;
  };

  const copyInvite = async (room: ScoutRoom) => {
    const url = inviteUrlFor(room);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(room.room_id);
      window.setTimeout(() => setCopiedId(null), 2200);
    } catch {
      window.prompt(tr("复制邀请链接：", "Copy private invitation link:"), url);
    }
  };

  const mailtoInvite = (room: ScoutRoom) => {
    const url = inviteUrlFor(room);
    const subj = encodeURIComponent(`Quick question via LokaChat`);
    const firstMsg = room.messages[0]?.body || "";
    const body = encodeURIComponent(
      `${firstMsg}\n\nReply privately here (no sign-up needed):\n${url}`,
    );
    return `mailto:${encodeURIComponent(room.contact_email || "")}?subject=${subj}&body=${body}`;
  };

  const savePersonalize = async () => {
    setPSaving(true);
    try {
      const saved = await api.saveProfile({
        role: pRole,
        goal: pGoal.trim(),
        connection_domains: pDomains,
      });
      setProfile(saved);
      setPersonalizeOpen(false);
      setDirPage(0);
      void loadDirectory();
    } finally {
      setPSaving(false);
    }
  };

  const resetPersonalize = async () => {
    setPRole("");
    setPGoal("");
    setPDomains([]);
    setPStatus("");
    const saved = await api.saveProfile({ role: "", goal: "", recent_query: "", connection_domains: [] });
    setProfile(saved);
    void loadDirectory();
  };

  const openInCloudBrowser = async (targetUrl: string) => {
    const clean = (targetUrl || "").trim();
    if (!clean) return;
    setSelectedPerson(null);
    setBrowserOpen(true);
    setBrowserBusy(true);
    setBrowserError("");
    try {
      let tid = twinId;
      if (!tid) {
        const s = await api.getSources();
        tid = s.twin_id;
        setTwinId(tid);
      }
      let sess: ScoutBrowserSession;
      if (browserSession) {
        try {
          sess = await api.browserAction(tid, "navigate", clean);
        } catch {
          sess = await api.startBrowser(tid, clean);
        }
      } else {
        sess = await api.startBrowser(tid, clean);
      }
      setBrowserSession(sess);
    } catch {
      setBrowserError(
        tr(
          "云端浏览器当前未能启动，请检查 Steel 服务或直接在新标签页打开。",
          "Cloud browser could not start right now — you can open the link directly in a new tab.",
        ),
      );
    } finally {
      setBrowserBusy(false);
    }
  };

  const toggleBrowserTakeover = async () => {
    if (!twinId || !browserSession) return;
    setBrowserBusy(true);
    try {
      const action = browserSession.status === "human_takeover" ? "takeover_resume" : "takeover_start";
      const sess = await api.browserAction(twinId, action);
      setBrowserSession(sess);
    } finally {
      setBrowserBusy(false);
    }
  };

  const closeCloudBrowser = () => {
    setBrowserOpen(false);
    if (twinId && browserSession) {
      void api.closeBrowser(twinId);
      setBrowserSession(null);
    }
  };

  const handleConnectSource = async (scope: string) => {
    setConnectingScope(scope);
    setPStatus("");
    try {
      const res = await api.connectSource(scope);
      if (res.configured && res.url) {
        window.location.href = res.url;
        return;
      }
      setPStatus(
        tr(
          "该数据源的一键 OAuth 暂未在服务端配置。",
          "One-click OAuth for this source is not configured on the server yet.",
        ),
      );
    } finally {
      setConnectingScope(null);
    }
  };

  const handleCsvUpload = async (file: File) => {
    const text = await file.text();
    const comps = extractCompaniesFromCsv(text);
    setPDomains(comps);
    setPStatus(
      comps.length > 0
        ? tr(
            `已在本地提取 ${comps.length} 家公司用于推荐排序（原始文件未上传）`,
            `Extracted ${comps.length} companies locally in your browser (CSV is never uploaded).`,
          )
        : tr("未在 CSV 中识别到 Company 列。", "No Company column found in this CSV."),
    );
  };

  // Filtered directory pagination (9 per page)
  const filteredPeople = useMemo(() => {
    if (!activeListTitle) return people;
    return people.filter((p) => p.list_title === activeListTitle);
  }, [people, activeListTitle]);

  const totalPages = Math.max(1, Math.ceil(filteredPeople.length / 9));
  const safePage = Math.min(dirPage, totalPages - 1);
  const pagePeople = filteredPeople.slice(safePage * 9, safePage * 9 + 9);
  const rangeStart = filteredPeople.length ? safePage * 9 + 1 : 0;
  const rangeEnd = Math.min((safePage + 1) * 9, filteredPeople.length);

  const listPages = Math.max(1, Math.ceil(lists.length / 3));
  const visibleLists = lists.slice(listPage * 3, listPage * 3 + 3);

  const isResultsMode = Boolean(searchResult || searching);

  return (
    <div className="scout-root">
      {/* ── Top Header ── */}
      <header className="scout-header">
        <button type="button" className="scout-brand" onClick={resetToHome}>
          <svg width="24" height="24" viewBox="0 0 26 26" fill="none" stroke="#234766" strokeWidth="3" aria-hidden="true">
            <path d="M3 3v10q0 10 10 10h10M10 3v10q0 3 3 3h10M17 3v6h6" />
          </svg>
          <span>LokaChat</span>
        </button>

        <div className="scout-header-actions">
          <button type="button" className="scout-pill-btn" onClick={() => setPersonalizeOpen(true)}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M12 3v3m0 12v3M4.9 4.9l2.1 2.1m10 10l2.1 2.1M3 12h3m12 0h3M4.9 19.1l2.1-2.1m10-10l2.1-2.1" />
            </svg>
            <span>{tr("个性化", "Personalize")}</span>
          </button>

          <button
            type="button"
            className="scout-pill-btn"
            onClick={() => {
              setActiveRoom(null);
              setInboxOpen(true);
              void loadRooms();
            }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            <span>{tr("站内私信", "Messages")}</span>
            {unreadCount > 0 && <span className="scout-badge">{unreadCount}</span>}
          </button>

          <LangSwitch className="scout-pill-btn ghost" />

          {onLogout && (
            <button type="button" className="scout-pill-btn ghost" onClick={onLogout}>
              {tr("退出", "Sign out")}
            </button>
          )}
        </div>
      </header>

      {/* ── Main Content ── */}
      <main className={`scout-main${isResultsMode ? " results-mode" : ""}`}>
        {oauthToast && (
          <div className="scout-lead-note" style={{ maxWidth: 650, margin: "0 auto 16px", background: "#ecfdf5", borderColor: "#a7f3d0", color: "#065f46" }}>
            {oauthToast}
          </div>
        )}
        {/* Hero & Search Composer */}
        <div className="scout-hero">
          {!isResultsMode && (
            <>
              <h1>
                {tr("找到真正", "Find people who’ve ")}
                <em>{tr("做过这件事的人", "done it before")}</em>
              </h1>
              <p className="scout-hero-sub">
                {tr(
                  "从一个具体问题开始。我们会按公开经历证据帮你找到最相关的人，并说明他们具体做过什么。",
                  "Start with a problem. We’ll find people with relevant experience and show what they’ve done.",
                )}
              </p>
            </>
          )}

          <form
            className={`scout-brief${isResultsMode ? " compact" : ""}`}
            onSubmit={(e) => {
              e.preventDefault();
              void runSearch();
            }}
          >
            <textarea
              ref={briefRef}
              aria-label={tr("你想解决什么问题？", "What are you trying to achieve?")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void runSearch();
                }
              }}
              placeholder={tr(
                "例如：我们的双边市场已经有卖家了，但还没有首批买家。谁亲自解决过？",
                "We have sellers on our marketplace, but no buyers yet. Who’s solved this?",
              )}
            />
            <div className="scout-brief-bar">
              <span className="scout-brief-note">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                  <path d="M9 12l2 2 4-4m6 2a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" />
                </svg>
                <span>{tr("基于公开资料核验", "Checked against public sources")}</span>
              </span>
              <button type="submit" className="scout-submit" disabled={searching || !query.trim()}>
                {searching ? tr("检索中…", "Searching…") : tr("开始找人 ↑", "Find people ↑")}
              </button>
            </div>
          </form>
        </div>

        {/* ── Loading Indicator ── */}
        {searching && (
          <div className="scout-loading-box" role="status">
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span className="scout-spinner" />
              <span>{tr("正在核验人选姓名与公开经历…", "Checking names and work history…")}</span>
            </div>
            <button
              type="button"
              className="scout-pill-btn"
              onClick={() => {
                abortRef.current?.abort();
                setSearching(false);
              }}
            >
              {tr("停止", "Stop")}
            </button>
          </div>
        )}

        {searchError && (
          <div className="scout-lead-note" style={{ color: "#8c3944", background: "#fdf2f2", borderColor: "#f5c2c7" }}>
            {searchError}
          </div>
        )}

        {/* ── SEARCH RESULTS VIEW (9 Evidence-Ranked Contacts) ── */}
        {searchResult && !searching && (
          <div>
            <div className="scout-res-head">
              <div>
                <h2>{searchResult.summary_title}</h2>
                <div className="scout-res-meta">
                  {tr(
                    `共 ${searchResult.best_matches.length + searchResult.related.length} 位 · ${searchResult.best_matches.length} 位核心匹配 · ${searchResult.related.length} 位相关人选`,
                    `${searchResult.best_matches.length + searchResult.related.length} people · ${searchResult.best_matches.length} best matches · ${searchResult.related.length} related`,
                  )}
                </div>
              </div>
              <button type="button" className="scout-pill-btn" onClick={resetToHome}>
                {tr("重新找人", "New search")}
              </button>
            </div>

            <div className="scout-focus-bar">
              <div className="scout-focus-chips">
                <span style={{ fontSize: 13, fontWeight: 600, color: "#223c55" }}>
                  {tr("识别重点：", "Suggested focus:")}
                </span>
                {searchResult.suggested_focus.map((chip) => (
                  <span key={chip} className="scout-focus-chip">{chip}</span>
                ))}
              </div>
              <button
                type="button"
                className="scout-filter-chip"
                onClick={() => {
                  briefRef.current?.focus();
                  briefRef.current?.select();
                }}
              >
                {tr("微调条件", "Refine")}
              </button>
            </div>

            <div className="scout-lead-note">{searchResult.lead_note}</div>

            {/* Expandable Compare Table */}
            <details className="scout-details">
              <summary>
                <span>
                  {tr(
                    `横向对比 ${searchResult.best_matches.length} 位核心匹配`,
                    `Compare ${searchResult.best_matches.length} matches`,
                  )}
                </span>
                <span>▾</span>
              </summary>
              <div style={{ overflowX: "auto" }}>
                <table className="scout-compare-table">
                  <thead>
                    <tr>
                      <th>{tr("姓名与职位", "Person and role")}</th>
                      <th>{tr("相关经历", "Relevant work")}</th>
                      <th>{tr("公开链接", "Public links")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {searchResult.best_matches.map((m) => (
                      <tr key={m.id}>
                        <td>
                          <strong>{m.name}</strong>
                          <div style={{ color: "#516982", fontSize: 12 }}>
                            {m.role}{m.company ? ` · ${m.company}` : ""}
                          </div>
                        </td>
                        <td>{m.evidence}</td>
                        <td>
                          {m.source_url ? (
                            <a href={m.source_url} target="_blank" rel="noreferrer" className="scout-link-btn">
                              {tr("出处 ↗", "Source ↗")}
                            </a>
                          ) : "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>

            {/* 01-07 Evidence-Ranked Cards */}
            <div className="scout-match-stack">
              {searchResult.best_matches.map((m) => {
                const inlineOpen = openInlineId === m.id;
                const draftVal = inlineDrafts[m.id] ?? m.ask_first;
                return (
                  <article key={m.id} className="scout-match-card">
                    <div className="scout-match-top">
                      <div className="scout-byline" style={{ paddingRight: 0 }}>
                        <div className="scout-avatar">{m.initials}</div>
                        <div className="scout-byline-text">
                          <strong>{m.name}</strong>
                          <small>{m.role}{m.company ? ` · ${m.company}` : ""}</small>
                        </div>
                      </div>
                      <span className="scout-rank">{m.rank}</span>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: "12px 0 8px" }}>
                      <span className="scout-topic-tag" style={{ margin: 0 }}>{m.topic_tag}</span>
                      {m.warm_path && (
                        <span
                          className="scout-topic-tag"
                          style={{ margin: 0, background: "#ecfdf5", color: "#047857" }}
                        >
                          🤝 {m.warm_path}
                        </span>
                      )}
                    </div>
                    <p className="scout-evidence-text">{m.evidence}</p>

                    <div className="scout-source-row">
                      {m.source_url ? (
                        <a href={m.source_url} target="_blank" rel="noreferrer">
                          {m.source_label} ↗
                        </a>
                      ) : (
                        <span>{m.source_label}</span>
                      )}
                      {m.source_date && <span>· {m.source_date}</span>}
                      {m.linkedin && (
                        <a href={m.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
                      )}
                      {m.x && (
                        <a href={m.x} target="_blank" rel="noreferrer">X ↗</a>
                      )}
                    </div>

                    <div className="scout-ask-first">
                      <b>{tr("建议第一个问题", "Ask first")}</b>
                      <span>{m.ask_first}</span>
                    </div>

                    <details className="scout-why-details">
                      <summary>
                        {tr(
                          `为什么推荐 · ${m.why_match.length} 条参考出处`,
                          `Why this match · ${m.why_match.length} reference${m.why_match.length === 1 ? "" : "s"}`,
                        )}
                      </summary>
                      <div className="scout-why-list">
                        {m.why_match.map((w, idx) => (
                          <div key={idx}>
                            <strong>{w.source}:</strong> {w.snippet}{" "}
                            {w.url && (
                              <a href={w.url} target="_blank" rel="noreferrer" className="scout-link-btn">
                                {tr("查看 ↗", "Open ↗")}
                              </a>
                            )}
                          </div>
                        ))}
                        <small style={{ color: "#657b90" }}>{m.caveat}</small>
                      </div>
                    </details>

                    <div className="scout-match-foot">
                      <span className="scout-route-note">
                        {m.contact_route === "email"
                          ? tr(`已发现邮箱 · ${m.email}`, `Verified email · ${m.email}`)
                          : m.contact_route === "linkedin"
                            ? tr("公开 LinkedIn 档案 · 可发站内私密邀请", "Public LinkedIn route · Private invite ready")
                            : m.contact_route === "x"
                              ? tr("公开 X 账号 · 可发站内私密邀请", "Public X route · Private invite ready")
                              : tr("暂无直连邮箱 · 可生成一次性邀请链接站内私信", "No verified email yet · Send via private invite")}
                      </span>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        {(m.linkedin || m.x || m.source_url) && (
                          <button
                            type="button"
                            className="scout-pill-btn"
                            style={{ padding: "7px 13px", fontSize: 13 }}
                            onClick={() => void openInCloudBrowser(m.linkedin || m.x || m.source_url)}
                          >
                            🌐 {tr("云浏览器打开", "Open in Browser")}
                          </button>
                        )}
                        <button
                          type="button"
                          className="scout-submit"
                          style={{ padding: "7px 16px", fontSize: 13.5 }}
                          onClick={() => setOpenInlineId(inlineOpen ? null : m.id)}
                        >
                          {inlineOpen ? tr("收起", "Close") : tr("发消息", "Message")}
                        </button>
                      </div>
                    </div>

                    {inlineOpen && (
                      <div className="scout-compose">
                        <div className="scout-compose-to">
                          {tr(`发给 ${m.name}`, `To ${m.name}`)}
                        </div>
                        <textarea
                          value={draftVal}
                          onChange={(e) =>
                            setInlineDrafts((prev) => ({ ...prev, [m.id]: e.target.value }))
                          }
                        />
                        <div className="scout-compose-bar">
                          <small>
                            {tr(
                              "点击发送后将创建站内双向私聊，并生成一次性邀请链接分享给对方。",
                              "Creates a private two-way chat with a one-time invitation link.",
                            )}
                          </small>
                          <button
                            type="button"
                            className="scout-submit"
                            disabled={sendingId === m.id || !draftVal.trim()}
                            onClick={() => void sendFromInline(m)}
                          >
                            {sendingId === m.id ? tr("发送中…", "Sending…") : tr("发送", "Send")}
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* 2 Related People */}
            {searchResult.related.length > 0 && (
              <section style={{ marginTop: 28 }}>
                <div className="scout-sec-head" style={{ marginTop: 0 }}>
                  <div>
                    <h2>{tr("相关人选", "Related people")}</h2>
                    <small style={{ color: "#516982" }}>
                      {tr(
                        "具备相近领域经验，但公开资料未直接确认你提出的全部细分条件。",
                        "Relevant domain experience; public profiles don’t establish every specific constraint.",
                      )}
                    </small>
                  </div>
                </div>
                <div className="scout-related-grid">
                  {searchResult.related.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      className="scout-person-card"
                      onClick={() => openPersonModal(p)}
                    >
                      <div className="scout-byline">
                        <div className="scout-avatar">{p.initials}</div>
                        <div className="scout-byline-text">
                          <strong>{p.name}</strong>
                          <small>{p.role}{p.company ? ` · ${p.company}` : ""}</small>
                        </div>
                      </div>
                      <p className="scout-card-desc">{p.description}</p>
                      <div className="scout-card-foot">
                        <span>{tr("查看并发消息", "View & message")}</span>
                        <span>→</span>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* How I Searched Funnel */}
            <details className="scout-details" style={{ marginTop: 22 }}>
              <summary>
                <span>
                  {tr(
                    `检索过程与日志 · ${searchResult.trace.elapsed_sec}s`,
                    `How I searched · Criteria and log · ${searchResult.trace.elapsed_sec}s`,
                  )}
                </span>
                <span>▾</span>
              </summary>
              <div className="scout-funnel">
                <div>
                  <strong>{searchResult.trace.found}</strong>
                  <small>{tr("发现候选", "Found")}</small>
                </div>
                <div>
                  <strong>{searchResult.trace.reviewed}</strong>
                  <small>{tr("复核资料", "Reviewed")}</small>
                </div>
                <div>
                  <strong>{searchResult.trace.matches}</strong>
                  <small>{tr("核心匹配", "Matches")}</small>
                </div>
              </div>
              <div className="scout-why-list">
                {searchResult.trace.sources.map((s, idx) => (
                  <div key={idx}>
                    <strong>{s.source}</strong> — {s.found} {tr("条记录", "records")} ({s.status})
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}

        {/* ── LANDING DIRECTORY VIEW (3x3 Grid + Curated Lists + Role Examples) ── */}
        {!isResultsMode && (
          <>
            {/* Recommended 9 Contacts (3x3 Grid) */}
            <section>
              <div className="scout-sec-head">
                <div className="scout-sec-title">
                  <h2>
                    {activeListTitle
                      ? activeListTitle
                      : profile.role || profile.recent_query
                        ? tr("为你推荐", "Recommended for you")
                        : tr("精选联系人", "People to talk to")}
                  </h2>
                  <span className="scout-count">
                    {rangeStart}–{rangeEnd} {tr("共", "of")} {filteredPeople.length}
                  </span>
                  {activeListTitle && (
                    <button
                      type="button"
                      className="scout-filter-chip"
                      onClick={() => {
                        setActiveListTitle("");
                        setDirPage(0);
                      }}
                    >
                      {tr("查看全部 ×", "All picks ×")}
                    </button>
                  )}
                </div>

                <div className="scout-pager">
                  <button
                    type="button"
                    aria-label={tr("上一页", "Previous page")}
                    disabled={safePage === 0}
                    onClick={() => setDirPage((p) => Math.max(0, p - 1))}
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    aria-label={tr("下一页", "Next page")}
                    disabled={safePage >= totalPages - 1}
                    onClick={() => setDirPage((p) => Math.min(totalPages - 1, p + 1))}
                  >
                    ›
                  </button>
                </div>
              </div>

              <div className="scout-grid-3">
                {pagePeople.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="scout-person-card"
                    onClick={() => openPersonModal(p)}
                  >
                    <span className="scout-card-msg-icon" aria-hidden="true">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      </svg>
                    </span>
                    <div className="scout-byline">
                      <div className="scout-avatar">{p.initials}</div>
                      <div className="scout-byline-text">
                        <strong>{p.name}</strong>
                        <small>{p.role}{p.company ? ` · ${p.company}` : ""}</small>
                      </div>
                    </div>
                    <p className="scout-card-desc">{p.description}</p>
                    <div className="scout-card-foot">
                      <span>{tr("查看并发消息", "View & message")}</span>
                      <span>→</span>
                    </div>
                  </button>
                ))}
              </div>
            </section>

            {/* Curated Lists (3 visible at a time) */}
            {lists.length > 0 && (
              <section>
                <div className="scout-sec-head">
                  <h2>{tr("精选方向榜单", "Curated lists")}</h2>
                  <div className="scout-pager">
                    <button
                      type="button"
                      aria-label={tr("上一组榜单", "Previous lists")}
                      disabled={listPage === 0}
                      onClick={() => setListPage((p) => Math.max(0, p - 1))}
                    >
                      ‹
                    </button>
                    <button
                      type="button"
                      aria-label={tr("下一组榜单", "Next lists")}
                      disabled={listPage >= listPages - 1}
                      onClick={() => setListPage((p) => Math.min(listPages - 1, p + 1))}
                    >
                      ›
                    </button>
                  </div>
                </div>

                <div className="scout-grid-3">
                  {visibleLists.map((lst) => {
                    const isActive = activeListTitle === lst.title;
                    return (
                      <button
                        key={lst.id}
                        type="button"
                        className={`scout-list-card${isActive ? " active" : ""}`}
                        onClick={() => {
                          setActiveListTitle(isActive ? "" : lst.title);
                          setDirPage(0);
                          window.scrollTo({ top: 180, behavior: "smooth" });
                        }}
                      >
                        <strong>{lst.title}</strong>
                        <div className="scout-list-meta">
                          <span className="scout-stack">
                            {lst.preview_initials.map((ini, i) => (
                              <span key={i}>{ini}</span>
                            ))}
                          </span>
                          <span>{lst.count} {tr("人", "people")}</span>
                          <span style={{ marginLeft: "auto" }}>→</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Find People by Experience (Role Filter Pills + 3 Prompt Cards) */}
            <section style={{ marginTop: 34 }}>
              <div className="scout-sec-head" style={{ marginBottom: 12 }}>
                <h2>{tr("按经验场景找人", "Find people by experience")}</h2>
              </div>

              <div className="scout-role-pills">
                {ROLE_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={roleTab === t.id ? "active" : ""}
                    onClick={() => setRoleTab(t.id)}
                  >
                    {tr(t.labelZh, t.labelEn)}
                  </button>
                ))}
              </div>

              <div className="scout-grid-3">
                {EXAMPLE_PROMPTS[roleTab].map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className="scout-prompt-card"
                    onClick={() => void runSearch(tr(item.zh, item.en))}
                  >
                    <strong>{tr(item.zh, item.en)}</strong>
                    <small>{tr(item.tagZh, item.tagEn)} →</small>
                  </button>
                ))}
              </div>
            </section>
          </>
        )}
      </main>

      {/* ── MODAL 1: Candidate Detail & Outreach ── */}
      {selectedPerson && (
        <div className="scout-backdrop" role="dialog" aria-modal="true" onClick={() => setSelectedPerson(null)}>
          <div className="scout-dialog" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="scout-close" onClick={() => setSelectedPerson(null)} aria-label="Close">
              ×
            </button>

            <div className="scout-byline" style={{ marginBottom: 14 }}>
              <div className="scout-avatar" style={{ width: 60, height: 60, borderRadius: 18, fontSize: 18 }}>
                {selectedPerson.initials}
              </div>
              <div className="scout-byline-text">
                <strong style={{ fontSize: 21 }}>{selectedPerson.name}</strong>
                <small style={{ fontSize: 13.5 }}>
                  {selectedPerson.role}{selectedPerson.company ? ` · ${selectedPerson.company}` : ""}
                </small>
              </div>
            </div>

            <p style={{ fontSize: 15, lineHeight: 1.58, color: "#354e68", marginBottom: 12 }}>
              {selectedPerson.description}
            </p>

            <div className="scout-source-row" style={{ marginBottom: 10 }}>
              {selectedPerson.source && (
                <a href={selectedPerson.source} target="_blank" rel="noreferrer">
                  {tr("公开档案出处 ↗", "Public record ↗")}
                </a>
              )}
              {selectedPerson.website && (
                <a href={selectedPerson.website} target="_blank" rel="noreferrer">
                  {tr("公司官网 ↗", "Company website ↗")}
                </a>
              )}
              {selectedPerson.linkedin && (
                <a href={selectedPerson.linkedin} target="_blank" rel="noreferrer">LinkedIn ↗</a>
              )}
              {selectedPerson.x && (
                <a href={selectedPerson.x} target="_blank" rel="noreferrer">X ↗</a>
              )}
              {(selectedPerson.linkedin || selectedPerson.x || selectedPerson.source || selectedPerson.website) && (
                <button
                  type="button"
                  className="scout-link-btn"
                  onClick={() =>
                    void openInCloudBrowser(
                      selectedPerson.linkedin || selectedPerson.x || selectedPerson.source || selectedPerson.website,
                    )
                  }
                >
                  🌐 {tr("在云浏览器打开", "Open in Browser")}
                </button>
              )}
            </div>

            <small style={{ display: "block", fontSize: 12, color: "#657b90", marginBottom: 14 }}>
              {tr(
                "信息整理自公开资料，不代表对方已注册 LokaChat。发送后将生成一次性邀请链接供对方直接回复。",
                "Based on public records. Sending creates a private chat and one-time invitation link.",
              )}
            </small>

            <div className="scout-compose" style={{ marginTop: 0 }}>
              <div className="scout-compose-to">
                {tr(`发给 ${selectedPerson.name}`, `To ${selectedPerson.name}`)}
              </div>
              <textarea
                value={modalDraft}
                onChange={(e) => setModalDraft(e.target.value)}
              />
              <div className="scout-compose-bar">
                <small>{tr("支持随时编辑开场白", "Edit before sending")}</small>
                <button
                  type="button"
                  className="scout-submit"
                  disabled={modalSending || !modalDraft.trim()}
                  onClick={() => void sendFromModal()}
                >
                  {modalSending ? tr("发送中…", "Sending…") : tr("发送", "Send")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 2: Personalize ── */}
      {personalizeOpen && (
        <div className="scout-backdrop" role="dialog" aria-modal="true" onClick={() => setPersonalizeOpen(false)}>
          <div className="scout-dialog" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="scout-close" onClick={() => setPersonalizeOpen(false)} aria-label="Close">
              ×
            </button>
            <h2 style={{ fontSize: 22, fontWeight: 580, marginBottom: 6 }}>
              {tr("个性化推荐设置", "Personalize recommendations")}
            </h2>
            <p style={{ fontSize: 14, color: "#516982", marginBottom: 16 }}>
              {tr(
                "选择你的角色和当前目标，用来优化首页 9 位推荐排序与开场问题。",
                "Pick your role and current goal to rank recommendations and tailor suggested openers.",
              )}
            </p>

            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              {tr("你的角色", "Your role")}
            </div>
            <div className="scout-role-pills" style={{ marginBottom: 16 }}>
              {PERSONALIZE_ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={pRole === r ? "active" : ""}
                  onClick={() => setPRole(pRole === r ? "" : r)}
                >
                  {r}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 6 }}>
              {tr("当前目标或 LinkedIn 简介（可选）", "Current goal or LinkedIn headline (optional)")}
            </div>
            <textarea
              value={pGoal}
              onChange={(e) => setPGoal(e.target.value)}
              placeholder={tr(
                "例如：正在找 AI 基础设施种子轮投资人，或正在解决双边市场冷启动",
                "e.g. Raising seed for AI infra, or solving marketplace buyer liquidity",
              )}
              style={{
                width: "100%",
                minHeight: 82,
                padding: "10px 12px",
                borderRadius: 14,
                background: "#f0f5fa",
                border: "1px solid #dce6ef",
                fontSize: 14,
                marginBottom: 14,
              }}
            />

            <div style={{ padding: 14, borderRadius: 15, background: "#eef5fc", border: "1px solid #d6e6f5", marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 4 }}>
                <span style={{ fontSize: 13.5, fontWeight: 600 }}>
                  {tr("连接工作数据源 · 让分身自动持续学习", "Auto-learn from your work (Twin 15D Memory)")}
                </span>
                <small style={{ fontSize: 11.5, color: "#376594", fontWeight: 500 }}>
                  {tr(`${memoryCount} 条记忆 · 每 10 分钟同步`, `${memoryCount} memories · auto-syncs`)}
                </small>
              </div>
              <p style={{ fontSize: 12.5, color: "#516982", marginBottom: 10 }}>
                {tr(
                  "授权后，分身会在后台持续学习你的项目、人脉与风格，自动优化找人排序、标出邮件暖关系并定制开场白。",
                  "Your Twin quietly learns your projects, email warm paths, and voice in the background to sharpen matches & openers.",
                )}
              </p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
                {TWIN_SOURCES.map((src) => {
                  const conn = connectedSources.find((c) => c.scope === src.scope);
                  const busy = connectingScope === src.scope;
                  return (
                    <button
                      key={src.scope}
                      type="button"
                      className="scout-pill-btn"
                      disabled={busy}
                      style={
                        conn
                          ? { background: "#ecfdf5", borderColor: "#a7f3d0", color: "#047857", padding: "6px 12px", fontSize: 12.5 }
                          : { background: "#ffffff", padding: "6px 12px", fontSize: 12.5 }
                      }
                      onClick={() => void handleConnectSource(src.scope)}
                      title={conn ? `${conn.account} — click to reconnect` : undefined}
                    >
                      <span>
                        {busy
                          ? tr("跳转中…", "Connecting…")
                          : conn
                            ? `✓ ${tr(src.labelZh, src.labelEn)}`
                            : `+ ${tr(src.labelZh, src.labelEn)}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {authorizedApps.length > 0 && (
              <div style={{ padding: 14, borderRadius: 15, background: "#f8fbfe", border: "1px solid #dce6ef", marginBottom: 14 }}>
                <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>
                  {tr("已授权外部应用", "Authorized external apps")}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {authorizedApps.map((g) => (
                    <div
                      key={g.grant_id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                        padding: "8px 10px",
                        borderRadius: 11,
                        background: "#ffffff",
                        border: "1px solid #e3ecf4",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <strong style={{ display: "block", fontSize: 13 }}>{g.client_name}</strong>
                        <small style={{ display: "block", fontSize: 11.5, color: "#657b90" }}>
                          {g.scopes.join(" · ")}
                        </small>
                      </div>
                      <button
                        type="button"
                        className="scout-link-btn"
                        style={{ color: "#8c3944" }}
                        onClick={async () => {
                          await api.revokeOAuthGrant(g.grant_id);
                          setAuthorizedApps((prev) => prev.filter((x) => x.grant_id !== g.grant_id));
                        }}
                      >
                        {tr("撤销授权", "Revoke")}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ padding: 14, borderRadius: 15, background: "#f0f5fa", marginBottom: 16 }}>
              <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 4 }}>
                {tr("导入 LinkedIn 联系人 CSV（仅本机解析）", "Import LinkedIn Connections.csv (local only)")}
              </div>
              <p style={{ fontSize: 12.5, color: "#516982", marginBottom: 10 }}>
                {tr(
                  "仅在你的浏览器本地提取公司名称用于推荐排序，不会上传原始文件。",
                  "Parsed locally in your browser to prioritize relevant backgrounds. Raw CSV is never uploaded.",
                )}
              </p>
              <label className="scout-pill-btn" style={{ display: "inline-flex" }}>
                <span>{tr("选择 CSV 文件", "Choose CSV file")}</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  style={{ display: "none" }}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleCsvUpload(f);
                  }}
                />
              </label>
              {pStatus && <p style={{ fontSize: 12.5, color: "#2c638f", marginTop: 8 }}>{pStatus}</p>}
            </div>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
              <button type="button" className="scout-link-btn" onClick={() => void resetPersonalize()}>
                {tr("重置偏好", "Reset")}
              </button>
              <button type="button" className="scout-submit" disabled={pSaving} onClick={() => void savePersonalize()}>
                {pSaving ? tr("保存中…", "Saving…") : tr("保存并重新排序", "Save preferences")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL 3: Invitation-Based Two-Way Messages ── */}
      {inboxOpen && (
        <div className="scout-backdrop" role="dialog" aria-modal="true" onClick={() => setInboxOpen(false)}>
          <div className="scout-dialog chat" onClick={(e) => e.stopPropagation()}>
            <div className="scout-chat-head">
              {activeRoom && (
                <button
                  type="button"
                  className="scout-pill-btn ghost"
                  style={{ padding: "5px 9px" }}
                  onClick={() => setActiveRoom(null)}
                  aria-label={tr("返回消息列表", "All messages")}
                >
                  ‹
                </button>
              )}
              <h2>{activeRoom ? activeRoom.contact_name : tr("站内私信", "Messages")}</h2>
              <button
                type="button"
                className="scout-pill-btn ghost"
                style={{ padding: "4px 9px", fontSize: 19 }}
                onClick={() => setInboxOpen(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            {!activeRoom ? (
              <div className="scout-chat-list">
                {rooms.length === 0 ? (
                  <div style={{ padding: "36px 22px", textAlign: "center" }}>
                    <h3 style={{ fontSize: 18, marginBottom: 8 }}>
                      {tr("还没有私信对话", "No conversations yet")}
                    </h3>
                    <p style={{ fontSize: 14, color: "#516982", marginBottom: 16 }}>
                      {tr(
                        "在首页或搜索结果里点任意联系人的「发消息」，即可创建邀请制双向私聊。",
                        "Open any person card and click Send to start an invitation-based two-way chat.",
                      )}
                    </p>
                    <button type="button" className="scout-submit" onClick={() => setInboxOpen(false)}>
                      {tr("去发现联系人", "Browse people")}
                    </button>
                  </div>
                ) : (
                  rooms.map((r) => (
                    <button key={r.room_id} type="button" className="scout-chat-row" onClick={() => void openRoom(r)}>
                      <div className="scout-avatar">{r.initials}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                          <strong style={{ fontSize: 15 }}>{r.contact_name}</strong>
                          <small style={{ fontSize: 11.5, color: r.status === "active" ? "#1c6b48" : "#516982" }}>
                            {r.status === "active"
                              ? tr("对方已加入", "Joined")
                              : tr("等待对方加入", "Waiting for guest")}
                          </small>
                        </div>
                        <small style={{ display: "block", color: "#516982", fontSize: 13, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {r.last_message}
                        </small>
                      </div>
                      {r.owner_unread > 0 && <span className="scout-badge">{r.owner_unread}</span>}
                    </button>
                  ))
                )}
              </div>
            ) : (
              <>
                {activeRoom.status === "waiting" && (
                  <div className="scout-chat-notice">
                    <b>{tr("等待对方加入", "Waiting for guest")}</b>
                    <p style={{ marginTop: 4 }}>
                      {tr(
                        `把这条私密邀请链接发给 ${activeRoom.contact_name}，对方无需注册即可直接查看并回复。`,
                        `Share this private invitation with ${activeRoom.contact_name}. The first person to accept can read and reply without signing up.`,
                      )}
                    </p>
                    <div className="scout-chat-notice-actions">
                      <button
                        type="button"
                        className="scout-submit"
                        style={{ padding: "6px 13px", fontSize: 12.5 }}
                        onClick={() => void copyInvite(activeRoom)}
                      >
                        {copiedId === activeRoom.room_id
                          ? tr("✓ 已复制邀请链接", "✓ Invite link copied")
                          : tr("复制邀请链接", "Copy invite link")}
                      </button>
                      <a
                        href={mailtoInvite(activeRoom)}
                        className="scout-pill-btn"
                        style={{ padding: "6px 13px", fontSize: 12.5, textDecoration: "none" }}
                      >
                        {tr("通过邮件邀请", "Invite by email")}
                      </a>
                    </div>
                  </div>
                )}

                <div ref={chatLogRef} className="scout-chat-log">
                  {activeRoom.messages.map((m) => {
                    const isMine = m.sender === "owner";
                    const time = new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                    return (
                      <div key={m.msg_id} className={`scout-chat-line${isMine ? " mine" : ""}`}>
                        <div className="scout-chat-bubble">{m.body}</div>
                        <small>
                          {isMine ? tr("你", "You") : (m.sender_name || activeRoom.contact_name)} · {time}
                        </small>
                      </div>
                    );
                  })}
                </div>

                <form className="scout-chat-composer" onSubmit={(e) => void sendReplyInRoom(e)}>
                  <textarea
                    value={replyDraft}
                    onChange={(e) => setReplyDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void sendReplyInRoom(e);
                      }
                    }}
                    placeholder={tr("输入消息…", "Write a message…")}
                  />
                  <button type="submit" className="scout-submit" disabled={replySending || !replyDraft.trim()}>
                    {tr("发送", "Send")}
                  </button>
                </form>

                <div className="scout-chat-foot">
                  <span>{tr("7 天无活动自动过期", "Expires after 7 days of inactivity")}</span>
                  <button
                    type="button"
                    className="scout-link-btn"
                    onClick={() => void removeRoom(activeRoom.room_id)}
                  >
                    {tr("删除对话", "Delete chat")}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Slide-over Built-in Cloud Browser Drawer ── */}
      <ScoutBrowserDrawer
        open={browserOpen}
        session={browserSession}
        busy={browserBusy}
        error={browserError}
        onNavigate={openInCloudBrowser}
        onTakeoverToggle={toggleBrowserTakeover}
        onClose={closeCloudBrowser}
      />
    </div>
  );
}
