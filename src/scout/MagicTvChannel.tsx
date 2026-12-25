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

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [summonInput, setSummonInput] = useState("");
  const [summoning, setSummoning] = useState(false);

  const [voiceCallOn, setVoiceCallOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const speechRecRef = useRef<SpeechRecLike | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const activeExperts = useMemo(() => {
    const picked = experts.filter((e) => activeIds.includes(e.id));
    return picked.length > 0 ? picked : experts.slice(0, 3);
  }, [experts, activeIds]);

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
        const list = res.experts || [];
        setExperts(list);
        const defIds =
          res.default_active_ids?.length
            ? res.default_active_ids
            : list.slice(0, 3).map((e) => e.id);
        setActiveIds(defIds);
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
          speaker_name: tr("我", "You"),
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
      return [...prev, id].slice(-3);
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
    <div className="tv-studio-page">
      {/* ── Calm Ambient Topic Stream (Soft-edge marquee, no boxy clutter) ── */}
      <section className="tv-stream-band">
        <div className="tv-band-head">
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span className="wb-dot" />
            <span style={{ fontSize: 13, fontWeight: 600, color: "#1d3145" }}>
              {channel
                ? `${tr(channel.domain_label_zh, channel.domain_label_en)} · ${tr("为你生成的频道议题", "Tailored Topics")}`
                : tr("常驻频道", "Living Channel")}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6 }}>
            <button type="button" className="tv-ghost-btn" onClick={() => setDanmakuPaused((p) => !p)}>
              {danmakuPaused ? tr("▶ 恢复滚动", "▶ Resume") : tr("⏸ 暂停", "⏸ Pause")}
            </button>
            <button type="button" className="tv-ghost-btn is-solid" onClick={() => setDrawerOpen((v) => !v)}>
              + {tr("切换 / 召唤专家", "Experts")} ({activeExperts.length})
            </button>
          </div>
        </div>

        <div className={`tv-danmaku-tracks tv-fade-edges ${danmakuPaused ? "is-paused" : ""}`}>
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

      {/* ── Expert Roster & Dynamic Summon Drawer ── */}
      {drawerOpen && (
        <section className="tv-drawer-card">
          <div className="wb-card-head" style={{ marginBottom: 10 }}>
            <span className="wb-card-title">
              {tr("为你匹配的专属智囊团（最多选 3 位与你的分身同台）", "Matched Specialists (pick up to 3 alongside your Twin)")}
            </span>
            <button type="button" className="tv-ghost-btn" onClick={() => setDrawerOpen(false)}>
              {tr("完成", "Done")}
            </button>
          </div>

          <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
            <input
              className="wb-input"
              value={summonInput}
              onChange={(e) => setSummonInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void handleSummon()}
              placeholder={tr("输入任意想召唤的新专家，例如：美国 SEC 合规律师 / DePIN 矿池运营官…", "Summon any specialist, e.g. US SEC Counsel / GPU Cluster Lead…")}
            />
            <button type="button" className="wb-send-btn" disabled={summoning || !summonInput.trim()} onClick={() => void handleSummon()}>
              {summoning ? tr("生成中…", "Summoning…") : tr("+ 召唤", "+ Summon")}
            </button>
          </div>

          <div className="tv-expert-grid">
            {experts.map((ex) => {
              const onStage = activeExperts.some((a) => a.id === ex.id);
              return (
                <button
                  key={ex.id}
                  type="button"
                  className={`tv-expert-pick ${onStage ? "is-on" : ""}`}
                  onClick={() => handleToggleExpert(ex.id)}
                >
                  <span className="tv-seat-avatar" translate="no" style={{ background: ex.accent }}>
                    {ex.initials}
                  </span>
                  <div style={{ textAlign: "left", minWidth: 0, flex: 1 }}>
                    <strong style={{ fontSize: 13, color: "#142230", display: "block" }}>{tr(ex.name_zh, ex.name_en)}</strong>
                    <small style={{ fontSize: 11.5, color: "#5c7084", display: "block" }}>{ex.domain}</small>
                  </div>
                  <span className="wb-sim-chip" style={onStage ? undefined : { background: "#eef3f8", color: "#5c7084" }}>
                    {onStage ? tr("在台 ✓", "Active") : tr("上台", "Add")}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Unified Main Stage Card: On-Stage Seats + Live Roundtable + Voice Call Bar ── */}
      <section className="tv-main-stage">
        <div className="tv-stage-seats">
          <button
            type="button"
            className={`tv-seat-card is-twin ${speakingId === "twin" ? "is-speaking" : ""}`}
            onClick={onOpenTwinModal}
            title={tr("点击查看 1:1 分身成长与 15D 识海", "Open 1:1 Twin Growth & 15D Memory Sea")}
          >
            <img src="/twin-mascot.webp" alt={twinName} className="tv-seat-img" />
            <div className="tv-seat-text">
              <strong>{twinName}</strong>
              <small className="is-green">
                {tr("我的 1:1 分身", "My 1:1 Twin")} · {similarityPct}%
              </small>
            </div>
          </button>

          {activeExperts.map((ex) => (
            <div key={ex.id} className={`tv-seat-card ${speakingId === ex.id ? "is-speaking" : ""}`}>
              <span className="tv-seat-avatar" translate="no" style={{ background: ex.accent }}>
                {ex.initials}
              </span>
              <div className="tv-seat-text">
                <strong>{tr(ex.name_zh, ex.name_en)}</strong>
                <small>{ex.domain}</small>
              </div>
            </div>
          ))}
        </div>

        <div className="tv-topic-banner">
          <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, flex: 1 }}>
            <span className="tv-live-pill">{tr("当前议题", "Topic")}</span>
            <strong className="tv-topic-title">
              {currentTopic || tr("选择上方任意话题，或在下方直接开口讨论", "Pick a topic above or start speaking below")}
            </strong>
          </div>
          <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
            {!transcript.length && currentTopic && (
              <button type="button" className="wb-send-btn" disabled={busy} onClick={() => void triggerRoundtable(currentTopic, "", true)}>
                ▶ {tr("开始讨论", "Start")}
              </button>
            )}
            {findQuery && (
              <button type="button" className="wb-btn-sm is-green" onClick={() => onFindPeople(findQuery)}>
                🔍 {tr("去找这类真人 →", "Find Humans →")}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div style={{ padding: "8px 12px", borderRadius: 10, background: "#fff5f5", color: "#9b2c2c", fontSize: 12.5 }}>
            {error}
          </div>
        )}

        <div className="tv-transcript-list">
          {transcript.length === 0 && !busy ? (
            <div className="tv-empty-hint">
              {tr(
                "点击「开始讨论」或在下方输入/开启语音——你的 1:1 分身会先基于你的 15D 识海表态，随后在场专家给出直接交锋与建议。",
                "Click Start or speak below — your 1:1 Twin leads from your 15D Memory Sea, followed by concrete pushback from the active specialists.",
              )}
            </div>
          ) : (
            transcript.map((item) => (
              <div key={item.id} className={`tv-turn-row ${item.isUser ? "is-user" : ""}`}>
                <span className="tv-seat-avatar" translate="no" style={{ background: item.accent, width: 32, height: 32, fontSize: 11.5 }}>
                  {item.initials}
                </span>
                <div className="tv-turn-body">
                  <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                    <strong style={{ fontSize: 13, color: "#142230" }}>{item.speaker_name}</strong>
                    <span style={{ fontSize: 11.5, color: "#687d92" }}>{item.speaker_role}</span>
                  </div>
                  <p style={{ margin: 0, fontSize: 13.8, lineHeight: 1.6, color: "#1c2d3e" }}>{item.text}</p>
                </div>
              </div>
            ))
          )}
          {busy && (
            <div style={{ padding: "8px 12px", fontSize: 12.5, color: "#5c7084" }}>
              {tr("分身与在场专家正在结合你的 15D 识海实时讨论…", "Your Twin & specialists are deliberating…")}
            </div>
          )}
          <div ref={transcriptEndRef} />
        </div>

        <div className="tv-call-bar">
          <button
            type="button"
            className={`wb-btn-sm ${voiceCallOn ? "is-green" : ""}`}
            onClick={toggleVoiceCall}
          >
            {voiceCallOn
              ? listening
                ? tr("🎙 通话中（开口即打断）", "🎙 Live Call")
                : tr("🔊 语音已开", "🔊 Voice On")
              : tr("📞 语音频道", "📞 Voice")}
          </button>

          {speakingId && (
            <button type="button" className="wb-btn-sm" onClick={stopSpeechNow}>
              ✋ {tr("打断", "Interrupt")}
            </button>
          )}

          <input
            className="wb-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSend()}
            placeholder={tr("随时插话改变讨论方向（按回车立即切入）…", "Interrupt live to steer the discussion…")}
          />

          <button type="button" className="wb-send-btn" disabled={busy || !input.trim()} onClick={handleSend}>
            {tr("发送 →", "Send →")}
          </button>
        </div>
      </section>
    </div>
  );
}
