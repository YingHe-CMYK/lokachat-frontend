import React, { useState } from "react";
import type { ProactiveCardItem } from "../api/twin";
import { tr } from "../i18n";

export default function ProactiveCard({
  card,
  onExecute,
  onFeedback,
  onOpenBrowser,
}: {
  card: ProactiveCardItem;
  onExecute: (prompt: string) => void;
  onFeedback: (
    cardId: string,
    verdict: "up" | "down" | "correct",
    correction?: string,
    meta?: { title: string; kind: string },
  ) => Promise<void>;
  onOpenBrowser?: (url: string) => void;
}) {
  const [verdict, setVerdict] = useState<"up" | "down" | "correct" | null>(null);
  const [editing, setEditing] = useState(false);
  const [corrText, setCorrText] = useState("");
  const [saving, setSaving] = useState(false);

  const sendVerdict = async (v: "up" | "down" | "correct", corr = "") => {
    setSaving(true);
    try {
      await onFeedback(card.id, v, corr, { title: card.title, kind: card.kind });
      setVerdict(v);
      if (v === "correct") {
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={`tv2-pro-card kind-${card.kind}`}>
      <div className="tv2-pro-head">
        <span className="tv2-pro-badge">{card.badge || tr("主动建议", "Suggestion")}</span>
        {card.source_url && (
          <button
            type="button"
            className="tv2-inline-link"
            onClick={() =>
              onOpenBrowser
                ? onOpenBrowser(card.source_url!)
                : window.open(card.source_url!, "_blank", "noreferrer")
            }
          >
            {tr("查看原文 ↗", "Source ↗")}
          </button>
        )}
      </div>

      <strong className="tv2-pro-title">{card.title}</strong>
      {card.why && <p className="tv2-pro-why">{card.why}</p>}
      {card.summary && <p className="tv2-pro-summary">{card.summary}</p>}

      <div className="tv2-pro-bar">
        {card.action_prompt && (
          <button
            type="button"
            className="tv2-btn primary tv2-pro-exec"
            onClick={() => onExecute(card.action_prompt!)}
          >
            ⚡ {card.action_label || tr("一键执行", "Run now")}
          </button>
        )}
        <div className="tv2-pro-votes">
          <button
            type="button"
            className={`tv2-pro-vote${verdict === "up" ? " active up" : ""}`}
            disabled={saving}
            title={tr("有用，以后多推这类", "Helpful — show more like this")}
            onClick={() => void sendVerdict("up")}
          >
            👍 {verdict === "up" ? tr("已赞", "Liked") : tr("有用", "Helpful")}
          </button>
          <button
            type="button"
            className={`tv2-pro-vote${verdict === "down" ? " active down" : ""}`}
            disabled={saving}
            title={tr("不需要，以后少推这类", "Not relevant — show less")}
            onClick={() => void sendVerdict("down")}
          >
            👎 {verdict === "down" ? tr("已减少", "Muted") : tr("不需要", "Dismiss")}
          </button>
          <button
            type="button"
            className={`tv2-pro-vote${verdict === "correct" || editing ? " active" : ""}`}
            disabled={saving}
            title={tr("纠正分身的关注偏好", "Correct Twin's preference")}
            onClick={() => setEditing((v) => !v)}
          >
            ✏️ {verdict === "correct" ? tr("已纠正", "Corrected") : tr("纠正", "Correct")}
          </button>
        </div>
      </div>

      {editing && (
        <form
          className="tv2-pro-corr-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!corrText.trim()) return;
            void sendVerdict("correct", corrText.trim());
          }}
        >
          <input
            value={corrText}
            onChange={(e) => setCorrText(e.target.value)}
            placeholder={tr("告诉分身以后怎么调整（如：只盯 FP8 算力和种子轮融资，别推泛 AI 新闻）…", "Tell your Twin how to adjust future radar & suggestions…")}
            disabled={saving}
          />
          <button type="submit" className="tv2-btn primary" disabled={saving || !corrText.trim()}>
            {tr("记住", "Save")}
          </button>
        </form>
      )}
    </div>
  );
}
