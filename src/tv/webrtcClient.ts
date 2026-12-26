/**
 * webrtcClient.ts — Real RTCPeerConnection audio signaling client over loka-platform SQLite + SSE
 * Uses public STUN (stun:stun.l.google.com:19302) + getUserMedia({ audio: true }) +
 * POST /api/v1/calls/{id}/signal + GET /api/v1/calls/{id}/signals + SSE `call.signal`.
 */

import {
  fetchCallSignals,
  sendCallSignal,
  type CallSignalPayload,
} from '../api/platform';

export type WebRtcConnectionState =
  | 'idle'
  | 'requesting_mic'
  | 'mic_permission_needed'
  | 'signaling'
  | 'audio_connected'
  | 'disconnected';

type StateListener = (state: WebRtcConnectionState, detail?: string) => void;

const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
];

class LokaWebRtcClient {
  private pc: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteAudioEl: HTMLAudioElement | null = null;
  private callId: string | null = null;
  private senderId = 'me';
  private targetId = '';
  private seenSignalIds = new Set<string>();
  private state: WebRtcConnectionState = 'idle';
  private detail = '';
  private listeners = new Set<StateListener>();

  public subscribe(listener: StateListener): () => void {
    this.listeners.add(listener);
    listener(this.state, this.detail);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private setState(next: WebRtcConnectionState, detail = '') {
    this.state = next;
    this.detail = detail;
    this.listeners.forEach((fn) => {
      try {
        fn(next, detail);
      } catch {
        // ignore
      }
    });
  }

  public getState(): { state: WebRtcConnectionState; detail: string } {
    return { state: this.state, detail: this.detail };
  }

  public async startCall(opts: {
    callId: string;
    senderId: string;
    targetId?: string;
    initiator?: boolean;
  }): Promise<void> {
    this.close();
    this.callId = opts.callId;
    this.senderId = opts.senderId || 'me';
    this.targetId = opts.targetId || '';
    this.seenSignalIds.clear();

    if (typeof window === 'undefined' || typeof RTCPeerConnection === 'undefined') {
      this.setState('disconnected', 'WebRTC unsupported in this browser');
      return;
    }

    this.setState('requesting_mic', 'Requesting microphone access');

    // Request real microphone access honestly
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        this.localStream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      } catch {
        this.setState('mic_permission_needed', 'Microphone permission denied or unavailable');
        return;
      }
    } else {
      this.setState('mic_permission_needed', 'Browser microphone API unavailable');
      return;
    }

    const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc = pc;

    for (const track of this.localStream.getTracks()) {
      pc.addTrack(track, this.localStream);
    }

    pc.ontrack = (ev) => {
      const [stream] = ev.streams;
      if (!stream) return;
      if (!this.remoteAudioEl) {
        this.remoteAudioEl = document.createElement('audio');
        this.remoteAudioEl.autoplay = true;
      }
      this.remoteAudioEl.srcObject = stream;
      void this.remoteAudioEl.play().catch(() => {});
      this.setState('audio_connected', 'Live WebRTC audio stream active');
    };

    pc.onicecandidate = (ev) => {
      if (ev.candidate && this.callId) {
        void sendCallSignal(this.callId, {
          sender_id: this.senderId,
          target_id: this.targetId || undefined,
          signal_type: 'ice',
          payload: ev.candidate.toJSON() as Record<string, unknown>,
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (!this.pc) return;
      const st = this.pc.connectionState;
      if (st === 'connected') {
        this.setState('audio_connected', 'Peer audio connected');
      } else if (st === 'connecting') {
        this.setState('signaling', 'Exchanging ICE / SDP');
      } else if (st === 'disconnected' || st === 'failed' || st === 'closed') {
        this.setState('disconnected', `Peer ${st}`);
      }
    };

    this.setState('signaling', 'Negotiating SDP over SSE');

    // Replay any signals already queued in SQLite for this call
    const existing = await fetchCallSignals(opts.callId, 0);
    let sawOffer = false;
    if (existing.ok && existing.signals.length > 0) {
      for (const sig of existing.signals) {
        if (sig.sender_id !== this.senderId) {
          if (sig.signal_type === 'offer') sawOffer = true;
          await this.handleRemoteSignal(sig);
        }
      }
    }

    // If no remote offer yet (or we are initiator), create and publish real SDP offer
    if (!sawOffer && (opts.initiator !== false)) {
      try {
        const offer = await pc.createOffer({ offerToReceiveAudio: true });
        await pc.setLocalDescription(offer);
        await sendCallSignal(opts.callId, {
          sender_id: this.senderId,
          target_id: this.targetId || undefined,
          signal_type: 'offer',
          payload: { type: offer.type, sdp: offer.sdp || '' },
        });
      } catch {
        // leave in signaling state
      }
    }
  }

  public async handleRemoteSignal(signal: CallSignalPayload): Promise<void> {
    if (!this.pc || !this.callId || signal.call_id !== this.callId) return;
    if (signal.sender_id === this.senderId) return;
    if (signal.signal_id && this.seenSignalIds.has(signal.signal_id)) return;
    if (signal.signal_id) this.seenSignalIds.add(signal.signal_id);

    try {
      if (signal.signal_type === 'offer') {
        const sdp = String(signal.payload.sdp || '');
        if (!sdp) return;
        await this.pc.setRemoteDescription(new RTCSessionDescription({ type: 'offer', sdp }));
        const answer = await this.pc.createAnswer();
        await this.pc.setLocalDescription(answer);
        await sendCallSignal(this.callId, {
          sender_id: this.senderId,
          target_id: signal.sender_id,
          signal_type: 'answer',
          payload: { type: answer.type, sdp: answer.sdp || '' },
        });
      } else if (signal.signal_type === 'answer') {
        const sdp = String(signal.payload.sdp || '');
        if (!sdp) return;
        if (this.pc.signalingState === 'have-local-offer') {
          await this.pc.setRemoteDescription(new RTCSessionDescription({ type: 'answer', sdp }));
        }
      } else if (signal.signal_type === 'ice') {
        if (signal.payload && typeof signal.payload.candidate === 'string') {
          await this.pc.addIceCandidate(new RTCIceCandidate(signal.payload as RTCIceCandidateInit));
        }
      }
    } catch {
      // ignore malformed/stale candidates
    }
  }

  public close() {
    this.callId = null;
    this.seenSignalIds.clear();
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
    if (this.remoteAudioEl) {
      this.remoteAudioEl.srcObject = null;
    }
    this.setState('idle', '');
  }
}

export const webrtcClient = new LokaWebRtcClient();
