import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLang } from "../i18n";
import {
  createScoutApi,
  type TvChannelState,
  type TvExpert,
  type TvRoundtableTurn,
  type TvTopic,
} from "./scoutApi";
import { ParticleOrb } from "../tv/ParticleOrb";
import {
  IconArrowLeft,
  IconMic,
  IconMicOff,
  IconPause,
  IconPlay,
  IconSearch,
  IconSend,
  IconSpark,
  IconUsers,
  IconVolume,
  IconVolumeMute,
  IconX,
} from "../tv/Icons";

interface Props {
  api: ReturnType<typeof createScoutApi>;
  twinName: string;
  similarityPct: number;
  onOpenTwinModal: () => void;
  onFindPeople: (query: string) => void;
}

type ChannelView = "broadcast" | "call";

export function MagicTvChannel({
  api,
  twinName,
  similarityPct,
  onOpenTwinModal,
  onFindPeople,
}: Props) {
  const lang = useLang();
  const isZh = lang === "zh";
  const tr = useCallback((zh: string, en: string) => (isZh ? zh : en), [isZh]);

  const [state, setState] = useState<TvChannelState | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ChannelView>("broadcast");
  const [activeIds, setActiveIds] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<TvTopic | null>(null);
  const [customTopicInput, setCustomTopicInput] = useState("");
  const [turns, setTurns] = useState<TvRoundtableTurn[]>([]);
  const [findQuery, setFindQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [input, setInput] = useState("");
  const [voiceOn, setVoiceOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speakingSpeakerId, setSpeakingSpeakerId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [summonOpen, setSummonOpen] = useState(false);
  const [summonText, setSummonText] = useState("");
  const [summonBusy, setSummonBusy] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const recognitionRef = useRef<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const speechAbortRef = useRef(false);

  const stopSpeech = useCallback(() => {
    speechAbortRef.current = true;
    try {
      window.speechSynthesis?.cancel();
    } catch {
      /* ignore */
    }
    setSpeakingSpeakerId(null);
  }, []);

  const speakTurns = useCallback(
    (newTurns: TvRoundtableTurn[]) => {
      if (!voiceOn || muted || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      stopSpeech();
      speechAbortRef.current = false;
      const synth = window.speechSynthesis;
      const queue = [...newTurns];
      const next = () => {
        if (speechAbortRef.current || queue.length === 0) {
          setSpeakingSpeakerId(null);
          return;
        }
        const item = queue.shift()!;
        const utt = new SpeechSynthesisUtterance(item.text);
        utt.lang = isZh ? "zh-CN" : "en-US";
        utt.pitch = item.voice_pitch || 1.0;
        utt.rate = item.voice_rate || 1.04;
        utt.onstart = () => setSpeakingSpeakerId(item.speaker_id);
        utt.onend = () => next();
        utt.onerror = () => next();
        synth.speak(utt);
      };
      next();
    },
    [voiceOn, muted, isZh, stopSpeech],
  );

  // Load 15D-backed channel state (domain-matched experts + personalized topics)
  useEffect(() => {
    let alive = true;
    (async () => {
      setLoading(true);
      try {
        const res = await api.getTvChannel();
        if (!alive) return;
        setState(res);
        setActiveIds(res.default_active_ids || res.experts.slice(0, 3).map((e: TvExpert) => e.id));
        if (res.topics.length > 0) {
          setSelectedTopic(res.topics[0]);
        }
      } catch {
        /* ignore */
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      stopSpeech();
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
    };
  }, [api, stopSpeech]);

  // Live call duration timer
  useEffect(() => {
    if (view !== "call") {
      setElapsedSec(0);
      return;
    }
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [view]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, busy]);

  const activeExperts = useMemo(() => {
    if (!state) return [];
    const set = new Set(activeIds);
    const picked = state.experts.filter((e) => set.has(e.id));
    return picked.length > 0 ? picked : state.experts.slice(0, 3);
  }, [state, activeIds]);

  const toggleExpert = (id: string) => {
    setActiveIds((prev) => {
      if (prev.includes(id)) {
        if (prev.length <= 1) return prev;
        return prev.filter((x) => x !== id);
      }
      if (prev.length >= 4) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  const runRoundtable = useCallback(
    async (topicTitle: string, userMessage = "", resetTurns = false) => {
      if (!topicTitle.trim() || busy) return;
      stopSpeech();
      setView("call");
      setBusy(true);

      const baseTurns = resetTurns ? [] : turns;
      const nextTurns = [...baseTurns];
      if (userMessage.trim()) {
        nextTurns.push({
          speaker_id: "user",
          speaker_name: tr("你", "You"),
          speaker_role: tr("插话", "Live"),
          initials: "ME",
          accent: "#0f1115",
          voice_pitch: 1.0,
          voice_rate: 1.0,
          text: userMessage.trim(),
        });
      }
      setTurns(nextTurns);

      try {
        const res = await api.runTvRoundtable({
          topic: topicTitle,
          active_agents: activeExperts,
          user_message: userMessage,
          history: nextTurns.slice(-6).map((t) => ({ speaker: t.speaker_name, text: t.text })),
          lang: isZh ? "zh" : "en",
        });
        const merged = [...nextTurns, ...(res.turns || [])];
        setTurns(merged);
        if (res.find_people_query) setFindQuery(res.find_people_query);
        if (res.turns && res.turns.length > 0) speakTurns(res.turns);
      } catch {
        setTurns((prev) => [
          ...prev,
          {
            speaker_id: "system",
            speaker_name: tr("系统", "System"),
            speaker_role: "",
            initials: "!",
            accent: "#8a92a0",
            voice_pitch: 1.0,
            voice_rate: 1.0,
            text: tr("圆桌连接暂时中断，请再试一次。", "Connection interrupted. Please try again."),
          },
        ]);
      } finally {
        setBusy(false);
      }
    },
    [api, activeExperts, busy, isZh, speakTurns, stopSpeech, tr, turns],
  );

  const handleSelectTopic = (tp: TvTopic) => {
    setSelectedTopic(tp);
    setFindQuery("");
    const title = isZh ? tp.title_zh : tp.title_en;
    void runRoundtable(title, "", true);
  };

  const handleStartCustomTopic = () => {
    const q = customTopicInput.trim();
    if (!q) {
      if (selectedTopic) handleSelectTopic(selectedTopic);
      return;
    }
    const custom: TvTopic = {
      id: `custom_${Date.now()}`,
      title_zh: q,
      title_en: q,
      tag: tr("自选议题", "Custom"),
    };
    setSelectedTopic(custom);
    setCustomTopicInput("");
    setFindQuery("");
    void runRoundtable(q, "", true);
  };

  const handleSendInterrupt = () => {
    const msg = input.trim();
    if (!msg) return;
    setInput("");
    const title = selectedTopic ? (isZh ? selectedTopic.title_zh : selectedTopic.title_en) : msg;
    void runRoundtable(title, msg, false);
  };

  const toggleVoiceChannel = () => {
    if (voiceOn) {
      stopSpeech();
      try {
        recognitionRef.current?.stop();
      } catch {
        /* ignore */
      }
      setListening(false);
      setVoiceOn(false);
      return;
    }
    setVoiceOn(true);
    setMuted(false);
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) return;
    try {
      const rec = new SpeechRec();
      rec.lang = isZh ? "zh-CN" : "en-US";
      rec.continuous = true;
      rec.interimResults = false;
      rec.onstart = () => setListening(true);
      rec.onend = () => setListening(false);
      rec.onresult = (ev: any) => {
        const last = ev.results[ev.results.length - 1];
        const transcript = (last?.[0]?.transcript || "").trim();
        if (transcript.length >= 2) {
          stopSpeech();
          const title = selectedTopic
            ? isZh
              ? selectedTopic.title_zh
              : selectedTopic.title_en
            : transcript;
          void runRoundtable(title, transcript, false);
        }
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      /* TTS-only fallback */
    }
  };

  const handleSummon = async () => {
    const p = summonText.trim();
    if (!p || summonBusy) return;
    setSummonBusy(true);
    try {
      const res = await api.summonTvExpert(p, state?.domain || "web3_ai");
      if (res.expert) {
        setState((prev) => (prev ? { ...prev, experts: [res.expert, ...prev.experts] } : prev));
        setActiveIds((prev) => [res.expert.id, ...prev.slice(0, 3)]);
        setSummonText("");
        setSummonOpen(false);
      }
    } catch {
      /* ignore */
    } finally {
      setSummonBusy(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${m}:${s}`;
  };

  const rows = useMemo(() => {
    const tps = state?.topics || [];
    return [
      tps.filter((_, i) => i % 3 === 0),
      tps.filter((_, i) => i % 3 === 1),
      tps.filter((_, i) => i % 3 === 2),
    ];
  }, [state]);

  const currentTopicTitle = selectedTopic
    ? isZh
      ? selectedTopic.title_zh
      : selectedTopic.title_en
    : "";

  const activeSpeakerObj = useMemo(() => {
    if (!speakingSpeakerId) return null;
    if (speakingSpeakerId === "twin") return { name: twinName, role: tr("你的 1:1 分身", "Your 1:1 Twin") };
    const ex = state?.experts.find((e) => e.id === speakingSpeakerId);
    if (ex) return { name: isZh ? ex.name_zh : ex.name_en, role: ex.domain };
    return null;
  }, [speakingSpeakerId, state, twinName, isZh, tr]);

  if (loading) {
    return (
      <div className="stv-shell">
        <div className="stv-chassis">
          <div className="stv-loading">
            <ParticleOrb size={76} speaking />
            <span>{tr("正在同步你的 15D 识海与领域专家…", "Syncing your 15D Memory Sea & domain experts…")}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="stv-shell">
      <div className="stv-chassis">
        <div className="stv-body">
          {/* ── Left: Porcelain Optical Stage ── */}
          <div className="stv-screen">
            <div className="stv-screen-sheen" aria-hidden="true" />

            {view === "broadcast" ? (
              <div className="stv-stage">
                {/* Minimal Broadcast Header */}
                <div className="stv-stage-header">
                  <div className="stv-stage-meta">
                    <span className="stv-live-dot" />
                    <span className="stv-meta-strong">
                      {isZh ? state?.domain_label_zh : state?.domain_label_en}
                    </span>
                    <span className="stv-sep">·</span>
                    <span>
                      {tr(`${state?.memory_count || 0} 条识海记忆`, `${state?.memory_count || 0} memories`)}
                    </span>
                    <span className="stv-sep">·</span>
                    <span>
                      {tr(`${activeExperts.length} 位专家待命`, `${activeExperts.length} experts ready`)}
                    </span>
                  </div>
                  <div className="stv-stage-actions">
                    <button
                      type="button"
                      className="stv-circle-btn"
                      onClick={() => setPaused((p) => !p)}
                      title={paused ? tr("继续流动", "Resume stream") : tr("暂停流动", "Pause stream")}
                    >
                      {paused ? <IconPlay size={14} /> : <IconPause size={14} />}
                    </button>
                    <button
                      type="button"
                      className="stv-pill-btn"
                      onClick={() => setSummonOpen(true)}
                    >
                      <IconUsers size={13} />
                      <span>{tr("专家席位", "Experts")}</span>
                    </button>
                  </div>
                </div>

                {/* Centered Studio Hero */}
                <div className="stv-hero">
                  <ParticleOrb size={86} speaking={false} />
                  <h1>
                    {tr(
                      `${twinName} 正在为你推演常驻议题`,
                      `${twinName} is curating live topics for you`,
                    )}
                  </h1>
                  <p>
                    {tr(
                      "点击下方任意议题开启真人级圆桌，或点击右侧头像调整在场专家",
                      "Select any topic below to start a live roundtable, or toggle experts on the right rail",
                    )}
                  </p>
                </div>

                {/* Porcelain Danmaku Topic River */}
                <div
                  className={`stv-river ${paused ? "is-paused" : ""}`}
                  onMouseEnter={() => setPaused(true)}
                  onMouseLeave={() => setPaused(false)}
                >
                  {rows.map((row, rIdx) => (
                    <div key={rIdx} className={`stv-marquee-row row-${rIdx}`}>
                      <div className="stv-marquee-track">
                        {[...row, ...row].map((tp, idx) => (
                          <button
                            key={`${tp.id}_${idx}`}
                            type="button"
                            className="stv-topic-pill"
                            onClick={() => handleSelectTopic(tp)}
                          >
                            <span className="stv-topic-tag">{tp.tag}</span>
                            <span className="stv-topic-title">
                              {isZh ? tp.title_zh : tp.title_en}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Bottom Studio Quick-Start Bar */}
                <div className="stv-broadcast-dock">
                  <div className="stv-dock-input-wrap">
                    <IconSpark size={15} className="stv-dock-icon" />
                    <input
                      className="stv-dock-input"
                      value={customTopicInput}
                      onChange={(e) => setCustomTopicInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") handleStartCustomTopic();
                      }}
                      placeholder={tr(
                        "输入任意你想讨论的问题，直接拉起分身与专家圆桌…",
                        "Enter any topic to launch a live roundtable with your Twin & experts…",
                      )}
                    />
                    <button
                      type="button"
                      className="stv-solid-btn"
                      onClick={handleStartCustomTopic}
                    >
                      <span>{tr("开启圆桌", "Start Roundtable")}</span>
                      <IconSend size={13} />
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* ── STATE 2: Live Roundtable Call Room ── */
              <div className="stv-stage stv-call-stage">
                {/* Clean Call Top Nav */}
                <div className="stv-call-nav">
                  <div className="stv-call-nav-left">
                    <button
                      type="button"
                      className="stv-pill-btn"
                      onClick={() => {
                        stopSpeech();
                        setView("broadcast");
                      }}
                    >
                      <IconArrowLeft size={13} />
                      <span>{tr("频道", "Channel")}</span>
                    </button>
                    <div className="stv-call-topic" title={currentTopicTitle}>
                      <span className="stv-live-dot" />
                      <span>{currentTopicTitle}</span>
                    </div>
                  </div>
                  <div className="stv-call-nav-right">
                    <span className="stv-timer" translate="no">{formatTimer(elapsedSec)}</span>
                    <button
                      type="button"
                      className="stv-pill-btn"
                      onClick={() => onFindPeople(findQuery || currentTopicTitle)}
                    >
                      <IconSearch size={13} />
                      <span>{tr("找真人解决", "Find Humans")}</span>
                    </button>
                  </div>
                </div>

                {/* Compact Living Presence Strip */}
                <div className="stv-presence-strip">
                  <div className="stv-presence-orb">
                    <ParticleOrb size={56} speaking={busy || Boolean(speakingSpeakerId)} />
                    <div className="stv-presence-status">
                      <strong>
                        {busy
                          ? tr("专家正在交锋…", "Roundtable thinking…")
                          : activeSpeakerObj
                            ? activeSpeakerObj.name
                            : `${twinName} · ${tr("圆桌在线", "Live")}`}
                      </strong>
                      <span>
                        {busy
                          ? tr("结合你的 15D 识海生成真实观点", "Synthesizing from your 15D Memory Sea")
                          : activeSpeakerObj
                            ? activeSpeakerObj.role
                            : tr("随时打字或开麦插话", "Type or speak anytime to interrupt")}
                      </span>
                    </div>
                  </div>
                  <div className="stv-participant-chips">
                    <button
                      type="button"
                      className={`stv-p-chip ${speakingSpeakerId === "twin" ? "is-speaking" : ""}`}
                      onClick={onOpenTwinModal}
                      title={tr("查看 15D 识海与成长", "Open 15D Memory Sea")}
                    >
                      <span className="stv-live-dot" />
                      <span>{twinName}</span>
                      <span className="stv-p-pct" translate="no">{similarityPct}%</span>
                    </button>
                    {activeExperts.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        className={`stv-p-chip ${speakingSpeakerId === ex.id ? "is-speaking" : ""}`}
                        onClick={() => setSummonOpen(true)}
                      >
                        <span className="stv-p-init" translate="no">{ex.initials}</span>
                        <span>{isZh ? ex.name_zh : ex.name_en}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Clean Editorial Transcript (No nested boxes!) */}
                <div className="stv-transcript">
                  {turns.map((t, i) => {
                    const isUser = t.speaker_id === "user";
                    const isTwin = t.speaker_id === "twin";
                    return (
                      <div
                        key={i}
                        className={`stv-turn ${isUser ? "is-user" : ""} ${speakingSpeakerId === t.speaker_id ? "is-speaking" : ""}`}
                      >
                        <div
                          className={`stv-turn-badge ${isUser ? "is-obsidian" : isTwin ? "is-twin" : ""}`}
                          translate="no"
                        >
                          {t.initials}
                        </div>
                        <div className="stv-turn-content">
                          <div className="stv-turn-head">
                            <strong>{t.speaker_name}</strong>
                            {t.speaker_role && <span>{t.speaker_role}</span>}
                          </div>
                          <p>{t.text}</p>
                        </div>
                      </div>
                    );
                  })}
                  {busy && (
                    <div className="stv-turn is-thinking">
                      <div className="stv-turn-badge" translate="no">…</div>
                      <div className="stv-turn-content">
                        <p>{tr("正在结合 15D 识海展开新一轮交锋…", "Generating next roundtable turn from your 15D memory…")}</p>
                      </div>
                    </div>
                  )}
                  <div ref={transcriptEndRef} />
                </div>

                {/* Floating Ceramic Call Dock */}
                <div className="stv-call-dock">
                  <button
                    type="button"
                    className={`stv-circle-btn ${voiceOn ? "is-active-solid" : ""}`}
                    onClick={toggleVoiceChannel}
                    title={voiceOn ? tr("关闭语音插话", "Stop voice") : tr("开启语音插话", "Start voice")}
                  >
                    {voiceOn ? <IconMic size={15} /> : <IconMicOff size={15} />}
                  </button>
                  {voiceOn && (
                    <button
                      type="button"
                      className="stv-circle-btn"
                      onClick={() => {
                        if (!muted) stopSpeech();
                        setMuted((m) => !m);
                      }}
                      title={muted ? tr("取消静音", "Unmute") : tr("静音播报", "Mute voice")}
                    >
                      {muted ? <IconVolumeMute size={15} /> : <IconVolume size={15} />}
                    </button>
                  )}
                  <input
                    className="stv-call-input"
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSendInterrupt();
                      }
                    }}
                    placeholder={
                      listening
                        ? tr("正在听你说话…", "Listening live…")
                        : tr("随时插话改变讨论方向（按回车立即切入）…", "Interrupt anytime (Enter to jump in)…")
                    }
                  />
                  <button
                    type="button"
                    className="stv-solid-circle-btn"
                    disabled={busy || !input.trim()}
                    onClick={handleSendInterrupt}
                    title={tr("发送插话", "Send")}
                  >
                    <IconSend size={14} />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ── Right: 76px Slim Ceramic Circular Avatar Rail ── */}
          <aside className="stv-rail" aria-label={tr("在场与可选专家", "Experts rail")}>
            {/* Owner 1:1 Twin Avatar */}
            <button
              type="button"
              className="stv-rail-item is-twin"
              onClick={onOpenTwinModal}
              data-label={`${twinName} · ${similarityPct}%`}
              title={tr("查看 15D 识海与分身成长", "Open 15D Memory Sea & Growth")}
            >
              <span className="stv-rail-avatar is-twin-avatar">
                <img src="/twin-mascot.webp" alt={twinName} />
                <span className="stv-rail-pip" />
              </span>
              <span className="stv-rail-caption">{twinName}</span>
            </button>

            <div className="stv-rail-divider" />

            {/* Domain-Matched Expert Circles */}
            <div className="stv-rail-list">
              {(state?.experts || []).map((ex: TvExpert) => {
                const isOn = activeIds.includes(ex.id);
                const isSpeaking = speakingSpeakerId === ex.id;
                const displayName = isZh ? ex.name_zh : ex.name_en;
                const shortCaption = isZh
                  ? displayName.replace(/专家|架构师|合伙人|顾问/g, "").split("与")[0].slice(0, 4)
                  : ex.initials;
                return (
                  <button
                    key={ex.id}
                    type="button"
                    className={`stv-rail-item ${isOn ? "is-on" : ""} ${isSpeaking ? "is-speaking" : ""}`}
                    onClick={() => toggleExpert(ex.id)}
                    title={`${displayName} · ${ex.domain}\n${isZh ? ex.lens_zh : ex.lens_en}`}
                  >
                    <span className="stv-rail-avatar" translate="no">
                      {ex.initials}
                    </span>
                    <span className="stv-rail-caption">
                      {shortCaption}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className="stv-rail-add"
              onClick={() => setSummonOpen(true)}
              title={tr("召唤自定义领域专家", "Summon custom expert")}
            >
              +
            </button>
          </aside>
        </div>
      </div>

      {/* ── Clean Monochrome Expert Management & Summon Modal ── */}
      {summonOpen && (
        <div className="stv-modal-backdrop" onClick={() => setSummonOpen(false)}>
          <div className="stv-modal" onClick={(e) => e.stopPropagation()}>
            <div className="stv-modal-head">
              <div>
                <h3>{tr("专家席位与自定义召唤", "Roundtable Experts")}</h3>
                <p>
                  {tr(
                    "已根据你的 15D 识海匹配专属领域专家（最多同时在场 4 位）",
                    "Matched to your 15D Memory Sea (up to 4 active on stage)",
                  )}
                </p>
              </div>
              <button
                type="button"
                className="stv-circle-btn"
                onClick={() => setSummonOpen(false)}
                aria-label="Close"
              >
                <IconX size={14} />
              </button>
            </div>

            <div className="stv-summon-row">
              <input
                className="stv-modal-input"
                value={summonText}
                onChange={(e) => setSummonText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && void handleSummon()}
                placeholder={tr(
                  "临时召唤任意专家，如：Solana MEV 架构师 / 美国合规律师…",
                  "Summon any specialist, e.g. Solana MEV Architect / US Crypto Counsel…",
                )}
              />
              <button
                type="button"
                className="stv-solid-btn"
                disabled={summonBusy || !summonText.trim()}
                onClick={() => void handleSummon()}
              >
                {summonBusy ? tr("生成中…", "Creating…") : tr("召唤入场", "Summon")}
              </button>
            </div>

            <div className="stv-expert-list">
              {(state?.experts || []).map((ex) => {
                const isOn = activeIds.includes(ex.id);
                return (
                  <button
                    key={ex.id}
                    type="button"
                    className={`stv-expert-row ${isOn ? "is-on" : ""}`}
                    onClick={() => toggleExpert(ex.id)}
                  >
                    <div className="stv-expert-row-init" translate="no">{ex.initials}</div>
                    <div className="stv-expert-row-body">
                      <div className="stv-expert-row-top">
                        <strong>{isZh ? ex.name_zh : ex.name_en}</strong>
                        <span>{ex.domain}</span>
                      </div>
                      <p>{isZh ? ex.lens_zh : ex.lens_en}</p>
                    </div>
                    <span className={`stv-expert-state ${isOn ? "is-on" : ""}`}>
                      {isOn ? tr("在场", "Active") : tr("邀请", "Invite")}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default MagicTvChannel;
