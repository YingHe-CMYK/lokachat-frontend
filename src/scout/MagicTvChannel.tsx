import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { lang, tr } from "../i18n";
import type {
  createScoutApi,
  TvChannelState,
  TvExpert,
  TvRoundtableTurn,
  TvTopic,
} from "./scoutApi";

interface TranscriptEntry {
  id: string;
  isUser?: boolean;
  speaker_id: string;
  speaker_name: string;
  speaker_role: string;
  initials: string;
  accent: string;
  text: string;
}

type SpeechRecLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

export default function MagicTvChannel({
  api,
  twinName,
  similarityPct,
  onOpenTwinModal,
  onFindPeople,
}: {
  api: ReturnType<typeof createScoutApi>;
  twinName: string;
  similarityPct: number;
  onOpenTwinModal: () => void;
  onFindPeople: (query: string) => void;
}) {
  const [channel, setChannel] = useState<TvChannelState | null>(null);
  const [experts, setExperts] = useState<TvExpert[]>([]);
  const [activeIds, setActiveIds] = useState<string[]>([]);
  const [topics, setTopics] = useState<TvTopic[]>([]);
  const [currentTopic, setCurrentTopic] = useState("");
  const [danmakuPaused, setDanmakuPaused] = useState(false);

  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [findQuery, setFindQuery] = useState("");
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // Dynamic expert drawer & summon
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [summonInput, setSummonInput] = useState("");
  const [summoning, setSummoning] = useState(false);

  // Live Voice Call Mode (default OFF so it's never noisy on page load)
  const [voiceCallOn, setVoiceCallOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const speechRecRef = useRef<SpeechRecLike | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const activeExperts = useMemo(
    () => experts.filter((e) => activeIds.includes(e.id)),
    [experts, activeIds],
  );

  // Split 9 topics cleanly across 3 calm danmaku tracks
  const tracks = useMemo(() => {
    const t: TvTopic[][] = [[], [], []];
    topics.forEach((item, idx) => t[idx % 3].push(item));
    return t;
  }, [topics]);

  const stopSpeechNow = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingId(null);
  }, []);

  const speakTurnsSequentially = useCallback(
    (turns: TvRoundtableTurn[]) => {
      if (!voiceCallOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const synth = window.speechSynthesis;
      const curLang = lang() === "zh" ? "zh-CN" : "en-US";

      let idx = 0;
      const next = () => {
        if (idx >= turns.length) {
          setSpeakingId(null);
          return;
        }
        const turn = turns[idx++];
        const u = new SpeechSynthesisUtterance(turn.text);
        u.lang = curLang;
        u.pitch = turn.voice_pitch || 1.0;
        u.rate = turn.voice_rate || 1.02;
        u.onstart = () => setSpeakingId(turn.speaker_id);
        u.onend = () => next();
        u.onerror = () => {
          setSpeakingId(null);
          next();
        };
        synth.speak(u);
      };
      next();
    },
    [voiceCallOn],
  );

  useEffect(() => {
    let alive = true;
    api
      .getTvChannel()
      .then((res) => {
        if (!alive) return;
        setChannel(res);
        setExperts(res.experts || []);
        setActiveIds(res.default_active_ids || (res.experts || []).slice(0, 3).map((e) => e.id));
        setTopics(res.topics || []);
        if (res.topics?.length) {
          const first = res.topics[0];
          setCurrentTopic(lang() === "zh" ? first.title_zh : first.title_en);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
      stopSpeechNow();
      abortRef.current?.abort();
      speechRecRef.current?.stop();
    };
  }, [api, stopSpeechNow]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript.length, busy]);

  const triggerRoundtable = useCallback(
    async (topicText: string, userMsg = "", resetTranscript = false) => {
      const cleanTopic = (topicText || currentTopic || tr("当前核心业务拆解", "Core strategy breakdown")).trim();
      // Instant Barge-in: cancel in-flight speech & request immediately
      stopSpeechNow();
      abortRef.current?.abort();
      const ctrl = new AbortController();
      abortRef.current = ctrl;

      setCurrentTopic(cleanTopic);
      setError("");
      setBusy(true);

      const baseList = resetTranscript ? [] : transcript;
      const nextList: TranscriptEntry[] = [...baseList];
      if (userMsg.trim()) {
        nextList.push({
          id: `u_${Date.now()}`,
          isUser: true,
          speaker_id: "owner",
          speaker_name: tr("我（插话）", "You (Live)"),
          speaker_role: tr("主持人", "Host"),
          initials: "ME",
          accent: "#18344c",
          text: userMsg.trim(),
        });
      }
      setTranscript(nextList);

      try {
        const res = await api.runTvRoundtable(
          {
            topic: cleanTopic,
            user_message: userMsg.trim(),
            active_agents: activeExperts,
            history: nextList.slice(-6).map((x) => ({ speaker: x.speaker_name, text: x.text })),
            lang: lang(),
          },
          ctrl.signal,
        );
        if (ctrl.signal.aborted) return;
        const added: TranscriptEntry[] = (res.turns || []).map((t, i) => ({
          id: `t_${Date.now()}_${i}`,
          speaker_id: t.speaker_id,
          speaker_name: t.speaker_name,
          speaker_role: t.speaker_role,
          initials: t.initials,
          accent: t.accent,
          text: t.text,
        }));
        setTranscript((prev) => [...prev, ...added]);
        if (res.find_people_query) setFindQuery(res.find_people_query);
        speakTurnsSequentially(res.turns || []);
      } catch (e) {
        if (!ctrl.signal.aborted) {
          setError(tr("频道请求失败，请重试。", "Roundtable request failed, please retry.") + ` (${String((e as Error)?.message || e)})`);
        }
      } finally {
        if (!ctrl.signal.aborted) setBusy(false);
      }
    },
    [activeExperts, api, currentTopic, speakTurnsSequentially, stopSpeechNow, transcript],
  );

  // Live Voice Call hands-free SpeechRecognition + instant Barge-in
  const toggleVoiceCall = () => {
    if (voiceCallOn) {
      setVoiceCallOn(false);
      setListening(false);
      stopSpeechNow();
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      return;
    }
    setVoiceCallOn(true);
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecLike;
      webkitSpeechRecognition?: new () => SpeechRecLike;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) return;
    try {
      const rec = new Rec();
      rec.lang = lang() === "zh" ? "zh-CN" : "en-US";
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = (ev) => {
        // Barge-in: the moment user starts speaking, stop current TTS immediately!
        stopSpeechNow();
        let finalTxt = "";
        for (let i = 0; i < ev.results.length; i++) {
          if (ev.results[i].isFinal) finalTxt += ev.results[i][0].transcript;
        }
        if (finalTxt.trim().length >= 2) {
          void triggerRoundtable(currentTopic, finalTxt.trim(), false);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
      speechRecRef.current = rec;
      setListening(true);
    } catch {
      setListening(false);
    }
  };

  const handleToggleExpert = (id: string) => {
    setActiveIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id].slice(-3); // Keep stage crisp (Twin + up to 3 experts)
    });
  };

  const handleSummon = async () => {
    const p = summonInput.trim();
    if (!p || summoning) return;
    setSummoning(true);
    try {
      const res = await api.summonTvExpert(p, channel?.domain || "web3_ai");
      setExperts((prev) => [res.expert, ...prev]);
      setActiveIds((prev) => [res.expert.id, ...prev.slice(0, 2)]);
      setSummonInput("");
      setDrawerOpen(false);
    } finally {
      setSummoning(false);
    }
  };

  const handleSend = () => {
    const txt = input.trim();
    if (!txt) return;
    setInput("");
    if (!transcript.length) {
      void triggerRoundtable(txt, txt, true);
    } else {
      void triggerRoundtable(currentTopic, txt, false);
    }
  };

  return (
    <div className="tv-stage-wrap">
      {/* ── Top 3-Track Calm Personalized Topic Stream ── */}
      <section className="tv-stream-bar">
        <div className="tv-stream-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="wb-dot" />
            <strong style={{ fontSize: 13.5 }}>
              {tr("常驻频道 · 为你定制", "Living Channel · Tailored to your 15D Sea")}
            </strong>
            {channel && (
              <span className="wb-agent-tag">
                {tr(channel.domain_label_zh, channel.domain_label_en)} · {channel.memory_count} {tr("条记忆", "memories")}
              </span>
            )}
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className="wb-btn-sm" onClick={() => setDanmakuPaused((p) => !p)}>
              {danmakuPaused ? tr("▶ 恢复滚动", "▶ Resume") : tr("⏸ 暂停话题流", "⏸ Pause")}
            </button>
            <button type="button" className="wb-btn-sm is-primary" onClick={() => setDrawerOpen((v) => !v)}>
              + {tr("切换 / 召唤专家", "Experts & Summon")} ({activeExperts.length})
            </button>
          </div>
        </div>

        <div className={`tv-danmaku-tracks ${danmakuPaused ? "is-paused" : ""}`}>
          {tracks.map((row, rIdx) => (
            <div key={rIdx} className={`tv-track tv-track-${rIdx}`}>
              <div className="tv-track-inner">
                {[...row, ...row].map((tp, tIdx) => {
                  const label = tr(tp.title_zh, tp.title_en);
                  return (
                    <button
                      key={`${tp.id}_${tIdx}`}
                      type="button"
                      className="tv-topic-chip"
                      onClick={() => void triggerRoundtable(label, "", true)}
                    >
                      <span className="tv-topic-tag">{tp.tag}</span>
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── Dynamic Expert Roster & Custom Summon Drawer ── */}
      {drawerOpen && (
        <section className="tv-drawer-card">
          <div className="wb-card-head" style={{ marginBottom: 10 }}>
            <span className="wb-card-title">
              👥 {tr("根据你 15D 识海匹配的专属智囊团（最多同时上台 3 位 + 你的分身）", "Domain Experts matched to your 15D Memory (up to 3 on stage + your Twin)")}
            </span>
            <button type="button" className="wb-btn-sm" onClick={() => setDrawerOpen(false)}>
              {tr("收起", "Done")}
            </button>
          </div>

          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <input
              className="wb-input"
              value={summonInput}
              onChange={(e) => setSummonInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleSummon()}
              placeholder={tr("动态召唤任意新专家，例如：美国 SEC 合规律师 / DePIN 矿池运营官…", "Summon any specialist on the fly, e.g. US SEC Crypto Counsel / GPU Cluster Lead…")}
            />
            <button type="button" className="wb-send-btn" disabled={summoning || !summonInput.trim()} onClick={() => void handleSummon()}>
              {summoning ? tr("生成中…", "Summoning…") : tr("+ 召唤入场", "+ Summon")}
            </button>
          </div>

          <div className="tv-expert-grid">
            {experts.map((ex) => {
              const onStage = activeIds.includes(ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  className={`tv-expert-pick ${onStage ? "is-on" : ""}`}
                  onClick={() => handleToggleExpert(ex.id)}
                >
                  <span className="tv-seat-avatar" style={{ background: ex.accent }}>{ex.initials}</span>
                  <div style={{ textAlign: "left", minWidth: 0 }}>
                    <strong style={{ fontSize: 13, display: "block" }}>{tr(ex.name_zh, ex.name_en)}</strong>
                    <small style={{ fontSize: 11.5, color: "#5c7084", display: "block" }}>{ex.domain}</small>
                    <small style={{ fontSize: 11, color: "#74879a", display: "block", marginTop: 2 }}>
                      {tr(ex.lens_zh, ex.lens_en)}
                    </small>
                  </div>
                  <span className="wb-sim-chip" style={onStage ? undefined : { background: "#eef3f8", color: "#5c7084" }}>
                    {onStage ? tr("在台 ✓", "On stage") : tr("上台", "Invite")}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Main Stage: On-Stage Seats (Your 1:1 Twin + 3 Tailored Experts) ── */}
      <section className="tv-seats-row">
        <button
          type="button"
          className={`tv-seat-card is-twin ${speakingId === "twin" ? "is-speaking" : ""}`}
          onClick={onOpenTwinModal}
          title={tr("点击查看 1:1 分身成长与 15D 识海", "Open 1:1 Twin Growth & 15D Memory Sea")}
        >
          <img src="/twin-mascot.webp" alt={twinName} className="tv-seat-img" />
          <div style={{ textAlign: "left" }}>
            <strong style={{ fontSize: 13.5, display: "block" }}>{twinName}</strong>
            <small style={{ fontSize: 11.5, color: "#166a47", fontWeight: 600 }}>
              {tr("你的 1:1 分身", "Your 1:1 Twin")} · {similarityPct}%
            </small>
          </div>
        </button>

        {activeExperts.map((ex) => (
          <div
            key={ex.id}
            className={`tv-seat-card ${speakingId === ex.id ? "is-speaking" : ""}`}
          >
            <span className="tv-seat-avatar" style={{ background: ex.accent }}>{ex.initials}</span>
            <div style={{ textAlign: "left", minWidth: 0 }}>
              <strong style={{ fontSize: 13, display: "block", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {tr(ex.name_zh, ex.name_en)}
              </strong>
              <small style={{ fontSize: 11.5, color: "#5c7084", display: "block" }}>{ex.domain}</small>
            </div>
          </div>
        ))}
      </section>

      {/* ── Live Roundtable Feed ── */}
      <section className="tv-feed-card">
        <div className="wb-card-head" style={{ marginBottom: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="wb-agent-tag">{tr("当前议题", "On Air")}</span>
            <strong style={{ fontSize: 14.5 }}>{currentTopic || tr("点上方任意话题，或在下方直接开口提问", "Pick any topic above or speak below")}</strong>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            {!transcript.length && currentTopic && (
              <button type="button" className="wb-btn-sm is-primary" disabled={busy} onClick={() => void triggerRoundtable(currentTopic, "", true)}>
                ▶ {tr("开始本场圆桌", "Start Roundtable")}
              </button>
            )}
            {findQuery && (
              <button type="button" className="wb-btn-sm is-green" onClick={() => onFindPeople(findQuery)}>
                🔍 {tr("去 Find People 找这类真人 →", "Find Real Humans →")}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div style={{ padding: "8px 12px", borderRadius: 10, background: "#fff5f5", color: "#9b2c2c", fontSize: 12.5, marginBottom: 10 }}>
            {error}
          </div>
        )}

        <div className="tv-transcript-list">
          {transcript.length === 0 && !busy ? (
            <div style={{ padding: "28px 12px", textAlign: "center", color: "#60758a", fontSize: 13.5 }}>
              {tr(
                "点击顶部任意议题，或在下方直接输入/语音插话——你的 1:1 分身会结合 15D 识海先表态，随后在场专家给出真实交锋与反驳。",
                "Click any topic above or type/speak below — your 1:1 Twin speaks first from your 15D Memory Sea, followed by real specialist pushback.",
              )}
            </div>
          ) : (
            transcript.map((item) => (
              <div key={item.id} className={`tv-turn-row ${item.isUser ? "is-user" : ""}`}>
                <span className="tv-seat-avatar" style={{ background: item.accent, width: 32, height: 32, fontSize: 11.5 }}>
                  {item.initials}
                </span>
                <div className="tv-turn-body">
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                    <strong style={{ fontSize: 13 }}>{item.speaker_name}</strong>
                    <span style={{ fontSize: 11.5, color: "#687d92" }}>{item.speaker_role}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.55, color: "#1c2d3e" }}>{item.text}</p>
                </div>
              </div>
            ))
          )}
          {busy && (
            <div style={{ padding: "8px 12px", fontSize: 12.5, color: "#5c7084" }}>
              {tr("分身与在场专家正在结合你的 15D 识海实时讨论…", "Your Twin & specialists are deliberating with your 15D Memory Sea…")}
            </div>
          )}
          <div ref={transcriptEndRef} />
        </div>

        {/* ── Live Interruption & Voice Call Bar ── */}
        <div className="tv-call-bar">
          <button
            type="button"
            className={`wb-btn-sm ${voiceCallOn ? "is-green" : ""}`}
            onClick={toggleVoiceCall}
            title={tr("开启后自动语音播报，你一开口立刻打断", "Enable live voice mode with instant barge-in interrupt")}
          >
            {voiceCallOn
              ? listening
                ? tr("🎙 通话中（开口即打断）", "🎙 Live Call (Speak to interrupt)")
                : tr("🔊 语音播报已开", "🔊 Voice On")
              : tr("📞 开启语音频道", "📞 Voice Call")}
          </button>

          {speakingId && (
            <button type="button" className="wb-btn-sm" onClick={stopSpeechNow}>
              ✋ {tr("立刻打断", "Interrupt")}
            </button>
          )}

          <input
            className="wb-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={tr("随时插话改变讨论方向（按回车立即打断并切入）…", "Interrupt live at any time to steer the roundtable…")}
          />

          <button type="button" className="wb-send-btn" disabled={busy || !input.trim()} onClick={handleSend}>
            {tr("插话 →", "Speak →")}
          </button>
        </div>
      </section>
    </div>
  );
}
