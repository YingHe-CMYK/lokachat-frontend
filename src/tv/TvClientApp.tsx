import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  acceptCall,
  checkHealth,
  confirmInviteJoin,
  declineCall,
  endCall,
  fetchPendingCalls,
  fetchTwinTraining,
  inviteCall,
  saveTwinTraining,
  searchPeople,
  sendEmailInvites,
  subscribeIncomingCalls,
  updateAuthTwin,
  type EmailInviteRecord,
  type IncomingCallPayload,
  type InviteChannelKey,
  type PlatformPerson,
  type TwinTrainingEntry,
} from '../api/platform';
import { nostrClient } from '../nostr/nostrClient';
import {
  ALL_LOCAL_FOUNDERS,
  FEATURED_FOUNDERS,
  FOUNDER_BY_KEY,
  INITIAL_IDEAS,
  fallbackMatchForIdea,
  founderToPlatformPerson,
  type IdeaItem,
} from './ideasData';
import {
  LEGEND_BY_KEY,
  RAIL_LEGENDS,
  RAIL_TITANS,
  isLegendKey,
  legendToPlatformPerson,
  pickLegendsForIdea,
} from './legendsData';
import {
  OnboardingGate,
  clearJourneyProfile,
  readJourneyProfile,
  writeJourneyProfile,
  type LokaJourneyProfile,
} from './OnboardingGate';
import { IncomingCallModal } from './IncomingCallModal';
import { StudioModals, type ActiveModalType, type SourcesTab } from './Modals';
import { ParticleOrb } from './ParticleOrb';
import { resolveVoiceProfile, voiceEngine } from './voiceEngine';
import {
  IconArrowLeft,
  IconArrowRight,
  IconBell,
  IconBook,
  IconCheck,
  IconCopy,
  IconDice,
  IconLock,
  IconMail,
  IconMic,
  IconMicOff,
  IconPause,
  IconPhone,
  IconPhoneOff,
  IconPlay,
  IconRefresh,
  IconSearch,
  IconSend,
  IconSettings,
  IconShuffle,
  IconSpark,
  IconTranscript,
  IconUsers,
  IconVolume,
  IconVolumeMute,
  IconX,
  IconZap,
  LokaBrandMark,
} from './Icons';
import './tv.css';

type ScreenState = 'broadcast' | 'focus' | 'call';

interface RailPersonItem {
  key: string;
  name: string;
  short: string;
  org: string;
  subtitle: string;
  initials: string;
  avatarUrl: string;
  isLegend: boolean;
  person: PlatformPerson;
}

interface CallMessage {
  id: string;
  senderName: string;
  senderRole: string;
  senderKey?: string;
  isUser: boolean;
  text: string;
  timestamp: string;
  eventId?: string;
  backendVerified?: boolean;
}

interface DispatchInviteState {
  status: 'idle' | 'sending' | 'sent';
  names: string[];
  subject: string;
  inviteUrl: string;
  dispatched: EmailInviteRecord[];
  fromBackend: boolean;
}

interface HangupSummary {
  topic: string;
  twinName: string;
  totalAdded: number;
  userCount: number;
  twinCount: number;
  turnsCount: number;
  highlights: string[];
}

const LOCAL_USER_ID = 'me';
const TRAINING_STORAGE_KEY = 'loka.twin.training.v1';

function readLocalTraining(): TwinTrainingEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(TRAINING_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as TwinTrainingEntry[]) : [];
  } catch {
    return [];
  }
}

function writeLocalTraining(entries: TwinTrainingEntry[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TRAINING_STORAGE_KEY, JSON.stringify(entries.slice(0, 120)));
  } catch {
    // ignore storage quota
  }
}

function formatClock(): string {
  return new Date().toLocaleTimeString('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'LC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function firstNameOf(name: string): string {
  const trimmed = name.trim();
  if (trimmed === 'Leonardo da Vinci') return 'da Vinci';
  if (trimmed === 'Albert Einstein') return 'Einstein';
  if (trimmed === 'Alan Turing') return 'Turing';
  if (trimmed === 'Marie Curie') return 'Curie';
  if (trimmed === 'Richard Feynman') return 'Feynman';
  if (trimmed === 'Ada Lovelace') return 'Lovelace';
  return trimmed.split(/\s+/)[0] || trimmed;
}

function formatNameList(names: string[]): string {
  if (names.length === 0) return '';
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} & ${names[1]}`;
  return `${names[0]}, ${names[1]} +${names.length - 2}`;
}

function formatOutreachCapsuleText(state: DispatchInviteState): string {
  const names = formatNameList(state.names);
  const first = state.dispatched[0];
  if (!first || first.channels.length === 0) {
    return `Outreach active · ${names} (Email sent · Next sync in 4h)`;
  }
  const best = first.channels.find((c) => c.channel === first.best_channel) || first.channels[0];
  const channelPart =
    best.channel === 'email'
      ? `${best.label} ${best.reach_rate_pct}% sent`
      : `${best.label} ${best.reach_rate_pct}% + Email sent`;
  return `Outreach active · ${names} (${channelPart} · Next sync in 4h)`;
}

function buildGuestOpening(guest: PlatformPerson, idea: IdeaItem, index: number): string {
  const legend = LEGEND_BY_KEY[guest.key];
  if (legend) {
    return legend.openingInsight(idea);
  }
  if (index === 0) {
    const leverage = guest.reasons[0] ? `My angle from ${guest.org} is ${guest.reasons[0].toLowerCase()}.` : '';
    return `Glad to be in the room on "${idea.title}". ${leverage} ${idea.firstStep}`;
  }
  const secondReason = guest.reasons[0] ? guest.reasons[0].toLowerCase() : 'rapid empirical validation';
  return `Building on that from ${guest.org} — if we pair ${secondReason} with a tight 48-hour benchmark, we can verify the core assumption before committing heavy resources.`;
}

function buildPeerReply(
  speaker: PlatformPerson | null,
  twinName: string,
  idea: IdeaItem,
  userPrompt: string,
  trainedSnippet?: string,
): { key: string; name: string; role: string; text: string } {
  if (speaker && LEGEND_BY_KEY[speaker.key]) {
    const legend = LEGEND_BY_KEY[speaker.key];
    return {
      key: legend.key,
      name: legend.name,
      role: legend.org,
      text: legend.respondToUser(idea, userPrompt, twinName, trainedSnippet),
    };
  }
  const lower = userPrompt.toLowerCase();
  if (
    speaker &&
    (lower.includes('step') ||
      lower.includes('first') ||
      lower.includes('build') ||
      lower.includes('plan') ||
      lower.includes('milestone'))
  ) {
    return {
      key: speaker.key,
      name: speaker.name,
      role: speaker.org,
      text: `Let’s lock the 48-hour slice for "${idea.title}": isolate a reproducible benchmark today, run a focused baseline tonight, and seal the verified artifact in this encrypted room.`,
    };
  }
  if (speaker) {
    return {
      key: speaker.key,
      name: speaker.name,
      role: speaker.org,
      text: `Sharp call on "${idea.title}". From our work at ${speaker.org}, the fastest leverage is ${speaker.reasons[0]?.toLowerCase() || 'narrowing the first empirical proof'}. If ${twinName} pins that constraint, I can jump into the prototype loop right away.`,
    };
  }
  const memRef = trainedSnippet
    ? ` Connecting this with what you trained me earlier ("${trainedSnippet.slice(0, 84)}"),`
    : '';
  return {
    key: 'twin',
    name: twinName,
    role: '1:1 AI Twin',
    text: `Captured and trained into my memory.${memRef} For "${idea.title}", the fastest unlock is: ${idea.firstStep}`,
  };
}

function buildFallbackMatches(idea: IdeaItem, offset: number): PlatformPerson[] {
  const basePair = fallbackMatchForIdea(idea, offset);
  const usedKeys = new Set(basePair.map((p) => p.key));
  const extraPool = FEATURED_FOUNDERS.filter((f) => !usedKeys.has(f.key));
  const third =
    extraPool.length > 0 ? founderToPlatformPerson(extraPool[offset % extraPool.length]) : null;
  return third ? [...basePair, third] : basePair;
}

function getVoiceProfileForSpeaker(senderKey: string | undefined, senderName: string) {
  if (senderKey && LEGEND_BY_KEY[senderKey]) {
    return LEGEND_BY_KEY[senderKey].voiceConfig;
  }
  if (senderKey && FOUNDER_BY_KEY[senderKey]) {
    const f = FOUNDER_BY_KEY[senderKey];
    if (f.voicePitch || f.voiceRate) {
      return resolveVoiceProfile(senderKey, senderName, {
        pitch: f.voicePitch ?? 1.0,
        rate: f.voiceRate ?? 1.02,
        voiceHint: /(gauri|sherry)/i.test(f.name) ? 'female' : 'male',
      });
    }
  }
  return resolveVoiceProfile(senderKey || 'peer', senderName);
}

export const TvClientApp: React.FC = () => {
  // ---------------- 2-Step Journey Onboarding Gate ----------------
  const [journeyProfile, setJourneyProfile] = useState<LokaJourneyProfile | null>(() =>
    readJourneyProfile(),
  );

  // ---------------- Global Studio State ----------------
  const [twinName, setTwinName] = useState<string>(() => {
    const prof = readJourneyProfile();
    if (prof?.name) return prof.name;
    try {
      return window.localStorage.getItem('lokachat_twin_name') || 'Nora';
    } catch {
      return 'Nora';
    }
  });
  const [screenState, setScreenState] = useState<ScreenState>('broadcast');
  const [ideas, setIdeas] = useState<IdeaItem[]>(INITIAL_IDEAS);
  const [paused, setPaused] = useState(false);
  const [soundOn, setSoundOn] = useState(false);
  const [airingIdx, setAiringIdx] = useState(0);
  const [selectedIdeaId, setSelectedIdeaId] = useState<string>(INITIAL_IDEAS[0].id);
  const [highlightedIdeaId, setHighlightedIdeaId] = useState<string | null>(null);
  const [hoveredTrack, setHoveredTrack] = useState<number | null>(null);

  // Drag-to-Drop targeting (both stage drag and right-rail avatar drag onto danmaku!)
  const [dragState, setDragState] = useState<{
    active: boolean;
    x: number;
    y: number;
    targetIdeaId: string | null;
    draggedPerson: RailPersonItem | null;
  }>({ active: false, x: 0, y: 0, targetIdeaId: null, draggedPerson: null });
  const dragOriginRef = useRef<{ x: number; y: number; person: RailPersonItem | null } | null>(null);
  const suppressAvatarClickRef = useRef(false);

  // Backend telemetry & SSE state
  const [apiConnected, setApiConnected] = useState(false);
  const [sseConnected, setSseConnected] = useState(false);
  const [corpusCount, setCorpusCount] = useState(2181);
  const [sealedCount, setSealedCount] = useState(() => nostrClient.getStats().totalEvents);

  // Context scopes (5 Read-Only Behavioral Traces persisted locally)
  const [scopes, setScopes] = useState<Set<string>>(() => {
    const defaults = ['docs', 'calendar', 'chats', 'email', 'contacts'];
    try {
      const raw = window.localStorage.getItem('lokachat_scopes_v1');
      if (raw) {
        const arr = JSON.parse(raw);
        if (Array.isArray(arr)) {
          return new Set(arr.map((s) => (s === 'public' ? 'chats' : String(s))));
        }
      }
    } catch {
      // ignore
    }
    return new Set(defaults);
  });

  // Twin Training conclusions (synced with backend + localStorage)
  const [trainingEntries, setTrainingEntries] = useState<TwinTrainingEntry[]>(() => readLocalTraining());
  const savedCallMessageIdsRef = useRef<Set<string>>(new Set());
  const [hangupSummary, setHangupSummary] = useState<HangupSummary | null>(null);

  // Integrated Focus + Matched Builders state
  const [matchOffset, setMatchOffset] = useState(0);
  const [matchedBuilders, setMatchedBuilders] = useState<PlatformPerson[]>([]);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchFromBackend, setMatchFromBackend] = useState(false);

  // Call Room (Gravity Soundstage + Live Voice + Auto Email Dispatch + Toggleable Transcript)
  const [activeCallId, setActiveCallId] = useState<string | null>(null);
  const [activeRoomId, setActiveRoomId] = useState<string>('room:studio-main');
  const [callParticipants, setCallParticipants] = useState<PlatformPerson[]>([]);
  const [callMessages, setCallMessages] = useState<CallMessage[]>([]);
  const [callInput, setCallInput] = useState('');
  const [speakingSpeaker, setSpeakingSpeaker] = useState<string | null>(null);
  const [voiceLive, setVoiceLive] = useState<boolean>(true);
  const [micListening, setMicListening] = useState(false);
  const [callElapsedSec, setCallElapsedSec] = useState(0);
  const [transcriptOpen, setTranscriptOpen] = useState(false);
  const [dispatchState, setDispatchState] = useState<DispatchInviteState>({
    status: 'idle',
    names: [],
    subject: '',
    inviteUrl: '',
    dispatched: [],
    fromBackend: false,
  });
  const [dispatchPopoverOpen, setDispatchPopoverOpen] = useState(false);
  const [dispatchCopyTabByIdx, setDispatchCopyTabByIdx] = useState<Record<number, InviteChannelKey>>({});
  const [confirmingInviteId, setConfirmingInviteId] = useState<string | null>(null);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const callSessionEpochRef = useRef(0);

  // Incoming Call Modal (SSE + Simulate Call with callId deduplication)
  const [incomingCall, setIncomingCall] = useState<IncomingCallPayload | null>(null);
  const seenIncomingIdsRef = useRef<Set<string>>(new Set());
  const simIdxRef = useRef(0);

  // Modals & Toast
  const [activeModal, setActiveModal] = useState<ActiveModalType>(null);
  const [sourcesModalTab, setSourcesModalTab] = useState<SourcesTab>('profile');
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const openTwinCenter = useCallback((tab: SourcesTab = 'profile') => {
    setSourcesModalTab(tab);
    setActiveModal('sources');
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3400);
  }, []);

  const presentIncomingCall = useCallback((call: IncomingCallPayload, fromFallback = false) => {
    if (fromFallback && seenIncomingIdsRef.current.has(call.callId)) {
      return;
    }
    seenIncomingIdsRef.current.add(call.callId);
    setIncomingCall((curr) => (curr && curr.callId === call.callId ? curr : call));
  }, []);

  // Isolate porcelain body canvas & scrollbar
  useEffect(() => {
    document.body.dataset.tvMode = '1';
    return () => {
      delete document.body.dataset.tvMode;
    };
  }, []);

  // Subscribe to Live Voice Engine state
  useEffect(() => {
    return voiceEngine.subscribe((snap) => {
      setVoiceLive(snap.enabled);
      setSpeakingSpeaker(snap.currentSpeaker);
    });
  }, []);

  // Stop voice engine cleanly when leaving call view or unmounting
  useEffect(() => {
    if (screenState !== 'call') {
      voiceEngine.stopRoomSession();
    }
  }, [screenState]);

  useEffect(() => {
    return () => {
      voiceEngine.stopRoomSession();
    };
  }, []);

  // Subscribe to Nostr vault stats
  useEffect(() => {
    void nostrClient.ensureReady();
    const updateCount = () => setSealedCount(nostrClient.getStats().totalEvents);
    updateCount();
    return nostrClient.subscribe(updateCount);
  }, []);

  // Hydrate Twin Training entries from backend and merge with local cache
  useEffect(() => {
    if (!journeyProfile) return;
    let alive = true;
    void fetchTwinTraining(twinName, journeyProfile.accountId).then((res) => {
      if (!alive || !res.ok || res.entries.length === 0) return;
      setTrainingEntries((prev) => {
        const seen = new Set(prev.map((e) => `${e.source}:${e.conclusion.trim().toLowerCase()}`));
        const merged = [...prev];
        for (const item of res.entries) {
          const sig = `${item.source}:${item.conclusion.trim().toLowerCase()}`;
          if (!seen.has(sig)) {
            seen.add(sig);
            merged.push(item);
          }
        }
        merged.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        writeLocalTraining(merged);
        return merged;
      });
    });
    return () => {
      alive = false;
    };
  }, [journeyProfile, twinName]);

  // Poll loka-platform /health
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const h = await checkHealth();
      if (!alive) return;
      setApiConnected(h.ok);
      if (h.peopleCount && h.peopleCount > 0) {
        setCorpusCount(h.peopleCount);
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 12000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  // Subscribe to real SSE incoming calls + check pending calls on boot
  useEffect(() => {
    if (!journeyProfile) return;
    let alive = true;
    void fetchPendingCalls(LOCAL_USER_ID).then((res) => {
      if (!alive) return;
      if (res.ok && res.calls.length > 0) {
        presentIncomingCall(res.calls[0], true);
      }
    });

    const unsub = subscribeIncomingCalls(LOCAL_USER_ID, {
      onConnectionChange: (connected) => {
        if (alive) setSseConnected(connected);
      },
      onIncoming: (call) => {
        if (!alive) return;
        presentIncomingCall(call, false);
      },
      onCancelled: (call) => {
        if (!alive) return;
        setIncomingCall((curr) => (curr && curr.callId === call.callId ? null : curr));
        showToast('Incoming call cancelled');
      },
      onDeclined: (call) => {
        if (!alive) return;
        setIncomingCall((curr) => (curr && curr.callId === call.callId ? null : curr));
      },
    });

    return () => {
      alive = false;
      unsub();
    };
  }, [journeyProfile, presentIncomingCall, showToast]);

  // All breakthroughs flow continuously without bottom channel clutter
  const visibleIdeas = ideas;

  const airingIdea = visibleIdeas[airingIdx % Math.max(1, visibleIdeas.length)] || ideas[0];

  const selectedIdea = useMemo(
    () => ideas.find((it) => it.id === selectedIdeaId) || airingIdea || ideas[0],
    [ideas, selectedIdeaId, airingIdea],
  );

  // Ordered Right Avatar Rail: Top Legends first (Einstein, Turing, Curie, Feynman, da Vinci), then Top Contemporary Titans (Elon Musk, Donald Trump, Jensen Huang)
  const railRoster = useMemo<RailPersonItem[]>(() => {
    const legends: RailPersonItem[] = RAIL_LEGENDS.map((l) => ({
      key: l.key,
      name: l.name,
      short: l.short,
      org: l.org,
      subtitle: l.domain,
      initials: l.initials,
      avatarUrl: l.avatarUrl,
      isLegend: true,
      person: legendToPlatformPerson(l),
    }));
    const titans: RailPersonItem[] = RAIL_TITANS.map((t) => ({
      key: t.key,
      name: t.name,
      short: t.short,
      org: t.org,
      subtitle: t.org,
      initials: t.initials,
      avatarUrl: t.avatarUrl,
      isLegend: false,
      person: legendToPlatformPerson(t),
    }));
    return [...legends, ...titans];
  }, []);

  // Unified AI-Curated Roundtable: 1 domain-matched Legend + 2 empirically matched Real Builders
  const primaryLegendForIdea = useMemo(
    () => legendToPlatformPerson(pickLegendsForIdea(selectedIdea)[0]),
    [selectedIdea],
  );

  const curatedRoundtable = useMemo<PlatformPerson[]>(() => {
    const realTwo =
      matchedBuilders.length > 0
        ? matchedBuilders.slice(0, 2)
        : buildFallbackMatches(selectedIdea, 0).slice(0, 2);
    return [primaryLegendForIdea, ...realTwo];
  }, [matchedBuilders, primaryLegendForIdea, selectedIdea]);

  // Distribute all 15 breakthroughs across 8 high-density staggered danmaku tracks
  const tracks = useMemo(() => {
    const TRACK_COUNT = 8;
    const total = visibleIdeas.length;
    if (total === 0) return Array.from({ length: TRACK_COUNT }, () => [] as IdeaItem[]);
    const buckets: IdeaItem[][] = [];
    for (let t = 0; t < TRACK_COUNT; t++) {
      const lane: IdeaItem[] = [];
      const start = (t * 2) % total;
      const stride = t % 2 === 0 ? 3 : 4;
      const seen = new Set<string>();
      for (let k = 0; k < 5; k++) {
        const idea = visibleIdeas[(start + k * stride) % total];
        if (idea && !seen.has(idea.id)) {
          seen.add(idea.id);
          lane.push(idea);
        }
      }
      buckets.push(lane);
    }
    return buckets;
  }, [visibleIdeas]);

  // Auto-advance On Air broadcast headline
  useEffect(() => {
    if (!journeyProfile || screenState !== 'broadcast' || paused || dragState.active) return;
    const timer = window.setInterval(() => {
      setAiringIdx((prev) => (prev + 1) % Math.max(1, visibleIdeas.length));
    }, 6400);
    return () => window.clearInterval(timer);
  }, [journeyProfile, screenState, paused, dragState.active, visibleIdeas.length]);

  // Broadcast voiceover using the exact same natural-human whitelist (zero eerie/robotic OS voices!)
  useEffect(() => {
    if (journeyProfile && screenState === 'broadcast' && soundOn && !paused && airingIdea) {
      voiceEngine.speakBroadcastLine(airingIdea.broadcastLine);
    } else if (screenState === 'broadcast' && !soundOn) {
      voiceEngine.stopBroadcastSpeech();
    }
  }, [journeyProfile, airingIdea?.id, screenState, soundOn, paused]);

  // Call duration timer
  useEffect(() => {
    if (screenState !== 'call') {
      setCallElapsedSec(0);
      return;
    }
    const t = window.setInterval(() => setCallElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [screenState]);

  // Auto-scroll call transcript when open
  useEffect(() => {
    if (transcriptOpen && chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [callMessages, transcriptOpen]);

  // ---------------- Twin Training Helpers ----------------
  const recordTrainingConclusion = useCallback(
    async (opts: {
      topic: string;
      ideaId?: string;
      roomId?: string;
      source: 'user' | 'twin' | 'agent';
      speakerName: string;
      conclusion: string;
    }): Promise<TwinTrainingEntry | null> => {
      const clean = opts.conclusion.trim();
      if (!clean) return null;
      const res = await saveTwinTraining({
        account_id: journeyProfile?.accountId,
        twin_name: twinName,
        topic: opts.topic,
        idea_id: opts.ideaId,
        room_id: opts.roomId,
        source: opts.source,
        speaker_name: opts.speakerName,
        conclusion: clean,
      });
      setTrainingEntries((prev) => {
        const sig = `${res.entry.source}:${res.entry.conclusion.trim().toLowerCase()}`;
        if (prev.some((e) => `${e.source}:${e.conclusion.trim().toLowerCase()}` === sig)) {
          return prev;
        }
        const next = [res.entry, ...prev];
        writeLocalTraining(next);
        return next;
      });
      return res.entry;
    },
    [journeyProfile?.accountId, twinName],
  );

  const getRelevantTrainedSnippet = useCallback(
    (idea: IdeaItem): string | undefined => {
      const sameTopic = trainingEntries.find(
        (e) => e.source === 'user' && (e.ideaId === idea.id || e.topic === idea.title),
      );
      if (sameTopic) return sameTopic.conclusion;
      const latestUser = trainingEntries.find((e) => e.source === 'user');
      if (latestUser) return latestUser.conclusion;
      return trainingEntries[0]?.conclusion;
    },
    [trainingEntries],
  );

  // ---------------- Actions ----------------
  const handleRenameTwin = (nextName: string) => {
    setTwinName(nextName);
    if (journeyProfile) {
      const updated: LokaJourneyProfile = { ...journeyProfile, name: nextName };
      setJourneyProfile(updated);
      writeJourneyProfile(updated);
      void updateAuthTwin(nextName, {
        sessionToken: journeyProfile.sessionToken,
        accountId: journeyProfile.accountId,
        email: journeyProfile.email,
      });
    } else {
      try {
        window.localStorage.setItem('lokachat_twin_name', nextName);
      } catch {
        // ignore
      }
    }
  };

  const handleSignOutSetup = () => {
    voiceEngine.stopRoomSession();
    clearJourneyProfile();
    setJourneyProfile(null);
    setScreenState('broadcast');
    setHangupSummary(null);
  };

  const handleToggleScope = (scopeId: string) => {
    setScopes((prev) => {
      const next = new Set(prev);
      if (next.has(scopeId)) next.delete(scopeId);
      else next.add(scopeId);
      try {
        window.localStorage.setItem('lokachat_scopes_v1', JSON.stringify(Array.from(next)));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const loadMatchesForIdea = useCallback(async (idea: IdeaItem, offset: number) => {
    setMatchLoading(true);
    const res = await searchPeople(idea.query, idea.pairKeys, offset, 3);
    if (res.ok && typeof res.total === 'number' && res.total > 0) {
      setCorpusCount(res.total);
    }
    if (res.ok && res.results.length >= 2) {
      const hydrated = res.results.slice(0, 3).map((p) => {
        if (!p.avatarUrl && FOUNDER_BY_KEY[p.key]) {
          return { ...p, avatarUrl: FOUNDER_BY_KEY[p.key].avatarUrl };
        }
        return p;
      });
      setMatchedBuilders(hydrated);
      setMatchFromBackend(true);
    } else {
      setMatchedBuilders(buildFallbackMatches(idea, offset));
      setMatchFromBackend(false);
    }
    setMatchLoading(false);
  }, []);

  // Opening Focus immediately fires real backend matching so builders are ready inline!
  const openFocus = useCallback(
    (idea: IdeaItem) => {
      setSelectedIdeaId(idea.id);
      setMatchOffset(0);
      setScreenState('focus');
      void loadMatchesForIdea(idea, 0);
    },
    [loadMatchesForIdea],
  );

  const handleShuffleMatches = () => {
    const nextOffset = matchOffset + 1;
    setMatchOffset(nextOffset);
    void loadMatchesForIdea(selectedIdea, nextOffset);
  };

  // Auto Email Invite Dispatch for offline Real Builders
  const triggerAutoEmailInvites = useCallback(
    async (roomId: string, idea: IdeaItem, realGuests: PlatformPerson[], epoch: number) => {
      if (realGuests.length === 0) {
        setDispatchState({
          status: 'idle',
          names: [],
          subject: '',
          inviteUrl: '',
          dispatched: [],
          fromBackend: false,
        });
        setDispatchPopoverOpen(false);
        return;
      }

      const shortNames = realGuests.map((p) => firstNameOf(p.name));
      const inviteUrl = `${window.location.origin}/?room=${encodeURIComponent(roomId)}&idea=${encodeURIComponent(idea.id)}`;

      setDispatchPopoverOpen(false);
      setDispatchState({
        status: 'sending',
        names: shortNames,
        subject: '',
        inviteUrl,
        dispatched: [],
        fromBackend: false,
      });

      const res = await sendEmailInvites({
        room_id: roomId,
        topic: idea.title,
        idea_id: idea.id,
        sender_name: journeyProfile?.username || journeyProfile?.email?.split('@')[0] || 'Founder',
        sender_email: journeyProfile?.email,
        twin_name: twinName,
        invite_url: inviteUrl,
        recipients: realGuests.map((p) => ({
          key: p.key,
          name: p.name,
          org: p.org,
          role: p.role,
        })),
      });

      if (callSessionEpochRef.current !== epoch) return;

      setDispatchState({
        status: 'sent',
        names: shortNames,
        subject: res.subject,
        inviteUrl: res.inviteUrl,
        dispatched: res.dispatched,
        fromBackend: res.fromBackend,
      });
    },
    [journeyProfile?.email, journeyProfile?.username, twinName],
  );

  // Append an encrypted Nostr turn & enqueue real spoken voice (zero overlap)
  const appendEncryptedCallTurn = useCallback(
    async (opts: {
      roomId: string;
      senderName: string;
      senderRole: string;
      senderKey?: string;
      isUser: boolean;
      text: string;
      speak?: boolean;
      epoch?: number;
    }): Promise<CallMessage> => {
      const rec = await nostrClient.saveEncryptedMessage({
        roomId: opts.roomId,
        plaintext: opts.text,
        senderName: opts.senderName,
        senderRole: opts.senderRole,
      });
      const msg: CallMessage = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        senderName: opts.senderName,
        senderRole: opts.senderRole,
        senderKey: opts.senderKey,
        isUser: opts.isUser,
        text: opts.text,
        timestamp: formatClock(),
        eventId: rec.id,
        backendVerified: rec.backendVerified,
      };
      if (opts.epoch === undefined || opts.epoch === callSessionEpochRef.current) {
        setCallMessages((prev) => [...prev, msg]);
        if (!opts.isUser && opts.speak !== false) {
          voiceEngine.enqueueTurn({
            speakerName: opts.senderName,
            text: opts.text,
            voice: getVoiceProfileForSpeaker(opts.senderKey, opts.senderName),
          });
        }
      }
      return msg;
    },
    [],
  );

  /**
   * Enter Voice Call Room — ALWAYS Live Voice Active on entry!
   * Plays subtle warm connect tone, opens sequential natural-human voice discussion,
   * and auto-dispatches multi-channel outreach for any real founders not live yet.
   */
  const startCallSession = useCallback(
    async (
      idea: IdeaItem,
      participants: PlatformPerson[],
      opts?: {
        existingCallId?: string | null;
        existingRoomId?: string;
        skipEmailInvite?: boolean;
      },
    ) => {
      // Unlock browser audio synchronously inside user click gesture!
      voiceEngine.stopBroadcastSpeech();
      voiceEngine.startRoomSession();

      const epoch = ++callSessionEpochRef.current;
      const roomId = opts?.existingRoomId || `room:${idea.id}:${Date.now().toString(36)}`;

      setSelectedIdeaId(idea.id);
      setActiveCallId(opts?.existingCallId || null);
      setActiveRoomId(roomId);
      setCallParticipants(participants);
      setCallMessages([]);
      setTranscriptOpen(false);
      setHangupSummary(null);
      savedCallMessageIdsRef.current = new Set();
      setScreenState('call');

      // Kick off real builder matching in background if empty
      if (matchedBuilders.length === 0) {
        void loadMatchesForIdea(idea, 0);
      }

      // Auto-dispatch continuous multi-channel outreach for offline real builders in the roster
      const realGuests = !opts?.skipEmailInvite
        ? participants.filter((p) => !isLegendKey(p.key))
        : [];
      if (realGuests.length > 0) {
        void triggerAutoEmailInvites(roomId, idea, realGuests, epoch);
      }

      // Build Twin's opening line — citing recent user-trained conclusion when available!
      const trainedSnippet = getRelevantTrainedSnippet(idea);
      const guestNames = participants.map((p) => firstNameOf(p.name)).join(', ');
      const trainedRef = trainedSnippet
        ? ` Drawing on what you trained me earlier — "${trainedSnippet.slice(0, 78)}" —`
        : '';

      const intro =
        participants.length > 0
          ? realGuests.length > 0
            ? `Live voice roundtable opened for "${idea.title}" with ${guestNames}.${trainedRef} Continuous outreach is running for our real builders — we’ll ring you the instant they accept.`
            : `Live voice roundtable opened for "${idea.title}" with ${guestNames}.${trainedRef} Let’s pressure-test this from first principles.`
          : `Private live voice session opened with ${twinName} on "${idea.title}".${trainedRef} Which assumption should we test first?`;

      await appendEncryptedCallTurn({
        roomId,
        senderName: twinName,
        senderRole: '1:1 AI Twin',
        senderKey: 'twin',
        isUser: false,
        text: intro,
        speak: true,
        epoch,
      });

      // Queue real multi-agent voice turns sequentially (zero overlap via voiceEngine!)
      if (participants.length > 0) {
        for (let i = 0; i < Math.min(2, participants.length); i++) {
          const guest = participants[i];
          const openingLine = buildGuestOpening(guest, idea, i);
          if (callSessionEpochRef.current !== epoch) break;
          await appendEncryptedCallTurn({
            roomId,
            senderName: guest.name,
            senderRole: guest.org,
            senderKey: guest.key,
            isUser: false,
            text: openingLine,
            speak: true,
            epoch,
          });
        }
      }
    },
    [
      appendEncryptedCallTurn,
      getRelevantTrainedSnippet,
      loadMatchesForIdea,
      matchedBuilders.length,
      triggerAutoEmailInvites,
      twinName,
    ],
  );

  const handleSendCallMessage = useCallback(
    async (e?: React.FormEvent, overrideText?: string) => {
      if (e) e.preventDefault();
      const text = (overrideText ?? callInput).trim();
      if (!text) return;

      // Immediately silence any ongoing speech (<150ms) before processing user's input
      voiceEngine.interruptImmediately();
      setCallInput('');

      const epoch = callSessionEpochRef.current;
      const userMsg = await appendEncryptedCallTurn({
        roomId: activeRoomId,
        senderName: 'You',
        senderRole: 'Host',
        senderKey: 'user',
        isUser: true,
        text,
        speak: false,
        epoch,
      });

      // Real-time extract user's conclusion into Twin Training!
      if (text.length >= 12) {
        savedCallMessageIdsRef.current.add(userMsg.id);
        void recordTrainingConclusion({
          topic: selectedIdea.title,
          ideaId: selectedIdea.id,
          roomId: activeRoomId,
          source: 'user',
          speakerName: 'You',
          conclusion: text,
        });
      }

      const trainedSnippet = getRelevantTrainedSnippet(selectedIdea);
      const responder =
        callParticipants.length > 0
          ? callParticipants[callMessages.length % callParticipants.length]
          : null;
      const reply = buildPeerReply(responder, twinName, selectedIdea, text, trainedSnippet);

      if (callSessionEpochRef.current !== epoch) return;

      await appendEncryptedCallTurn({
        roomId: activeRoomId,
        senderName: reply.name,
        senderRole: reply.role,
        senderKey: reply.key,
        isUser: false,
        text: reply.text,
        speak: true,
        epoch,
      });

      // Have your 1:1 Twin follow up concisely when a guest just spoke, locking in your viewpoint
      if (responder && callSessionEpochRef.current === epoch) {
        const twinConfirm = `Noted and absorbing your point — "${text.slice(0, 68)}". I’m updating my mental model with ${firstNameOf(responder.name)}’s take so we carry this forward.`;
        await appendEncryptedCallTurn({
          roomId: activeRoomId,
          senderName: twinName,
          senderRole: '1:1 AI Twin',
          senderKey: 'twin',
          isUser: false,
          text: twinConfirm,
          speak: true,
          epoch,
        });
      }
    },
    [
      activeRoomId,
      appendEncryptedCallTurn,
      callInput,
      callMessages.length,
      callParticipants,
      getRelevantTrainedSnippet,
      recordTrainingConclusion,
      selectedIdea,
      twinName,
    ],
  );

  // Mic / Voice Recognition (works in BOTH Broadcast & Call Room; cancels TTS in <150ms!)
  const startSpeechCapture = useCallback(() => {
    voiceEngine.interruptImmediately();
    voiceEngine.stopBroadcastSpeech();

    const win = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        interimResults: boolean;
        onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
        start: () => void;
        stop: () => void;
      };
    };
    const Rec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Rec) {
      showToast('Voice dictation unavailable in this browser — type directly below');
      return;
    }
    try {
      const recognition = new Rec();
      recognition.lang = 'en-US';
      recognition.interimResults = false;
      recognitionRef.current = recognition;
      setMicListening(true);
      recognition.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
        if (!transcript) return;
        if (screenState === 'call') {
          void handleSendCallMessage(undefined, transcript);
        } else {
          // On Broadcast/Focus: open live voice on the airing/selected idea and deliver the user's spoken thought!
          const targetIdea = screenState === 'broadcast' ? airingIdea : selectedIdea;
          const legend = legendToPlatformPerson(pickLegendsForIdea(targetIdea)[0]);
          const realTwo = fallbackMatchForIdea(targetIdea, 0).slice(0, 2);
          void startCallSession(targetIdea, [legend, ...realTwo]).then(() => {
            void handleSendCallMessage(undefined, transcript);
          });
          showToast(`Heard “${transcript.slice(0, 48)}” — joining live voice`);
        }
      };
      recognition.onerror = () => {
        setMicListening(false);
        recognitionRef.current = null;
      };
      recognition.onend = () => {
        setMicListening(false);
        recognitionRef.current = null;
      };
      recognition.start();
    } catch {
      setMicListening(false);
      recognitionRef.current = null;
    }
  }, [airingIdea, handleSendCallMessage, screenState, selectedIdea, showToast, startCallSession]);

  const stopSpeechCapture = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setMicListening(false);
  }, []);

  const handleToggleMic = useCallback(() => {
    if (micListening) {
      stopSpeechCapture();
    } else {
      startSpeechCapture();
    }
  }, [micListening, startSpeechCapture, stopSpeechCapture]);

  // Hold Spacebar in Call Room for Push-to-Talk (<150ms agent interruption)
  useEffect(() => {
    if (screenState !== 'call') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      e.preventDefault();
      if (!micListening) {
        startSpeechCapture();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
      if (micListening) {
        stopSpeechCapture();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [screenState, micListening, startSpeechCapture, stopSpeechCapture]);

  const handleEndAndSaveCall = async () => {
    voiceEngine.stopRoomSession();
    stopSpeechCapture();

    if (activeCallId) {
      void endCall(activeCallId);
      setActiveCallId(null);
    }

    // Persist any unsaved user points + key twin/agent synthesis conclusions into Twin Training
    let userCount = 0;
    let twinCount = 0;
    const highlights: string[] = [];

    for (const msg of callMessages) {
      if (msg.isUser) {
        userCount += 1;
        highlights.push(msg.text);
        if (!savedCallMessageIdsRef.current.has(msg.id)) {
          savedCallMessageIdsRef.current.add(msg.id);
          await recordTrainingConclusion({
            topic: selectedIdea.title,
            ideaId: selectedIdea.id,
            roomId: activeRoomId,
            source: 'user',
            speakerName: 'You',
            conclusion: msg.text,
          });
        }
      }
    }

    // Pick the strongest non-user synthesis conclusion (Twin or Agent)
    const peerMsgs = callMessages.filter((m) => !m.isUser);
    const keyPeerConclusion =
      peerMsgs[peerMsgs.length - 1] ||
      peerMsgs[0] ||
      null;

    if (keyPeerConclusion) {
      twinCount += 1;
      highlights.push(keyPeerConclusion.text);
      await recordTrainingConclusion({
        topic: selectedIdea.title,
        ideaId: selectedIdea.id,
        roomId: activeRoomId,
        source: keyPeerConclusion.senderKey === 'twin' ? 'twin' : 'agent',
        speakerName: keyPeerConclusion.senderName,
        conclusion: keyPeerConclusion.text,
      });
    } else {
      twinCount += 1;
      const fallbackText = `Key execution unlock for ${selectedIdea.title}: ${selectedIdea.firstStep}`;
      highlights.push(fallbackText);
      await recordTrainingConclusion({
        topic: selectedIdea.title,
        ideaId: selectedIdea.id,
        roomId: activeRoomId,
        source: 'twin',
        speakerName: twinName,
        conclusion: fallbackText,
      });
    }

    const totalAdded = userCount + twinCount;

    const guestSummary =
      callParticipants.length > 0
        ? callParticipants.map((p) => firstNameOf(p.name)).join(' + ')
        : twinName;
    const distilledIdea: IdeaItem = {
      ...selectedIdea,
      id: `saved-${Date.now()}`,
      title: `${selectedIdea.title} · Live Brief (${guestSummary})`,
      source: `Sealed Call · ${callMessages.length} E2EE Turns`,
      broadcastLine: `Distilled from your E2EE roundtable with ${guestSummary}: ${selectedIdea.firstStep}`,
      isUserCreated: true,
    };
    setIdeas((prev) => [distilledIdea, ...prev]);
    setHighlightedIdeaId(distilledIdea.id);
    setAiringIdx(0);
    setDispatchPopoverOpen(false);
    setScreenState('broadcast');

    setHangupSummary({
      topic: selectedIdea.title,
      twinName,
      totalAdded,
      userCount,
      twinCount,
      turnsCount: callMessages.length,
      highlights: highlights.slice(0, 2),
    });
    showToast(`Trained into ${twinName} (+${totalAdded} conclusions · Yours + Twin's)`);
  };

  // ---------------- Simulate Call (Real Backend Invite -> SSE Push) ----------------
  const handleSimulateCall = async (specificFounder?: PlatformPerson) => {
    const founder =
      specificFounder ||
      founderToPlatformPerson(FEATURED_FOUNDERS[simIdxRef.current % FEATURED_FOUNDERS.length]);
    const idea = ideas[simIdxRef.current % ideas.length];
    simIdxRef.current += 1;

    const roomId = `room:call:${Date.now().toString(36)}`;
    const payload = {
      caller_key: founder.key,
      caller_name: founder.name,
      caller_role: founder.role,
      caller_org: founder.org,
      avatar_url: founder.avatarUrl,
      callee_id: LOCAL_USER_ID,
      topic: idea.title,
      idea_id: idea.id,
      room_id: roomId,
    };

    const res = await inviteCall(payload);
    if (res.ok && res.call) {
      const invitedCall = res.call;
      if (!sseConnected) {
        presentIncomingCall(invitedCall, true);
      } else {
        window.setTimeout(() => {
          presentIncomingCall(invitedCall, true);
        }, 600);
      }
      showToast(`Ringing via loka-platform · ${founder.name}`);
    } else {
      presentIncomingCall(
        {
          callId: `local_${Date.now()}`,
          callerKey: founder.key,
          callerName: founder.name,
          callerRole: founder.role,
          callerOrg: founder.org,
          callerAvatar: founder.avatarUrl,
          calleeUserId: LOCAL_USER_ID,
          ideaId: idea.id,
          ideaTitle: idea.title,
          roomId,
          status: 'ringing',
          e2ee: true,
          fromBackend: false,
        },
        false,
      );
      showToast(`Simulated incoming call · ${founder.name} (Offline Mode)`);
    }
  };

  // Simulate Invited Real Builder Accepted -> POST /api/v1/invites/{invite_id}/confirm-join -> SSE Incoming Ring!
  const handleSimulateInviteAccepted = async (item: EmailInviteRecord) => {
    setConfirmingInviteId(item.invite_id);
    try {
      const res = await confirmInviteJoin(item.invite_id, LOCAL_USER_ID);
      setDispatchPopoverOpen(false);
      if (res.ok) {
        if (res.call) {
          const confirmedCall = res.call;
          if (!sseConnected) {
            presentIncomingCall(confirmedCall, true);
          } else {
            window.setTimeout(() => presentIncomingCall(confirmedCall, true), 550);
          }
        }
        showToast(`${item.name} accepted your invite — ringing you now`);
        return;
      }

      // Graceful fallback if backend confirm-join endpoint is not reachable
      const known = FOUNDER_BY_KEY[item.recipient_key];
      const fallbackPerson: PlatformPerson = known
        ? founderToPlatformPerson(known)
        : {
            key: item.recipient_key || `invite:${item.invite_id}`,
            name: item.name,
            role: item.org ? `Founder · ${item.org}` : 'Invited Builder',
            org: item.org || 'Independent',
            avatarUrl: '',
            bio: `Accepted invite for "${selectedIdea.title}"`,
            matchPct: 95,
            passedChecks: 9,
            totalChecks: 10,
            reasons: ['Accepted multi-channel outreach invite'],
            fromBackend: false,
          };
      await handleSimulateCall(fallbackPerson);
    } finally {
      setConfirmingInviteId(null);
    }
  };

  const handleAcceptIncoming = async (call: IncomingCallPayload) => {
    setIncomingCall(null);
    if (call.fromBackend) {
      await acceptCall(call.callId);
    }
    const matchedIdea =
      ideas.find((i) => i.id === call.ideaId || i.title === call.ideaTitle) || {
        ...ideas[0],
        id: call.ideaId || `call-idea-${Date.now()}`,
        title: call.ideaTitle,
      };
    const founderProfile =
      (call.callerKey && FOUNDER_BY_KEY[call.callerKey]) ||
      ALL_LOCAL_FOUNDERS.find((f) => f.name === call.callerName);

    const participant: PlatformPerson = founderProfile
      ? founderToPlatformPerson(founderProfile)
      : {
          key: call.callerKey || `caller:${call.callId}`,
          name: call.callerName,
          role: call.callerRole,
          org: call.callerOrg,
          avatarUrl: call.callerAvatar,
          bio: `${call.callerRole} joining encrypted roundtable.`,
          matchPct: 95,
          passedChecks: 9,
          totalChecks: 10,
          reasons: ['Direct encrypted invite'],
          fromBackend: Boolean(call.fromBackend),
        };

    // Accepted incoming call means caller is already ringing us -> skip redundant email invite
    await startCallSession(matchedIdea, [participant], {
      existingCallId: call.callId,
      existingRoomId: call.roomId,
      skipEmailInvite: true,
    });
    showToast(`Connected live voice with ${call.callerName} · Nostr E2EE active`);
  };

  const handleDeclineIncoming = async (call: IncomingCallPayload) => {
    setIncomingCall(null);
    if (call.fromBackend) {
      await declineCall(call.callId);
    }
    showToast(`Declined call from ${call.callerName}`);
  };

  // ---------------- Global Pointer Drag (Stage or Right-Rail Avatar -> Danmaku Pill) ----------------
  const startStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (screenState !== 'broadcast') return;
    if ((e.target as HTMLElement).closest('button, a, input')) return;
    dragOriginRef.current = { x: e.clientX, y: e.clientY, person: null };
  };

  const startRailAvatarPointerDown = (
    item: RailPersonItem,
    e: React.PointerEvent<HTMLButtonElement>,
  ) => {
    if (e.button !== 0) return;
    dragOriginRef.current = { x: e.clientX, y: e.clientY, person: item };
    suppressAvatarClickRef.current = false;
  };

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragOriginRef.current) return;
      const dx = e.clientX - dragOriginRef.current.x;
      const dy = e.clientY - dragOriginRef.current.y;
      if (!dragState.active && Math.hypot(dx, dy) < 10) return;

      if (dragOriginRef.current.person) {
        suppressAvatarClickRef.current = true;
      }

      const el = document.elementFromPoint(e.clientX, e.clientY);
      const pill = el?.closest('[data-idea-id]') as HTMLElement | null;
      const targetIdeaId = pill?.getAttribute('data-idea-id') || null;
      setDragState({
        active: true,
        x: e.clientX,
        y: e.clientY,
        targetIdeaId,
        draggedPerson: dragOriginRef.current.person,
      });
    };

    const onUp = () => {
      if (!dragOriginRef.current) return;
      const draggedPerson = dragOriginRef.current.person;
      const droppedIdeaId = dragState.active ? dragState.targetIdeaId : null;
      dragOriginRef.current = null;

      if (dragState.active) {
        setDragState({ active: false, x: 0, y: 0, targetIdeaId: null, draggedPerson: null });
      }

      if (droppedIdeaId) {
        const found = ideas.find((i) => i.id === droppedIdeaId);
        if (found) {
          const guest = draggedPerson
            ? draggedPerson.person
            : fallbackMatchForIdea(found, 0)[0];
          void startCallSession(found, [guest]);
          showToast(`Pulled ${guest.name} into "${found.title}"`);
        }
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [dragState.active, dragState.targetIdeaId, ideas, showToast, startCallSession]);

  // If user has not completed Step 01 (Sign In) + Step 02 (Name 1:1 Twin), render the couture 2-Step Gate
  if (!journeyProfile) {
    return (
      <OnboardingGate
        onComplete={(profile) => {
          setJourneyProfile(profile);
          setTwinName(profile.name);
          showToast(`${profile.name} is live — welcome to LokaChat`);
        }}
      />
    );
  }

  const formatElapsed = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const latestMessage = callMessages.length > 0 ? callMessages[callMessages.length - 1] : null;
  const bridgeLegend = curatedRoundtable[0];
  const bridgeRealLabel =
    curatedRoundtable.length >= 3
      ? `${firstNameOf(curatedRoundtable[1].name)} & ${firstNameOf(curatedRoundtable[2].name)}`
      : curatedRoundtable[1]
        ? firstNameOf(curatedRoundtable[1].name)
        : 'Real Builders';

  // Reusable Outreach Progress Capsule + Popover (rendered in BOTH Call Room & Broadcast!)
  const renderOutreachCapsule = (placement: 'call' | 'broadcast') => {
    if (dispatchState.status === 'idle') return null;
    return (
      <div className={`tv-dispatch-wrap is-${placement}`}>
        <button
          type="button"
          className={`tv-dispatch-capsule ${dispatchState.status === 'sent' ? 'is-sent' : 'is-sending'}`}
          onClick={() => setDispatchPopoverOpen((o) => !o)}
          title="Continuously reaching out — we’ll ring you live the moment they accept"
        >
          {dispatchState.status === 'sending' ? (
            <>
              <span className="tv-micro-spinner" aria-hidden="true" />
              <span>Starting multi-channel outreach…</span>
            </>
          ) : (
            <>
              <span className="tv-dot-live" />
              <IconMail size={12} />
              <span>{formatOutreachCapsuleText(dispatchState)}</span>
            </>
          )}
        </button>

        {dispatchPopoverOpen && dispatchState.status === 'sent' && (
          <div className="tv-dispatch-popover" role="dialog" aria-label="Outreach Progress Details">
            <div className="tv-dispatch-pop-head">
              <div className="tv-row-between">
                <strong>Continuous Outreach · Ring on Accept</strong>
                <button
                  type="button"
                  className="tv-icon-btn"
                  onClick={() => setDispatchPopoverOpen(false)}
                  aria-label="Close outreach details"
                >
                  <IconX size={12} />
                </button>
              </div>
              <div className="tv-dispatch-subject">
                Auto-following up across best channels. The moment anyone accepts, LokaChat will ring you live.
              </div>
            </div>

            <div className="tv-dispatch-recipients">
              {dispatchState.dispatched.map((item, idx) => {
                const activeTab: InviteChannelKey =
                  dispatchCopyTabByIdx[idx] || item.best_channel || 'email';
                const topChannel = item.channels[0];
                const previewText =
                  activeTab === 'x'
                    ? item.x_dm
                    : activeTab === 'linkedin'
                      ? item.linkedin_dm
                      : `Subject: ${item.subject}\n\n${item.body_preview}`;
                const isConfirming = confirmingInviteId === item.invite_id;
                return (
                  <div key={`${item.email}-${idx}`} className="tv-dispatch-card">
                    <div className="tv-dispatch-row-head">
                      <div>
                        <div className="tv-dispatch-name">
                          <strong>{item.name}</strong>
                          {item.org && <span>{item.org}</span>}
                        </div>
                        <div className="tv-dispatch-email">{item.email}</div>
                      </div>
                      <button
                        type="button"
                        className="tv-btn-ghost tv-btn-xs"
                        disabled={isConfirming}
                        onClick={() => void handleSimulateInviteAccepted(item)}
                        title={`Simulate ${item.name} accepting invite and ringing you via SSE`}
                      >
                        <IconPhone size={11} />
                        <span>{isConfirming ? 'Ringing…' : 'Simulate Accepted → Ring Now'}</span>
                      </button>
                    </div>

                    {/* 3-Channel Reach Rate Monochrome Comparison Bars */}
                    {item.channels.length > 0 && (
                      <div className="tv-reach-list">
                        {item.channels.map((ch) => {
                          const isBest = ch.channel === item.best_channel;
                          const isEmailAuto = ch.channel === 'email';
                          return (
                            <div
                              key={ch.channel}
                              className={`tv-reach-row ${isBest ? 'is-best' : ''} ${!ch.available ? 'is-dim' : ''}`}
                            >
                              <div className="tv-reach-meta">
                                <span className="tv-reach-label">
                                  {ch.label} · <strong>{ch.reach_rate_pct}%</strong>
                                </span>
                                <span className="tv-reach-tag">
                                  {isBest
                                    ? 'Best'
                                    : isEmailAuto
                                      ? 'Auto-sent'
                                      : ch.available
                                        ? 'Ready'
                                        : 'No handle'}
                                </span>
                              </div>
                              <div className="tv-reach-track" aria-hidden="true">
                                <div
                                  className="tv-reach-fill"
                                  style={{ width: `${Math.max(4, ch.reach_rate_pct)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                        {topChannel?.rationale && (
                          <p className="tv-reach-rationale">{topChannel.rationale}</p>
                        )}
                      </div>
                    )}

                    {/* High-Conversion Peer Copy Switcher & Direct Channel Actions */}
                    <div className="tv-copy-pack">
                      <div className="tv-copy-pack-top">
                        <div className="tv-copy-tabs" role="tablist">
                          {([
                            ['email', 'Email'],
                            ['x', 'X DM'],
                            ['linkedin', 'LinkedIn'],
                          ] as const).map(([tabKey, label]) => (
                            <button
                              key={tabKey}
                              type="button"
                              role="tab"
                              aria-selected={activeTab === tabKey}
                              className={`tv-copy-tab ${activeTab === tabKey ? 'is-active' : ''}`}
                              onClick={() =>
                                setDispatchCopyTabByIdx((prev) => ({
                                  ...prev,
                                  [idx]: tabKey,
                                }))
                              }
                            >
                              {label}
                            </button>
                          ))}
                        </div>

                        <div className="tv-copy-actions">
                          <button
                            type="button"
                            className="tv-btn-ghost tv-btn-xs"
                            onClick={() => {
                              navigator.clipboard?.writeText(previewText);
                              showToast(
                                `Copied ${activeTab === 'x' ? 'X DM' : activeTab === 'linkedin' ? 'LinkedIn' : 'Email'} invite copy`,
                              );
                            }}
                          >
                            <IconCopy size={11} />
                            <span>Copy</span>
                          </button>
                          {item.x_url && (
                            <a
                              className="tv-dispatch-ext-link"
                              href={item.x_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open X
                            </a>
                          )}
                          {item.linkedin_url && (
                            <a
                              className="tv-dispatch-ext-link"
                              href={item.linkedin_url}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              Open LinkedIn
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="tv-copy-preview">{previewText}</div>

                      {item.dual_send_email_fallback && (
                        <div className="tv-copy-fallback-note">
                          <span className="tv-dot-live" />
                          <span>Email backup auto-dispatched</span>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="tv-dispatch-link-box">
              <code>{dispatchState.inviteUrl}</code>
              <button
                type="button"
                className="tv-btn-ghost tv-btn-xs"
                onClick={() => {
                  navigator.clipboard?.writeText(dispatchState.inviteUrl);
                  showToast('Copied encrypted room invite link');
                }}
              >
                <IconCopy size={11} />
                <span>Copy Link</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="tv-root" data-tone="porcelain">
      {/* Dynamic Island Top Incoming Call Pill */}
      <IncomingCallModal
        call={incomingCall}
        onAccept={(c) => void handleAcceptIncoming(c)}
        onDecline={(c) => void handleDeclineIncoming(c)}
      />

      {/* Global Drag-to-Drop Reticle */}
      {dragState.active && (
        <div className="tv-drag-reticle" style={{ left: dragState.x, top: dragState.y }}>
          {dragState.draggedPerson ? (
            <div className="tv-drag-reticle-avatar">
              <img src={dragState.draggedPerson.avatarUrl} alt={dragState.draggedPerson.name} />
            </div>
          ) : (
            <span className="tv-drag-reticle-ring" />
          )}
          <span className="tv-drag-reticle-label">
            {dragState.targetIdeaId
              ? `Drop to Call${dragState.draggedPerson ? ` · ${dragState.draggedPerson.short}` : ''}`
              : 'Drop onto any Idea'}
          </span>
        </div>
      )}

      {/* Architectural Ceramic White Desktop Chassis */}
      <div className="tv-chassis">
        {/* ======================== TOP TELEMETRY BAR ======================== */}
        <header className="tv-topbar">
          <div className="tv-brand-cluster">
            <button
              type="button"
              className="tv-brand-btn"
              onClick={() => setScreenState('broadcast')}
              title="Return to Broadcast"
            >
              <LokaBrandMark size={24} />
              <span className="tv-brand-name">LokaChat</span>
            </button>

            <span
              className={`tv-status-dot-label ${apiConnected ? 'is-online' : 'is-offline'}`}
              title={
                apiConnected
                  ? `API Connected · loka-platform (${sseConnected ? 'SSE Live' : 'HTTP Ready'})`
                  : 'Offline Mode · Local verified catalog active'
              }
            >
              <span className={apiConnected ? 'tv-dot-live' : 'tv-dot-muted'} />
              <span>{apiConnected ? 'Live' : 'Offline'}</span>
            </span>

            <button
              type="button"
              className="tv-twin-top-chip"
              onClick={() => openTwinCenter('profile')}
              title="View My Twin · Trust Passport & Permissions"
            >
              <span className="tv-twin-mini-badge">{twinName.slice(0, 2).toUpperCase()}</span>
              <span className="tv-twin-chip-name">{twinName}</span>
            </button>
          </div>

          {/* 5 Pure Ceramic Circular Icon Buttons (Unified 15.5px optical geometry) */}
          <div className="tv-toolbar">
            <button
              type="button"
              className="tv-icon-circle"
              onClick={() => void handleSimulateCall()}
              title="Simulate Incoming Call"
              aria-label="Simulate Incoming Call"
              data-tip="Simulate Call"
            >
              <IconBell size={15.5} />
            </button>

            <button
              type="button"
              className="tv-icon-circle"
              onClick={() => setActiveModal('nostr')}
              title={`Nostr E2EE Vault (${sealedCount} sealed)`}
              aria-label="Nostr E2EE Vault"
              data-tip="Nostr E2EE"
            >
              <IconLock size={15.5} />
              <span className="tv-icon-live-pip" aria-hidden="true" />
              {sealedCount > 0 && (
                <span className="tv-icon-badge">{sealedCount > 99 ? '99+' : sealedCount}</span>
              )}
            </button>

            <button
              type="button"
              className="tv-icon-circle"
              onClick={() => setActiveModal('models')}
              title="Models & API"
              aria-label="Models & API"
              data-tip="Models & API"
            >
              <IconZap size={15.5} />
            </button>

            <button
              type="button"
              className="tv-icon-circle"
              onClick={() => openTwinCenter('profile')}
              title="View My Twin · Trust Passport & Permissions"
              aria-label="My 1:1 Twin Center"
              data-tip="My Twin"
            >
              <IconSettings size={15.5} />
              {trainingEntries.length > 0 && (
                <span className="tv-icon-badge">
                  {trainingEntries.length > 99 ? '99+' : trainingEntries.length}
                </span>
              )}
            </button>

            <button
              type="button"
              className="tv-icon-circle"
              onClick={() => setActiveModal('directory')}
              title={`Search Legends, GitHub Agents & ${corpusCount.toLocaleString()} Builders`}
              aria-label={`Search Legends, GitHub Agents & ${corpusCount.toLocaleString()} Builders`}
              data-tip={`Directory (${corpusCount.toLocaleString()})`}
            >
              <IconSearch size={15.5} />
            </button>
          </div>
        </header>

        {/* ======================== MAIN 2-COLUMN WORKSPACE ======================== */}
        <div className="tv-body">
          {/* ---------------- CENTER PORCELAIN OPTICAL SCREEN ---------------- */}
          <section
            className={`tv-screen ${dragState.active ? 'is-dragging' : ''}`}
            onPointerDown={startStagePointerDown}
          >
            <div className="tv-screen-sheen" aria-hidden="true" />

            {/* ================= STATE 1: BROADCAST ================= */}
            {screenState === 'broadcast' && (
              <div className="tv-stage tv-stage-broadcast">
                <div className="tv-stage-header">
                  <div className="tv-stage-kicker">
                    <button
                      type="button"
                      className="tv-twin-inline-trigger"
                      onClick={() => openTwinCenter('profile')}
                      title="View My Twin · Trust Passport & Permissions"
                    >
                      <span className="tv-dot-live" />
                      <span>{twinName} Broadcast</span>
                    </button>
                    <span className="tv-sep">·</span>
                    <span>{visibleIdeas.length} breakthroughs</span>
                  </div>
                  <div className="tv-stage-hint">
                    Hover a lane to freeze · Drag any Legend or Founder onto an idea to call
                  </div>
                </div>

                {/* Persistent Outreach Progress Capsule on Broadcast */}
                {renderOutreachCapsule('broadcast')}

                {/* Hangup Twin-Training Summary Card (shown cleanly right after End & Save) */}
                {hangupSummary && (
                  <div className="tv-call-summary-card" role="status">
                    <div className="tv-call-summary-left">
                      <span className="tv-verified-pill">
                        <IconCheck size={11} />
                        <span>
                          Trained into {hangupSummary.twinName} (+{hangupSummary.totalAdded}{' '}
                          conclusions · Yours + Twin&apos;s)
                        </span>
                      </span>
                      <span className="tv-call-summary-topic">{hangupSummary.topic}</span>
                    </div>
                    <div className="tv-call-summary-actions">
                      <button
                        type="button"
                        className="tv-btn-ghost tv-btn-xs"
                        onClick={() => {
                          setSourcesModalTab('training');
                          setActiveModal('sources');
                        }}
                      >
                        <IconBook size={12} />
                        <span>View Twin Training</span>
                      </button>
                      <button
                        type="button"
                        className="tv-icon-btn"
                        onClick={() => setHangupSummary(null)}
                        aria-label="Dismiss summary"
                      >
                        <IconX size={13} />
                      </button>
                    </div>
                  </div>
                )}

                {/* 8-Track High-Density Porcelain Danmaku River */}
                <div className={`tv-river ${paused || dragState.active ? 'is-all-paused' : ''}`}>
                  {tracks.map((laneIdeas, trackIdx) => {
                    const loopItems = laneIdeas.length > 0 ? [...laneIdeas, ...laneIdeas] : [];
                    const laneFrozen = hoveredTrack === trackIdx || paused || dragState.active;
                    const durations = [44, 52, 47, 56, 45, 54, 49, 58];
                    const durationSec = durations[trackIdx % durations.length];
                    return (
                      <div
                        key={trackIdx}
                        className={`tv-lane ${laneFrozen ? 'is-lane-paused' : ''}`}
                        onMouseEnter={() => setHoveredTrack(trackIdx)}
                        onMouseLeave={() =>
                          setHoveredTrack((prev) => (prev === trackIdx ? null : prev))
                        }
                      >
                        <div
                          className="tv-lane-track"
                          style={{
                            animationDuration: `${durationSec}s`,
                            animationDelay: `${-(trackIdx * 5.5 + (trackIdx % 2) * 3)}s`,
                          }}
                        >
                          {loopItems.map((idea, copyIdx) => {
                            const isAiring = airingIdea?.id === idea.id;
                            const isTargeted = dragState.active && dragState.targetIdeaId === idea.id;
                            const isHighlighted =
                              highlightedIdeaId === idea.id || idea.isUserCreated;
                            return (
                              <button
                                key={`${idea.id}-${copyIdx}`}
                                type="button"
                                data-idea-id={idea.id}
                                className={`tv-pill ${isAiring ? 'is-on-air' : ''} ${isTargeted ? 'is-targeted' : ''} ${isHighlighted ? 'is-minted' : ''}`}
                                onClick={() => openFocus(idea)}
                              >
                                <span className="tv-pill-channel">
                                  {idea.channel === 'frontier'
                                    ? 'Frontiers'
                                    : idea.channel === 'humanity'
                                      ? 'Humanity'
                                      : 'Creation'}
                                </span>
                                <span className="tv-pill-title">{idea.title}</span>
                                <span className="tv-pill-meta">
                                  {idea.source.split('·')[0].trim()}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Minimalist Acoustic Anchor Console / Podium */}
                {airingIdea && (
                  <div className="tv-anchor-bar tv-podium">
                    <div className="tv-anchor-wave" aria-hidden="true">
                      <span className={!paused ? 'is-live' : ''} />
                      <span className={!paused ? 'is-live' : ''} />
                      <span className={!paused ? 'is-live' : ''} />
                      <span className={!paused ? 'is-live' : ''} />
                    </div>
                    <div className="tv-anchor-copy" onClick={() => openFocus(airingIdea)}>
                      <div className="tv-anchor-label">
                        <button
                          type="button"
                          className="tv-twin-inline-badge"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTwinCenter('profile');
                          }}
                          title="View My Twin · Trust Passport & Permissions"
                        >
                          {twinName}
                        </button>
                        <span className="tv-sep">·</span>
                        <span>{airingIdea.title}</span>
                      </div>
                      <p>{airingIdea.broadcastLine}</p>
                    </div>
                    <div className="tv-anchor-controls">
                      <button
                        type="button"
                        className={`tv-hw-toggle ${micListening ? 'is-mic-on' : 'is-off'}`}
                        onClick={handleToggleMic}
                        title={micListening ? 'Turn microphone off' : 'Turn microphone on to speak'}
                      >
                        {micListening ? <span className="tv-dot-live" /> : null}
                        {micListening ? <IconMic size={13} /> : <IconMicOff size={13} />}
                        <span>{micListening ? 'Mic On' : 'Mic Off'}</span>
                      </button>
                      <button
                        type="button"
                        className={`tv-hw-toggle ${soundOn ? 'is-sound-on' : 'is-off'}`}
                        onClick={() => {
                          const next = !soundOn;
                          setSoundOn(next);
                          if (!next) {
                            voiceEngine.stopBroadcastSpeech();
                          } else if (airingIdea) {
                            voiceEngine.speakBroadcastLine(airingIdea.broadcastLine);
                          }
                        }}
                        title={soundOn ? 'Mute broadcast audio' : 'Unmute natural voiceover'}
                      >
                        {soundOn ? <span className="tv-dot-live" /> : null}
                        {soundOn ? <IconVolume size={13} /> : <IconVolumeMute size={13} />}
                        <span>{soundOn ? 'Sound On' : 'Muted'}</span>
                      </button>
                      <button
                        type="button"
                        className="tv-icon-btn"
                        onClick={() => setPaused((p) => !p)}
                        title={paused ? 'Resume stream' : 'Pause stream'}
                      >
                        {paused ? <IconPlay size={14} /> : <IconPause size={14} />}
                      </button>
                      <button
                        type="button"
                        className="tv-btn-primary tv-btn-sm"
                        onClick={() => openFocus(airingIdea)}
                      >
                        <span>Explore &amp; Match</span>
                        <IconArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* ================= STATE 2: FOCUS + DUAL MODE (LEGENDS vs REAL BUILDERS) ================= */}
            {screenState === 'focus' && selectedIdea && (
              <div className="tv-stage tv-stage-focus">
                <div className="tv-stage-nav">
                  <button
                    type="button"
                    className="tv-btn-ghost tv-btn-sm"
                    onClick={() => setScreenState('broadcast')}
                  >
                    <IconArrowLeft size={14} />
                    <span>Broadcast</span>
                  </button>
                  <div className="tv-stage-kicker">
                    <span>{selectedIdea.source}</span>
                  </div>
                </div>

                <div className="tv-focus-scroll">
                  {/* Upper Half: Title + 3-Part Moonshot Dossier */}
                  <div className="tv-focus-hero">
                    <h1>{selectedIdea.title}</h1>
                    <p>{selectedIdea.hook}</p>
                  </div>

                  <div className="tv-moonshot-grid">
                    <article className="tv-ms-card">
                      <div className="tv-ms-index">Why it was impossible</div>
                      <p>{selectedIdea.impossibleBefore}</p>
                    </article>
                    <article className="tv-ms-card">
                      <div className="tv-ms-index">The AI unlock</div>
                      <p>{selectedIdea.aiUnlock}</p>
                    </article>
                    <article className="tv-ms-card">
                      <div className="tv-ms-index">First step today</div>
                      <p>{selectedIdea.firstStep}</p>
                    </article>
                  </div>

                  {/* Lower Half: Unified AI-Curated Roundtable (1 Legend + 2 Real Builders) */}
                  <div className="tv-inline-match">
                    <div className="tv-inline-match-head">
                      <div className="tv-inline-match-title">
                        <span className={matchFromBackend ? 'tv-dot-live' : 'tv-dot-muted'} />
                        <strong>AI-Curated Roundtable</strong>
                        <span className="tv-inline-match-sub">
                          {matchFromBackend
                            ? '1 domain legend + 2 live empirical matches'
                            : '1 domain legend + 2 verified builders'}
                        </span>
                      </div>

                      <div className="tv-inline-match-actions">
                        <button
                          type="button"
                          className="tv-btn-ghost tv-btn-sm"
                          onClick={handleShuffleMatches}
                          disabled={matchLoading}
                        >
                          <IconShuffle size={13} />
                          <span>Shuffle Builders</span>
                        </button>

                        <button
                          type="button"
                          className="tv-btn-ghost tv-btn-sm"
                          onClick={() => void startCallSession(selectedIdea, [])}
                        >
                          <IconMic size={13} />
                          <span>Talk with {twinName}</span>
                        </button>

                        <button
                          type="button"
                          className="tv-btn-primary tv-btn-sm"
                          disabled={matchLoading}
                          onClick={() => void startCallSession(selectedIdea, curatedRoundtable)}
                        >
                          <IconVolume size={13} />
                          <span>Start Live Voice</span>
                        </button>
                      </div>
                    </div>

                    {/* Silver-Ink Photon Bridge: You · Twin — Legend — Real Builders */}
                    <div className="tv-bridge-strip">
                      <svg
                        className="tv-photon-svg"
                        viewBox="0 0 800 54"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <defs>
                          <linearGradient id="monoPhotonGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="rgba(15,23,42,0.12)" />
                            <stop offset="50%" stopColor="rgba(15,17,21,0.58)" />
                            <stop offset="100%" stopColor="rgba(15,23,42,0.12)" />
                          </linearGradient>
                        </defs>
                        <path d="M 48 27 Q 220 4, 400 27 T 752 27" className="tv-photon-glow" />
                        <path d="M 48 27 Q 220 4, 400 27 T 752 27" className="tv-photon-line" />
                      </svg>
                      <div className="tv-bridge-nodes">
                        <span className="tv-bridge-pill is-ink">You · {twinName}</span>
                        <span className="tv-bridge-rel">{selectedIdea.relLeft}</span>
                        <span className="tv-bridge-pill">
                          {bridgeLegend ? firstNameOf(bridgeLegend.name) : 'Legend'}
                        </span>
                        <span className="tv-bridge-rel">{selectedIdea.relRight}</span>
                        <span className="tv-bridge-pill">{bridgeRealLabel}</span>
                      </div>
                    </div>

                    {/* Unified 3-Card AI-Curated Roundtable Grid */}
                    <div className="tv-builder-grid">
                      {(matchLoading ? [primaryLegendForIdea, 1, 2] : curatedRoundtable).map(
                        (item, idx) => {
                          if (typeof item === 'number') {
                            return (
                              <div key={idx} className="tv-builder-card is-loading">
                                <div className="tv-skeleton-line" />
                                <div className="tv-skeleton-line short" />
                              </div>
                            );
                          }
                          const person = item;
                          const isLegend = isLegendKey(person.key);
                          const legendObj = LEGEND_BY_KEY[person.key];
                          const roleTag = isLegend
                            ? `AI Legend · ${legendObj?.domain || 'First Principles'}`
                            : idx === 1
                              ? selectedIdea.relLeft
                              : selectedIdea.relRight;
                          return (
                            <article
                              key={person.key}
                              className={`tv-builder-card ${isLegend ? 'is-legend-card' : ''}`}
                            >
                              <div className="tv-builder-top">
                                <div className="tv-builder-avatar">
                                  {person.avatarUrl ? (
                                    <img
                                      src={person.avatarUrl}
                                      alt={person.name}
                                      onError={(e) => {
                                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                                      }}
                                    />
                                  ) : null}
                                  <span>{getInitials(person.name)}</span>
                                </div>
                                <div className="tv-builder-id">
                                  <div className="tv-builder-kicker">{roleTag}</div>
                                  <h3>{person.name}</h3>
                                  <div className="tv-builder-sub">{person.role}</div>
                                </div>
                              </div>

                              <div className="tv-builder-meta-row">
                                <span className="tv-fit-badge">
                                  {isLegend
                                    ? `First-Principles Legend · ${legendObj?.era || 'Live'}`
                                    : `${person.matchPct}% Fit · ${person.passedChecks}/${person.totalChecks}`}
                                </span>
                              </div>

                              <p className="tv-builder-reason">
                                {person.reasons[0] || person.bio}
                              </p>

                              <div className="tv-builder-foot">
                                <button
                                  type="button"
                                  className="tv-btn-primary tv-btn-xs tv-btn-grow"
                                  onClick={() => void startCallSession(selectedIdea, [person])}
                                >
                                  <IconPhone size={12} />
                                  <span>Call</span>
                                </button>
                                {!isLegend && (
                                  <button
                                    type="button"
                                    className="tv-btn-ghost tv-btn-xs"
                                    onClick={() => void handleSimulateCall(person)}
                                    title={`Have ${person.name} ring you via SSE`}
                                  >
                                    <IconBell size={12} />
                                    <span>Ring</span>
                                  </button>
                                )}
                              </div>
                            </article>
                          );
                        },
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================= STATE 3: CALL (Live Voice Gravity Soundstage) ================= */}
            {screenState === 'call' && selectedIdea && (
              <div className="tv-stage tv-stage-call">
                <div className="tv-stage-nav">
                  <div className="tv-call-left-meta">
                    <span className="tv-dot-live" />
                    <strong>{selectedIdea.title}</strong>
                    <span className="tv-call-timer">{formatElapsed(callElapsedSec)}</span>
                  </div>

                  <div className="tv-call-right-meta">
                    {/* Independent Mic Hardware Toggle (Mic On / Mic Off) */}
                    <button
                      type="button"
                      className={`tv-hw-toggle ${micListening ? 'is-mic-on' : 'is-off'}`}
                      onClick={handleToggleMic}
                      title={
                        micListening
                          ? 'Microphone On — click to stop listening'
                          : 'Microphone Off — click or hold Space to speak'
                      }
                    >
                      {micListening ? <span className="tv-dot-live" /> : null}
                      {micListening ? <IconMic size={13} /> : <IconMicOff size={13} />}
                      <span>{micListening ? 'Mic On' : 'Mic Off'}</span>
                    </button>

                    {/* Independent Speaker Hardware Toggle (Sound On / Muted) */}
                    <button
                      type="button"
                      className={`tv-hw-toggle ${voiceLive ? 'is-sound-on' : 'is-off'}`}
                      onClick={() => {
                        const next = !voiceLive;
                        voiceEngine.setEnabled(next);
                        showToast(next ? 'Sound On — natural voices active' : 'Muted');
                      }}
                      title={voiceLive ? 'Mute room voices immediately' : 'Unmute room voices'}
                    >
                      {voiceLive ? <span className="tv-dot-live" /> : null}
                      {voiceLive ? <IconVolume size={13} /> : <IconVolumeMute size={13} />}
                      <span>{voiceLive ? 'Sound On' : 'Muted'}</span>
                    </button>

                    <button
                      type="button"
                      className="tv-e2ee-badge"
                      onClick={() => setActiveModal('nostr')}
                      title="Inspect AES-256-GCM Ciphertext Stream"
                    >
                      <IconLock size={12} />
                      <span>E2EE · {sealedCount}</span>
                    </button>

                    <button
                      type="button"
                      className={`tv-btn-ghost tv-btn-sm ${transcriptOpen ? 'is-pressed' : ''}`}
                      onClick={() => setTranscriptOpen((open) => !open)}
                      title="Toggle full encrypted transcript"
                    >
                      <IconTranscript size={13} />
                      <span>Transcript</span>
                      <span className="tv-pill-count">{callMessages.length}</span>
                    </button>

                    <button
                      type="button"
                      className="tv-btn-danger"
                      onClick={() => void handleEndAndSaveCall()}
                    >
                      <IconPhoneOff size={13} />
                      <span>End &amp; Save</span>
                    </button>
                  </div>
                </div>

                {/* Gravity Soundstage Main Body */}
                <div className={`tv-soundstage ${transcriptOpen ? 'has-transcript' : ''}`}>
                  {/* Continuous Multi-Channel Outreach Progress Capsule */}
                  {renderOutreachCapsule('call')}

                  <div className="tv-gravity-arena">
                    <div
                      className="tv-gravity-orbit tv-gravity-orbit-outer"
                      aria-hidden="true"
                    />
                    <div className="tv-gravity-orbit tv-gravity-orbit-mid" aria-hidden="true" />

                    {/* Left Orbit Guest / 1:1 AI Twin (Clickable -> My Twin Center) */}
                    <div className="tv-orbit-side tv-orbit-left">
                      <button
                        type="button"
                        className={`tv-orbit-guest tv-orbit-guest-btn ${speakingSpeaker === twinName ? 'is-speaking' : ''}`}
                        onClick={() => openTwinCenter('profile')}
                        title="View My Twin · Trust Passport & Permissions"
                      >
                        <div className="tv-orbit-avatar tv-guest-twin">
                          <span>{twinName.slice(0, 2).toUpperCase()}</span>
                          {speakingSpeaker === twinName && <i className="tv-voice-pulse" />}
                        </div>
                        <div className="tv-orbit-name">{twinName}</div>
                        <div className="tv-orbit-role">1:1 AI Twin</div>
                      </button>
                    </div>

                    {/* Center 104px Ink Fluid Particle Orb */}
                    <div className="tv-orbit-center">
                      <ParticleOrb
                        size={104}
                        speaking={Boolean(speakingSpeaker || micListening)}
                        label={`${twinName} Encrypted Voice Core`}
                      />
                    </div>

                    {/* Right Orbit Guests (Real Round-Avatar Pulses or Legends) */}
                    <div className="tv-orbit-side tv-orbit-right">
                      {callParticipants.length > 0 ? (
                        callParticipants.map((p) => (
                          <div
                            key={p.key}
                            className={`tv-orbit-guest ${speakingSpeaker === p.name ? 'is-speaking' : ''}`}
                          >
                            <div className="tv-orbit-avatar">
                              {p.avatarUrl ? (
                                <img
                                  src={p.avatarUrl}
                                  alt={p.name}
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                              ) : null}
                              <span>{getInitials(p.name)}</span>
                              {speakingSpeaker === p.name && <i className="tv-voice-pulse" />}
                            </div>
                            <div className="tv-orbit-name">{firstNameOf(p.name)}</div>
                            <div className="tv-orbit-role">{p.org}</div>
                          </div>
                        ))
                      ) : (
                        <div className="tv-orbit-guest">
                          <div className="tv-orbit-avatar tv-orbit-you">
                            <span>YOU</span>
                          </div>
                          <div className="tv-orbit-name">You</div>
                          <div className="tv-orbit-role">Host</div>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Centerpiece Live Caption OR Expanded Full Encrypted Transcript */}
                  {!transcriptOpen ? (
                    <div className="tv-live-caption" aria-live="polite">
                      {latestMessage ? (
                        <>
                          <div className="tv-live-caption-meta">
                            {speakingSpeaker && (
                              <span className="tv-speaking-pill">
                                <span className="tv-dot-live" />
                                <span>Speaking · {speakingSpeaker}</span>
                              </span>
                            )}
                            <strong>{latestMessage.senderName}</strong>
                            <span>·</span>
                            <span>{latestMessage.senderRole}</span>
                            <span className="tv-live-caption-seal">
                              <IconLock size={10} />
                              {latestMessage.backendVerified ? 'Verified' : 'AES-256-GCM'}
                            </span>
                          </div>
                          <p className="tv-live-caption-text">“{latestMessage.text}”</p>
                        </>
                      ) : (
                        <p className="tv-live-caption-text is-idle">
                          Opening live voice roundtable…
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="tv-call-feed" ref={chatScrollRef}>
                      {callMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`tv-msg ${msg.isUser ? 'is-user' : 'is-peer'}`}
                        >
                          <div className="tv-msg-meta">
                            <strong>{msg.senderName}</strong>
                            <span>{msg.senderRole}</span>
                            <span className="tv-msg-time">{msg.timestamp}</span>
                            <span className="tv-msg-seal">
                              <IconLock size={10} />
                              {msg.backendVerified ? 'Backend Verified ✓' : 'AES-256-GCM Sealed'}
                            </span>
                          </div>
                          <p>{msg.text}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3 Crisp Porcelain Capsule Quick Prompts */}
                <div className="tv-call-prompts">
                  {[
                    'Draft our 48-hour first milestone',
                    'What is the single biggest technical risk?',
                    'Split ownership across the room',
                  ].map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="tv-prompt-chip"
                      onClick={() => void handleSendCallMessage(undefined, prompt)}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                {/* Voice / Text Composer */}
                <form className="tv-call-composer" onSubmit={(e) => void handleSendCallMessage(e)}>
                  <button
                    type="button"
                    className={`tv-mic-btn ${micListening ? 'is-live' : ''}`}
                    onClick={handleToggleMic}
                    title={
                      micListening
                        ? 'Mic On — click to stop listening'
                        : 'Mic Off — click or hold Space to speak'
                    }
                  >
                    {micListening ? <IconMic size={15} /> : <IconMicOff size={15} />}
                  </button>
                  <input
                    type="text"
                    className="tv-composer-input"
                    placeholder={
                      micListening
                        ? 'Listening to your voice… speak naturally'
                        : 'Click Mic, hold Space, or type — automatically seals & trains your Twin…'
                    }
                    value={callInput}
                    onChange={(e) => setCallInput(e.target.value)}
                  />
                  <button type="submit" className="tv-btn-primary">
                    <IconSend size={13} />
                    <span>Seal &amp; Send</span>
                  </button>
                </form>
              </div>
            )}
          </section>

          {/* ---------------- RIGHT 74px ULTRA-SLIM CIRCULAR AVATAR RAIL ---------------- */}
          <aside className="tv-rail" aria-label="Verified Builders Rail">
            {/* Top Search 2,181 Builders Round Button */}
            <button
              type="button"
              className="tv-rail-action"
              onClick={() => setActiveModal('directory')}
              title={`Search ${corpusCount.toLocaleString()} Verified Builders`}
              aria-label={`Search ${corpusCount.toLocaleString()} Builders`}
            >
              <IconSearch size={15} />
              <span className="tv-rail-count">
                {corpusCount >= 1000 ? `${(corpusCount / 1000).toFixed(1)}k` : corpusCount}
              </span>
            </button>

            {/* Golden 7 Circular 46px Avatars: 5 Legendary Minds + 2 Featured Real Founders */}
            <div className="tv-rail-avatars">
              {railRoster.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  className={`tv-rail-avatar-btn ${item.isLegend ? 'is-legend-avatar' : ''}`}
                  onPointerDown={(e) => startRailAvatarPointerDown(item, e)}
                  onClick={() => {
                    if (suppressAvatarClickRef.current) {
                      suppressAvatarClickRef.current = false;
                      return;
                    }
                    void startCallSession(selectedIdea, [item.person]);
                  }}
                  aria-label={`Call ${item.name} (${item.subtitle})`}
                >
                  <span className="tv-rail-avatar-img">
                    <img
                      src={item.avatarUrl}
                      alt={item.name}
                      draggable={false}
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                    <span className="tv-rail-initials">{item.initials}</span>
                  </span>
                  <i
                    className={`tv-rail-dot ${item.isLegend ? 'is-legend-dot' : ''}`}
                    aria-hidden="true"
                  />
                  <span className="tv-rail-tooltip" role="tooltip">
                    <strong>{item.name}</strong>
                    <span>{item.subtitle}</span>
                  </span>
                </button>
              ))}
            </div>

            {/* Bottom Mystery Box Blind-Ring Round Button */}
            <button
              type="button"
              className="tv-rail-action tv-rail-dice"
              onClick={() => void handleSimulateCall()}
              title="Mystery Call · Random verified builder rings you"
              aria-label="Mystery Call"
            >
              <IconDice size={15.5} />
            </button>
          </aside>
        </div>
      </div>

      {/* Studio Modals */}
      <StudioModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        activeRoomId={activeRoomId}
        twinName={twinName}
        userEmail={journeyProfile.email}
        accountId={journeyProfile.accountId}
        sealedCount={sealedCount}
        onRenameTwin={handleRenameTwin}
        onSignOutSetup={handleSignOutSetup}
        initialSourcesTab={sourcesModalTab}
        trainingEntries={trainingEntries}
        scopes={scopes}
        onToggleScope={handleToggleScope}
        corpusCount={corpusCount}
        apiConnected={apiConnected}
        onPullPersonIntoCall={(person) => void startCallSession(selectedIdea, [person])}
        onToast={showToast}
      />

      {/* Minimalist Obsidian Pill Toast */}
      {toast && (
        <div className="tv-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
};

export default TvClientApp;
