import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { tr } from "../i18n";
import { ECO_APPS, appDisplayName, type EcoApp } from "./ecoApps";

const AUTH_STORAGE_KEY = "loka.eco.authorized.v1";

function readAuthorized(): Set<string> {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

function saveAuthorized(ids: Set<string>) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // ignore storage errors
  }
}

export function EcoAppGlyph({ app, size = 32 }: { app: EcoApp; size?: number }) {
  return (
    <span
      className="tv2-eco-icon"
      style={{
        width: size,
        height: size,
        background: app.gradient,
        borderRadius: Math.round(size * 0.28),
      }}
      aria-hidden="true"
    >
      {app.id === "lokaworld" && (
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="9" />
          <path d="M3.6 9h16.8M3.6 15h16.8" />
          <path d="M12 3a13.5 13.5 0 0 1 0 18M12 3a13.5 13.5 0 0 0 0 18" />
        </svg>
      )}
      {app.id === "round-exchange" && (
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M15 7h6v6" />
        </svg>
      )}
      {app.id === "distribution" && (
        <svg width={size * 0.56} height={size * 0.56} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <polygon points="6 4 20 12 6 20 6 4" />
        </svg>
      )}
    </span>
  );
}

export default function AppDiscoverPopover({
  activeApp,
  onSelectApp,
  onExitApp,
}: {
  activeApp: EcoApp | null;
  onSelectApp: (app: EcoApp) => void;
  onExitApp: () => void;
}) {
  const [open, setOpen] = useState<boolean>(() => new URLSearchParams(location.search).get("apps") === "open");
  const [query, setQuery] = useState("");
  const [authorizedIds, setAuthorizedIds] = useState<Set<string>>(() => readAuthorized());
  const [pendingAuthApp, setPendingAuthApp] = useState<EcoApp | null>(null);
  const [authToast, setAuthToast] = useState<string>("");
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  const filteredApps = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ECO_APPS;
    return ECO_APPS.filter((a) =>
      `${a.nameZh} ${a.nameEn} ${a.taglineZh} ${a.taglineEn}`.toLowerCase().includes(q),
    );
  }, [query]);

  const handlePickApp = (app: EcoApp) => {
    setOpen(false);
    if (authorizedIds.has(app.id)) {
      onSelectApp(app);
      return;
    }
    setPendingAuthApp(app);
  };

  const confirmAuth = () => {
    if (!pendingAuthApp) return;
    const next = new Set(authorizedIds);
    next.add(pendingAuthApp.id);
    setAuthorizedIds(next);
    saveAuthorized(next);
    const target = pendingAuthApp;
    setPendingAuthApp(null);
    onSelectApp(target);
    setAuthToast(tr(`✓ 已授权并进入「${target.nameZh}」`, `✓ Authorized & opened ${target.nameEn}`));
    setTimeout(() => setAuthToast(""), 2600);
  };

  return (
    <div ref={wrapRef} className="tv2-discover-wrap">
      {activeApp ? (
        <div className="tv2-app-active-pill">
          <button
            type="button"
            className="tv2-app-active-main"
            onClick={() => setOpen((o) => !o)}
            title={tr("切换生态应用", "Switch ecosystem app")}
          >
            <EcoAppGlyph app={activeApp} size={18} />
            <span>{appDisplayName(activeApp)}</span>
            <span className="tv2-caret">{open ? "▴" : "▾"}</span>
          </button>
          <button
            type="button"
            className="tv2-app-active-exit"
            onClick={(e) => {
              e.stopPropagation();
              onExitApp();
            }}
            title={tr("退出应用，返回我的分身", "Exit app and return to My Twin")}
            aria-label={tr("退出应用", "Exit app")}
          >
            ×
          </button>
        </div>
      ) : (
        <button
          type="button"
          className={`tv2-discover-btn${open ? " open" : ""}`}
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
        >
          <span>{tr("发现应用", "Discover")}</span>
          <span className="tv2-caret">{open ? "▴" : "▾"}</span>
        </button>
      )}

      {open && (
        <div className="tv2-app-popover" role="dialog" aria-label={tr("发现应用", "Discover apps")}>
          <div className="tv2-app-popover-search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="M20 20l-3.5-3.5" />
            </svg>
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={tr("搜索 Loka 生态应用…", "Search Loka apps…")}
              autoFocus
            />
          </div>

          <div className="tv2-app-popover-label">
            {tr("Loka 生态推荐", "Recommended Loka apps")}
          </div>

          <div className="tv2-app-popover-list">
            {filteredApps.map((app) => {
              const isCurrent = activeApp?.id === app.id;
              return (
                <button
                  key={app.id}
                  type="button"
                  className={`tv2-app-popover-item${isCurrent ? " active" : ""}`}
                  onClick={() => handlePickApp(app)}
                >
                  <EcoAppGlyph app={app} size={36} />
                  <div className="tv2-app-popover-info">
                    <div className="tv2-app-popover-name">
                      <strong>{appDisplayName(app)}</strong>
                      {app.status === "in_dev" ? (
                        <span className="tv2-app-dev-tag">{tr("开发中", "In Dev")}</span>
                      ) : (
                        <span className="tv2-app-live-tag">{tr("已上线", "Live")}</span>
                      )}
                    </div>
                    <small>{tr(app.taglineZh, app.taglineEn)}</small>
                  </div>
                </button>
              );
            })}
            {filteredApps.length === 0 && (
              <p className="t-muted" style={{ padding: "10px 8px", textAlign: "center", fontSize: 12.5 }}>
                {tr("未找到匹配应用", "No matching apps")}
              </p>
            )}
          </div>

          {activeApp && (
            <button
              type="button"
              className="tv2-app-return-btn"
              onClick={() => {
                setOpen(false);
                onExitApp();
              }}
            >
              {tr("← 返回默认「我的分身」", "← Back to default My Twin")}
            </button>
          )}
        </div>
      )}

      {pendingAuthApp &&
        createPortal(
          <div
            className="tv2-auth-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={tr(`授权「${pendingAuthApp.nameZh}」应用`, `Authorize ${pendingAuthApp.nameEn}`)}
            onClick={() => setPendingAuthApp(null)}
          >
            <div className="tv2-auth-modal" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="t-icon-btn tv2-auth-close"
                onClick={() => setPendingAuthApp(null)}
                aria-label={tr("关闭", "Close")}
              >
                ×
              </button>

              <div className="tv2-auth-logos">
                <span className="tv2-auth-loka-badge">
                  <i />
                </span>
                <span className="tv2-auth-arrows" aria-hidden="true">›››</span>
                <EcoAppGlyph app={pendingAuthApp} size={48} />
              </div>

              <h3>
                {tr(`授权「${pendingAuthApp.nameZh}」应用`, `Authorize "${pendingAuthApp.nameEn}"`)}
              </h3>
              <p className="tv2-auth-sub">
                {tr(
                  `授权后，${pendingAuthApp.nameZh} 将接入你的分身上下文，可在「设置 → 应用管理」中随时撤销`,
                  `Once authorized, ${pendingAuthApp.nameEn} connects to your Twin context. Revoke anytime in Settings.`,
                )}
              </p>

              <div className="tv2-auth-perms">
                {pendingAuthApp.permissions.map((perm, idx) => (
                  <div key={idx} className="tv2-auth-perm-item">
                    <strong>{tr(perm.titleZh, perm.titleEn)}</strong>
                    <span>{tr(perm.descZh, perm.descEn)}</span>
                  </div>
                ))}
              </div>

              <button
                type="button"
                className="tv2-btn primary tv2-auth-confirm"
                onClick={confirmAuth}
              >
                {tr("确认授权", "Confirm authorization")}
              </button>
              <small className="tv2-auth-foot">
                {tr("预览授权模式 · 完整 OAuth / 权限细粒度配置将在下周接入", "Preview authorization · Full OAuth & scoped permissions coming next week")}
              </small>
            </div>
          </div>,
          document.querySelector(".tv2-root") || document.body,
        )}

      {authToast && (
        <div className="tv2-auth-toast" role="status" aria-live="polite">
          {authToast}
        </div>
      )}
    </div>
  );
}
