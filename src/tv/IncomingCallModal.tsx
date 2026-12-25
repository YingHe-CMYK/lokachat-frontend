import React, { useEffect, useState } from 'react';
import type { IncomingCallPayload } from '../api/platform';
import { ringtoneEngine } from './ringtone';
import { IconPhone, IconPhoneOff, IconVolume, IconVolumeMute } from './Icons';

interface IncomingCallModalProps {
  call: IncomingCallPayload | null;
  onAccept: (call: IncomingCallPayload) => void;
  onDecline: (call: IncomingCallPayload) => void;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'LC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export const IncomingCallModal: React.FC<IncomingCallModalProps> = ({
  call,
  onAccept,
  onDecline,
}) => {
  const [audioState, setAudioState] = useState({
    ringing: false,
    muted: ringtoneEngine.isMuted(),
    autoplayBlocked: false,
  });
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [call?.callId, call?.callerAvatar]);

  useEffect(() => {
    const unsub = ringtoneEngine.subscribe(setAudioState);
    return unsub;
  }, []);

  useEffect(() => {
    if (call) {
      ringtoneEngine.startRingtone();
    } else {
      ringtoneEngine.stopRingtone();
    }
    return () => {
      ringtoneEngine.stopRingtone();
    };
  }, [call?.callId]);

  if (!call) return null;

  const toggleMute = () => {
    if (audioState.autoplayBlocked) {
      void ringtoneEngine.unlockAndResume();
      return;
    }
    ringtoneEngine.setMuted(!audioState.muted);
  };

  return (
    <div className="tv-island-backdrop" role="dialog" aria-modal="false" aria-label="Incoming encrypted voice call">
      <div className="tv-island-pill">
        <div className="tv-island-left">
          <div className="tv-island-avatar-wrap">
            <span className="tv-island-wave tv-island-wave-1" />
            <span className="tv-island-wave tv-island-wave-2" />
            <div className="tv-island-avatar">
              {call.callerAvatar && !imgFailed ? (
                <img
                  src={call.callerAvatar}
                  alt={call.callerName}
                  onError={() => setImgFailed(true)}
                />
              ) : (
                <span>{getInitials(call.callerName)}</span>
              )}
            </div>
          </div>

          <div className="tv-island-meta">
            <div className="tv-island-eyebrow">
              <span className="tv-dot-live" />
              <span>INCOMING CALL · NOSTR E2EE</span>
              {audioState.autoplayBlocked && (
                <button
                  type="button"
                  className="tv-island-unmute-hint"
                  onClick={() => void ringtoneEngine.unlockAndResume()}
                >
                  Tap for audio
                </button>
              )}
            </div>
            <div className="tv-island-caller">
              <strong>{call.callerName}</strong>
              <span className="tv-island-org">{call.callerOrg}</span>
            </div>
            <div className="tv-island-topic" title={call.ideaTitle}>
              Pulling you into: <span>{call.ideaTitle}</span>
            </div>
          </div>
        </div>

        <div className="tv-island-actions">
          <button
            type="button"
            className="tv-island-icon-btn"
            onClick={toggleMute}
            title={audioState.muted || audioState.autoplayBlocked ? 'Unmute ringtone' : 'Mute ringtone'}
            aria-label={audioState.muted ? 'Unmute ringtone' : 'Mute ringtone'}
          >
            {audioState.muted || audioState.autoplayBlocked ? (
              <IconVolumeMute size={15} />
            ) : (
              <IconVolume size={15} />
            )}
          </button>

          <button
            type="button"
            className="tv-island-btn tv-island-decline"
            onClick={() => {
              ringtoneEngine.playDeclineTone();
              onDecline(call);
            }}
          >
            <IconPhoneOff size={14} />
            <span>Decline</span>
          </button>

          <button
            type="button"
            className="tv-island-btn tv-island-accept"
            onClick={() => {
              ringtoneEngine.playAcceptChime();
              onAccept(call);
            }}
          >
            <IconPhone size={14} />
            <span>Accept</span>
          </button>
        </div>
      </div>
    </div>
  );
};
