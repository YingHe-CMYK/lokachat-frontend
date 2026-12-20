import React, { useEffect, useRef, useState } from "react";
import { LangSwitch, tr, useLang } from "../i18n";
import { fetchPublicGuestRoom, postPublicGuestMessage, type ScoutRoom } from "./scoutApi";
import "./scout.css";

function LokaLogo() {
  return (
    <span className="scout-brand" onClick={() => { window.location.hash = ""; window.location.reload(); }}>
      <svg width="24" height="24" viewBox="0 0 26 26" fill="none" stroke="#234766" strokeWidth="3">
        <path d="M3 3v10q0 10 10 10h10M10 3v10q0 3 3 3h10M17 3v6h6" />
      </svg>
      <span>LokaChat</span>
    </span>
  );
}

export default function ScoutGuestRoom({ roomId, token }: { roomId: string; token: string }) {
  useLang();
  const [room, setRoom] = useState<ScoutRoom | null>(null);
  const [guestName, setGuestName] = useState("");
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const r = await fetchPublicGuestRoom(roomId, token);
        if (!active) return;
        setRoom(r);
        setGuestName((prev) => prev || r.guest_name || r.contact_name || "");
        setError("");
      } catch {
        if (active) setError(tr("这个邀请链接无效或已过期。", "This private invitation link is invalid or has expired."));
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    const timer = window.setInterval(() => void load(), 5000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [roomId, token]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [room?.messages.length]);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    setError("");
    try {
      const updated = await postPublicGuestMessage(roomId, token, text, guestName.trim());
      setRoom(updated);
      setDraft("");
    } catch {
      setError(tr("发送失败，请稍后重试。", "Could not send message. Please try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="scout-root">
      <header className="scout-header">
        <LokaLogo />
        <div className="scout-header-actions">
          <LangSwitch className="scout-pill-btn" />
        </div>
      </header>

      <main className="scout-main">
        <div className="scout-guest-card">
          <div className="scout-chat-head">
            <div className="scout-avatar">{room?.initials || "LC"}</div>
            <div>
              <h2>{room ? room.contact_name : tr("私密邀请对话", "Private invitation")}</h2>
              <small style={{ color: "#516982", fontSize: 12.5 }}>
                {tr("免注册受邀对话 · 7 天无活动自动过期", "No sign-up needed · Expires after 7 days of inactivity")}
              </small>
            </div>
          </div>

          {loading ? (
            <div style={{ padding: 28, display: "flex", alignItems: "center", gap: 10, color: "#516982" }}>
              <span className="scout-spinner" />
              <span>{tr("正在打开私密邀请…", "Opening private invitation…")}</span>
            </div>
          ) : error && !room ? (
            <div style={{ padding: 28, color: "#8c3944" }}>
              <p>{error}</p>
            </div>
          ) : room ? (
            <>
              <div className="scout-chat-notice">
                <b>{tr("你已通过一次性私密邀请加入对话", "You joined via a private invitation")}</b>
                <p style={{ marginTop: 4 }}>
                  {tr(
                    "你可以直接在此回复对方，无需注册账号。对话仅对双方可见。",
                    "Reply directly below — no account required. Messages are visible only to you and the sender.",
                  )}
                </p>
              </div>

              <div ref={logRef} className="scout-chat-log">
                {room.messages.map((m) => {
                  const isMine = m.sender === "guest";
                  const time = new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
                  return (
                    <div key={m.msg_id} className={`scout-chat-line${isMine ? " mine" : ""}`}>
                      <div className="scout-chat-bubble">{m.body}</div>
                      <small>
                        {isMine ? (guestName || tr("你", "You")) : (m.sender_name || tr("发起人", "Sender"))} · {time}
                      </small>
                    </div>
                  );
                })}
              </div>

              {error && <p style={{ padding: "4px 18px", color: "#8c3944", fontSize: 12.5 }}>{error}</p>}

              <form onSubmit={(e) => void send(e)}>
                <div style={{ padding: "8px 16px 0" }}>
                  <input
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder={tr("你的显示名称（可选）", "Your display name (optional)")}
                    style={{
                      width: "100%",
                      padding: "7px 11px",
                      borderRadius: 11,
                      border: "1px solid #d4e0ec",
                      background: "#ffffff",
                      fontSize: 13,
                    }}
                  />
                </div>
                <div className="scout-chat-composer">
                  <textarea
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        void send(e);
                      }
                    }}
                    placeholder={tr("输入你的回复…", "Write a reply…")}
                  />
                  <button type="submit" className="scout-submit" disabled={sending || !draft.trim()}>
                    {sending ? tr("发送中…", "Sending…") : tr("发送", "Send")}
                  </button>
                </div>
              </form>

              <div className="scout-chat-foot">
                <span>{tr("7 天无新消息将自动过期", "Expires after 7 days of inactivity")}</span>
              </div>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
