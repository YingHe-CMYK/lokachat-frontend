import React, { useEffect, useMemo, useState } from "react";
import { LangSwitch, tr, useLang } from "../i18n";
import { createScoutApi, type OpenOAuthClientInfo } from "./scoutApi";
import "./scout.css";

export default function ScoutOAuthAuthorize({
  getToken,
}: {
  getToken?: () => Promise<string | null>;
}) {
  useLang();
  const api = useMemo(() => createScoutApi(getToken), [getToken]);
  const params = useMemo(() => new URLSearchParams(window.location.search), []);
  const clientId = params.get("client_id") || "";
  const redirectUri = params.get("redirect_uri") || "";
  const scope = params.get("scope") || "";
  const state = params.get("state") || "";
  const codeChallenge = params.get("code_challenge") || "";

  const [info, setInfo] = useState<OpenOAuthClientInfo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [quickName, setQuickName] = useState("");
  const [quickAbout, setQuickAbout] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    api
      .getOAuthClientInfo(clientId, redirectUri, scope)
      .then((res) => {
        if (!active) return;
        setInfo(res);
        setQuickName(res.twin.display_name || "");
        setQuickAbout(res.twin.about || "");
      })
      .catch((err) => {
        if (!active) return;
        const msg = String((err as Error)?.message || err);
        setError(
          msg === "unknown_client"
            ? tr("未知的应用 client_id，无法授权。", "Unknown OAuth application client_id.")
            : msg === "invalid_redirect_uri"
              ? tr("回调地址 redirect_uri 不在白名单内。", "Redirect URI is not registered for this application.")
              : tr("加载授权信息失败，请检查链接参数。", "Could not load authorization request."),
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, clientId, redirectUri, scope]);

  const handleApprove = async () => {
    if (!info || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await api.approveOAuth({
        client_id: clientId,
        redirect_uri: redirectUri,
        scope,
        state,
        code_challenge: codeChallenge,
        quick_name: quickName.trim(),
        quick_about: quickAbout.trim(),
      });
      window.location.href = res.redirect_url;
    } catch {
      setError(tr("授权签发失败，请重试。", "Authorization failed — please try again."));
      setSubmitting(false);
    }
  };

  const handleDeny = () => {
    if (!redirectUri) {
      window.location.href = "/twin";
      return;
    }
    try {
      const u = new URL(redirectUri);
      u.searchParams.set("error", "access_denied");
      if (state) u.searchParams.set("state", state);
      window.location.href = u.toString();
    } catch {
      window.location.href = "/twin";
    }
  };

  return (
    <div className="scout-root">
      <header className="scout-header">
        <a href="/twin" className="scout-brand" style={{ textDecoration: "none" }}>
          <svg width="24" height="24" viewBox="0 0 26 26" fill="none" stroke="#234766" strokeWidth="3" aria-hidden="true">
            <path d="M3 3v10q0 10 10 10h10M10 3v10q0 3 3 3h10M17 3v6h6" />
          </svg>
          <span>LokaChat</span>
        </a>
        <div className="scout-header-actions">
          <LangSwitch className="scout-pill-btn" />
        </div>
      </header>

      <main className="scout-main" style={{ maxWidth: 520, paddingTop: 42 }}>
        <div
          style={{
            background: "#ffffff",
            borderRadius: 24,
            border: "1px solid #dce6ef",
            boxShadow: "0 20px 60px rgba(33, 52, 74, 0.1)",
            padding: "30px 28px 24px",
          }}
        >
          {loading ? (
            <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, padding: "28px 0", color: "#516982" }}>
              <span className="scout-spinner" />
              <span>{tr("正在核验应用授权请求…", "Verifying authorization request…")}</span>
            </div>
          ) : error && !info ? (
            <div style={{ textAlign: "center", padding: "12px 0" }}>
              <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>{tr("无法完成授权", "Authorization unavailable")}</h2>
              <p style={{ color: "#8c3944", fontSize: 14, marginBottom: 18 }}>{error}</p>
              <a href="/twin" className="scout-pill-btn" style={{ textDecoration: "none" }}>
                {tr("返回 LokaChat", "Back to LokaChat")}
              </a>
            </div>
          ) : info ? (
            <>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, marginBottom: 16 }}>
                <div className="scout-avatar" style={{ width: 48, height: 48, borderRadius: 15, fontSize: 16 }}>
                  LC
                </div>
                <span style={{ color: "#8aa4be", fontSize: 18, letterSpacing: 2 }}>↔</span>
                <div
                  className="scout-avatar"
                  style={{ width: 48, height: 48, borderRadius: 15, fontSize: 15, background: "#234766", color: "#ffffff" }}
                >
                  {info.client.name.slice(0, 2).toUpperCase()}
                </div>
              </div>

              <h1 style={{ fontSize: 22, fontWeight: 600, textAlign: "center", letterSpacing: "-0.025em", marginBottom: 6 }}>
                {tr(`授权「${info.client.name}」接入你的分身`, `Connect your Twin to ${info.client.name}`)}
              </h1>
              <p style={{ fontSize: 13.5, color: "#516982", textAlign: "center", marginBottom: 18 }}>
                {tr(info.client.description_zh, info.client.description_en)}
              </p>

              {/* Requested Scopes */}
              <div
                style={{
                  background: "#f4f8fc",
                  border: "1px solid #dce6ef",
                  borderRadius: 16,
                  padding: "14px 16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 11,
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 600, color: "#376594", textTransform: "uppercase", letterSpacing: "0.04em" }}>
                  {tr("本次申请的权限范围", "Requested permissions")}
                </div>
                {info.scopes.map((sc) => (
                  <div key={sc.id} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                    <span style={{ color: "#047857", fontWeight: 700, marginTop: 1 }}>✓</span>
                    <div>
                      <strong style={{ display: "block", fontSize: 13.5, color: "#21344a" }}>
                        {tr(sc.title_zh, sc.title_en)}
                      </strong>
                      <small style={{ display: "block", fontSize: 12.5, color: "#516982", lineHeight: 1.45, marginTop: 2 }}>
                        {tr(sc.desc_zh, sc.desc_en)}
                      </small>
                    </div>
                  </div>
                ))}
              </div>

              {/* 10-second Quick Setup for newly created blank Twins */}
              {info.twin.is_blank && (
                <div
                  style={{
                    background: "#eef5fc",
                    border: "1px solid #cde0f2",
                    borderRadius: 16,
                    padding: "14px 16px",
                    marginBottom: 16,
                  }}
                >
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: "#21344a", marginBottom: 4 }}>
                    {tr("新分身 10 秒建档（可选，也可直接授权）", "10-second Twin intro (optional)")}
                  </div>
                  <p style={{ fontSize: 12.5, color: "#516982", marginBottom: 10 }}>
                    {tr(
                      `你的分身刚创建。写一句话介绍自己，${info.client.name} 推演时就能更准确地代表你出场。`,
                      `Your Twin is brand new. Add one line so ${info.client.name} can represent you accurately right away.`,
                    )}
                  </p>
                  <input
                    value={quickName}
                    onChange={(e) => setQuickName(e.target.value)}
                    placeholder={tr("你的称呼（如 Ellie）", "Your name (e.g. Ellie)")}
                    style={{
                      width: "100%",
                      padding: "8px 11px",
                      borderRadius: 11,
                      border: "1px solid #d4e0ec",
                      background: "#ffffff",
                      fontSize: 13.5,
                      marginBottom: 8,
                    }}
                  />
                  <textarea
                    value={quickAbout}
                    onChange={(e) => setQuickAbout(e.target.value)}
                    placeholder={tr(
                      "一句话说说你在做什么项目或关注什么方向…",
                      "One sentence on what you’re building or focusing on…",
                    )}
                    style={{
                      width: "100%",
                      minHeight: 62,
                      padding: "8px 11px",
                      borderRadius: 11,
                      border: "1px solid #d4e0ec",
                      background: "#ffffff",
                      fontSize: 13.5,
                      resize: "vertical",
                    }}
                  />
                </div>
              )}

              {error && (
                <p style={{ color: "#8c3944", fontSize: 13, marginBottom: 12, textAlign: "center" }}>{error}</p>
              )}

              <div style={{ display: "flex", gap: 10 }}>
                <button
                  type="button"
                  className="scout-pill-btn"
                  style={{ flex: 1, justifyContent: "center", padding: "11px 16px" }}
                  disabled={submitting}
                  onClick={handleDeny}
                >
                  {tr("拒绝", "Cancel")}
                </button>
                <button
                  type="button"
                  className="scout-submit"
                  style={{ flex: 1.5, padding: "11px 16px" }}
                  disabled={submitting}
                  onClick={() => void handleApprove()}
                >
                  {submitting
                    ? tr("正在授权跳转…", "Authorizing…")
                    : tr("确认授权并继续", "Authorize & continue")}
                </button>
              </div>

              <small style={{ display: "block", textAlign: "center", fontSize: 11.5, color: "#657b90", marginTop: 14 }}>
                {tr(
                  "授权后可随时在 LokaChat 的「个性化 → 已授权外部应用」中一键撤销。",
                  "You can revoke access anytime in LokaChat → Personalize → Authorized apps.",
                )}
              </small>
            </>
          ) : null}
        </div>
      </main>
    </div>
  );
}
