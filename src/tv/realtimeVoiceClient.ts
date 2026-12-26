/**
 * realtimeVoiceClient.ts — Real Full-Duplex Low-Latency OpenAI Realtime API WebRTC Voice
 *
 * Connects directly via WebRTC (`RTCPeerConnection` + `oai-events` data channel) to:
 *   https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview-2024-12-17
 *
 * Ephemeral key acquisition:
 *   1. Backend `POST /api/v1/voice/realtime-session` when loka-platform is online
 *   2. Direct `POST https://api.openai.com/v1/realtime/sessions` when user configured an OpenAI key in Models
 *   3. Honest `OPENAI_KEY_REQUIRED` error when no OpenAI key is available (zero fake audio!)
 */

import { fetchUpstreamAgentSkill } from '../api/agentRuntime';
import { readByokConfig, requestRealtimeSession } from '../api/platform';

export type RealtimeVoiceState =
  | 'idle'
  | 'connecting'
  | 'live'
  | 'error';

export interface RealtimeVoiceCallbacks {
  onStateChange?: (state: RealtimeVoiceState, detail?: string) => void;
  onUserTranscript?: (text: string) => void;
  onAssistantDelta?: (delta: string, accumulated: string) => void;
  onAssistantDone?: (text: string) => void;
  onSpeakingChange?: (who: 'user' | 'assistant' | null) => void;
}

export interface StartRealtimeOptions {
  speakerName: string;
  speakerRole?: string;
  speakerBio?: string;
  upstreamSkillUrl?: string;
  topic?: string;
  voice?: string;
  model?: string;
  callbacks?: RealtimeVoiceCallbacks;
}

const DEFAULT_REALTIME_MODEL = 'gpt-4o-realtime-preview-2024-12-17';

export class RealtimeVoiceSession {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudio: HTMLAudioElement | null = null;
  private state: RealtimeVoiceState = 'idle';
  private callbacks: RealtimeVoiceCallbacks = {};
  private currentAssistantBuf = '';
  private speakerName = 'Agent';
  private muted = false;
  private speakerMuted = false;
  private connectEpoch = 0;

  getState(): RealtimeVoiceState {
    return this.state;
  }

  getSpeakerName(): string {
    return this.speakerName;
  }

  private emitState(next: RealtimeVoiceState, detail?: string) {
    this.state = next;
    this.callbacks.onStateChange?.(next, detail);
  }

  private async mintEphemeralKey(
    model: string,
    voice: string,
    instructions: string,
  ): Promise<{ ok: boolean; ephemeralKey?: string; code?: string; detail?: string }> {
    const byok = readByokConfig();
    const openAiKey = byok.provider === 'openai' && byok.apiKey.trim() ? byok.apiKey.trim() : '';

    // 1. Try backend POST /api/v1/voice/realtime-session first
    const backendRes = await requestRealtimeSession({
      model,
      voice,
      instructions,
      apiKey: openAiKey || undefined,
    });
    if (backendRes.ok && backendRes.ephemeralKey) {
      return { ok: true, ephemeralKey: backendRes.ephemeralKey };
    }

    // 2. Standalone direct OpenAI session minting when user configured an OpenAI key
    if (!openAiKey) {
      return {
        ok: false,
        code: 'OPENAI_KEY_REQUIRED',
        detail:
          'Realtime WebRTC Voice requires an OpenAI API key — open Models to add one (Standard Mic + TTS works with any provider).',
      };
    }

    try {
      const base = (byok.baseUrl || 'https://api.openai.com/v1').trim().replace(/\/+$/, '');
      const res = await fetch(`${base}/realtime/sessions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openAiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          voice,
        }),
      });
      const text = await res.text();
      if (!res.ok) {
        return {
          ok: false,
          code: 'OPENAI_REALTIME_ERROR',
          detail: `OpenAI Realtime session failed (HTTP ${res.status}): ${text.slice(0, 180)}`,
        };
      }
      const data = JSON.parse(text) as { client_secret?: { value?: string } };
      const key = data.client_secret?.value;
      if (!key) {
        return {
          ok: false,
          code: 'OPENAI_REALTIME_ERROR',
          detail: 'OpenAI did not return a realtime client_secret.',
        };
      }
      return { ok: true, ephemeralKey: key };
    } catch (err) {
      return {
        ok: false,
        code: 'OPENAI_REALTIME_NETWORK',
        detail: err instanceof Error ? err.message : 'Network error creating Realtime session.',
      };
    }
  }

  async start(opts: StartRealtimeOptions): Promise<{ ok: boolean; code?: string; detail?: string }> {
    this.disconnect();
    const epoch = ++this.connectEpoch;
    this.callbacks = opts.callbacks || {};
    this.speakerName = opts.speakerName;
    this.currentAssistantBuf = '';
    this.muted = false;
    this.speakerMuted = false;

    const model = opts.model || DEFAULT_REALTIME_MODEL;
    const voice = opts.voice || 'alloy';

    this.emitState('connecting', `Connecting Realtime WebRTC (${opts.speakerName})…`);

    // Load real upstream GitHub SKILL.md / AGENT.md instructions if bound; fall back cleanly to bio+topic if fetch fails!
    let instructions = `You are ${opts.speakerName}${opts.speakerRole ? ` (${opts.speakerRole})` : ''} speaking live in a voice roundtable on LokaChat.`;
    let skillInjected = false;
    if (opts.upstreamSkillUrl) {
      const fetched = await fetchUpstreamAgentSkill(opts.upstreamSkillUrl);
      if (this.connectEpoch !== epoch) {
        return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
      }
      if (fetched.ok && fetched.systemPrompt) {
        instructions = `${fetched.systemPrompt}\n\n--- LIVE VOICE ROUNDTABLE ---\nCurrent topic: "${opts.topic || 'Live Discussion'}". Speak naturally and concisely as in a live voice conversation.`;
        skillInjected = true;
      }
    }
    if (!skillInjected) {
      if (opts.speakerBio) {
        instructions += `\n\nBackground: ${opts.speakerBio}`;
      }
      instructions += `\nCurrent topic: "${opts.topic || 'Live Discussion'}". Speak naturally and concisely.`;
    }

    // Step 1: Mint ephemeral key
    const keyRes = await this.mintEphemeralKey(model, voice, instructions);
    if (this.connectEpoch !== epoch) {
      return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
    }
    if (!keyRes.ok || !keyRes.ephemeralKey) {
      this.emitState('error', keyRes.detail);
      return { ok: false, code: keyRes.code, detail: keyRes.detail };
    }

    // Step 2: Acquire microphone stream
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg = 'Browser microphone API (getUserMedia) is unavailable.';
      this.emitState('error', msg);
      return { ok: false, code: 'MIC_UNAVAILABLE', detail: msg };
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (this.connectEpoch !== epoch) {
        for (const t of stream.getTracks()) {
          try {
            t.stop();
          } catch {
            // ignore
          }
        }
        return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
      }
      this.localStream = stream;

      const pc = new RTCPeerConnection();
      this.pc = pc;

      const audioEl = document.createElement('audio');
      audioEl.autoplay = true;
      audioEl.muted = this.speakerMuted;
      this.remoteAudio = audioEl;

      pc.ontrack = (ev) => {
        if (this.connectEpoch !== epoch) return;
        const [remoteStream] = ev.streams;
        if (remoteStream && this.remoteAudio) {
          this.remoteAudio.srcObject = remoteStream;
          void this.remoteAudio.play().catch(() => {});
        }
      };

      for (const track of stream.getAudioTracks()) {
        track.enabled = !this.muted;
        pc.addTrack(track, stream);
      }

      const dc = pc.createDataChannel('oai-events');
      this.dc = dc;

      dc.onopen = () => {
        if (this.connectEpoch !== epoch) return;
        // Inject REAL loaded upstream SKILL.md instructions + enable Whisper input transcription
        const updatePayload = {
          type: 'session.update',
          session: {
            instructions,
            voice,
            input_audio_transcription: { model: 'whisper-1' },
            turn_detection: {
              type: 'server_vad',
              threshold: 0.5,
              prefix_padding_ms: 300,
              silence_duration_ms: 550,
            },
          },
        };
        try {
          dc.send(JSON.stringify(updatePayload));
        } catch {
          // ignore send errors on immediate close
        }
        this.emitState('live', `Realtime Live · WebRTC (${opts.speakerName})`);
      };

      dc.onmessage = (ev) => {
        if (this.connectEpoch !== epoch) return;
        this.handleServerEvent(String(ev.data || ''));
      };

      dc.onerror = () => {
        if (this.connectEpoch !== epoch) return;
        this.emitState('error', 'Realtime WebRTC data channel error.');
      };

      dc.onclose = () => {
        if (this.connectEpoch !== epoch) return;
        if (this.state === 'live') {
          this.emitState('idle');
        }
      };

      pc.onconnectionstatechange = () => {
        if (this.connectEpoch !== epoch) return;
        if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
          this.emitState('error', `WebRTC connection ${pc.connectionState}.`);
        }
      };

      // Step 3: Exchange SDP offer/answer with OpenAI Realtime WebRTC endpoint
      const offer = await pc.createOffer();
      if (this.connectEpoch !== epoch) {
        this.disconnect();
        return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
      }
      await pc.setLocalDescription(offer);
      if (this.connectEpoch !== epoch) {
        this.disconnect();
        return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
      }

      const sdpRes = await fetch(
        `https://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${keyRes.ephemeralKey}`,
            'Content-Type': 'application/sdp',
          },
          body: offer.sdp || '',
        },
      );
      if (this.connectEpoch !== epoch) {
        this.disconnect();
        return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
      }

      if (!sdpRes.ok) {
        const errTxt = await sdpRes.text().catch(() => '');
        const msg = `Realtime SDP exchange failed (HTTP ${sdpRes.status}): ${errTxt.slice(0, 160)}`;
        this.disconnect();
        this.emitState('error', msg);
        return { ok: false, code: 'SDP_FAILED', detail: msg };
      }

      const answerSdp = await sdpRes.text();
      if (this.connectEpoch !== epoch) {
        this.disconnect();
        return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
      }
      await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

      return { ok: true };
    } catch (err) {
      if (this.connectEpoch !== epoch) {
        this.disconnect();
        return { ok: false, code: 'CANCELLED', detail: 'Realtime connection cancelled.' };
      }
      const msg =
        err instanceof DOMException && err.name === 'NotAllowedError'
          ? 'Microphone permission denied — allow mic access to use Realtime WebRTC Voice.'
          : err instanceof Error
            ? err.message
            : 'Could not initialize Realtime WebRTC session.';
      this.disconnect();
      this.emitState('error', msg);
      return { ok: false, code: 'WEBRTC_INIT_ERROR', detail: msg };
    }
  }

  private handleServerEvent(raw: string) {
    if (!raw) return;
    let evt: Record<string, unknown>;
    try {
      evt = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return;
    }

    const type = String(evt.type || '');

    if (type === 'input_audio_buffer.speech_started') {
      this.callbacks.onSpeakingChange?.('user');
    } else if (type === 'input_audio_buffer.speech_stopped') {
      this.callbacks.onSpeakingChange?.(null);
    } else if (type === 'conversation.item.input_audio_transcription.completed') {
      const transcript = typeof evt.transcript === 'string' ? evt.transcript.trim() : '';
      if (transcript) {
        this.callbacks.onUserTranscript?.(transcript);
      }
    } else if (type === 'response.audio_transcript.delta') {
      const delta = typeof evt.delta === 'string' ? evt.delta : '';
      if (delta) {
        this.currentAssistantBuf += delta;
        this.callbacks.onSpeakingChange?.('assistant');
        this.callbacks.onAssistantDelta?.(delta, this.currentAssistantBuf);
      }
    } else if (type === 'response.audio_transcript.done') {
      const finalText =
        typeof evt.transcript === 'string' && evt.transcript.trim()
          ? evt.transcript.trim()
          : this.currentAssistantBuf.trim();
      this.currentAssistantBuf = '';
      this.callbacks.onSpeakingChange?.(null);
      if (finalText) {
        this.callbacks.onAssistantDone?.(finalText);
      }
    } else if (type === 'response.done') {
      this.callbacks.onSpeakingChange?.(null);
    } else if (type === 'error') {
      const errObj = evt.error as Record<string, unknown> | undefined;
      const msg = typeof errObj?.message === 'string' ? errObj.message : 'Realtime API error';
      this.emitState('error', msg);
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !muted;
      }
    }
  }

  setSpeakerMuted(muted: boolean) {
    this.speakerMuted = muted;
    if (this.remoteAudio) {
      this.remoteAudio.muted = muted;
    }
  }

  disconnect() {
    this.connectEpoch += 1;
    if (this.dc) {
      try {
        this.dc.close();
      } catch {
        // ignore
      }
      this.dc = null;
    }
    if (this.pc) {
      try {
        this.pc.close();
      } catch {
        // ignore
      }
      this.pc = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      this.localStream = null;
    }
    if (this.remoteAudio) {
      try {
        this.remoteAudio.pause();
        this.remoteAudio.srcObject = null;
      } catch {
        // ignore
      }
      this.remoteAudio = null;
    }
    this.currentAssistantBuf = '';
    this.callbacks.onSpeakingChange?.(null);
    if (this.state !== 'idle') {
      this.state = 'idle';
      this.callbacks.onStateChange?.('idle');
    }
  }
}

export const realtimeVoiceClient = new RealtimeVoiceSession();
