import React, { useState } from "react";
import type { InlinePersonItem } from "../api/twin";
import { tr } from "../i18n";

function initials(name: string): string {
  const clean = (name || "?").trim();
  if (!clean) return "?";
  if (/[\u4e00-\u9fff]/.test(clean)) return clean.slice(0, 2);
  const parts = clean.split(/\s+/).filter(Boolean);
  return parts.length >= 2
    ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    : clean.slice(0, 2).toUpperCase();
}

export default function InlinePeopleCard({
  people,
  query,
  onDraftForPerson,
  onOpenInBrowser,
}: {
  people: InlinePersonItem[];
  query?: string | null;
  onDraftForPerson: (person: InlinePersonItem) => void;
  onOpenInBrowser: (url: string) => void;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (!people || people.length === 0) return null;

  return (
    <div className="tv2-people-inline" role="region" aria-label={tr("找到的候选人", "People found")}>
      <div className="tv2-people-inline-head">
        <strong>{tr(`找到 ${people.length} 位`, `Found ${people.length}`)}</strong>
        {query && <span className="tv2-people-inline-q">{query}</span>}
      </div>

      <div className="tv2-people-inline-list">
        {people.map((p, idx) => {
          const rowId = p.id || `${p.name}_${idx}`;
          const isOpen = expandedId === rowId;
          const role = tr(p.roleZh || p.roleEn || "", p.roleEn || p.roleZh || "");
          const evidence = tr(p.evidenceZh || p.evidenceEn || "", p.evidenceEn || p.evidenceZh || "");
          const plat = (p.platform || "").toLowerCase();
          const hasLinkedIn = plat.includes("linkedin") || (p.source_url || "").includes("linkedin.com");
          const hasX = plat === "x" || plat.includes("twitter") || (p.source_url || "").includes("x.com") || (p.source_url || "").includes("twitter.com");

          return (
            <div key={rowId} className={`tv2-pi-row${isOpen ? " open" : ""}`}>
              <button
                type="button"
                className="tv2-pi-main"
                onClick={() => setExpandedId(isOpen ? null : rowId)}
                aria-expanded={isOpen}
              >
                <span className="tv2-pi-avatar">{initials(p.name)}</span>
                <span className="tv2-pi-info">
                  <span className="tv2-pi-line1">
                    <strong>{p.name}</strong>
                    {p.org && <span className="tv2-pi-org">{p.org}</span>}
                    {p.warm && <span className="tv2-pi-warm">✦ {p.warm}</span>}
                  </span>
                  <span className="tv2-pi-reason">
                    {evidence || role || tr("匹配你的检索条件", "Matches your criteria")}
                  </span>
                </span>
                <span className="tv2-pi-icons" aria-label={tr("联系方式", "Channels")}>
                  {p.email && (
                    <span className="tv2-pi-ico" title={p.email}>✉️</span>
                  )}
                  {hasLinkedIn && (
                    <span className="tv2-pi-ico in" title="LinkedIn">in</span>
                  )}
                  {hasX && (
                    <span className="tv2-pi-ico x" title="X">𝕏</span>
                  )}
                  <span className="tv2-pi-chev" aria-hidden="true">{isOpen ? "▴" : "▾"}</span>
                </span>
              </button>

              {isOpen && (
                <div className="tv2-pi-detail">
                  {role && <p className="tv2-pi-meta">{role}{p.location ? ` · ${p.location}` : ""}</p>}
                  {evidence && <p className="tv2-pi-full">{evidence}</p>}
                  <div className="tv2-pi-actions">
                    <button
                      type="button"
                      className="tv2-btn primary"
                      style={{ padding: "5px 12px", fontSize: 12 }}
                      onClick={() => onDraftForPerson(p)}
                    >
                      {tr("帮我写外联消息", "Draft message")}
                    </button>
                    {p.source_url && (
                      <button
                        type="button"
                        className="tv2-btn"
                        style={{ padding: "5px 12px", fontSize: 12 }}
                        onClick={() => onOpenInBrowser(p.source_url!)}
                      >
                        {tr("在浏览器打开", "Open in browser")}
                      </button>
                    )}
                    {p.email && (
                      <span className="tv2-pi-email-pill">{p.email}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
