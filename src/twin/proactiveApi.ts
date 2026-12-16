export interface ProactiveSettings {
  twin_id: string;
  timezone: string;
  morning_brief_enabled: boolean;
  morning_hour: number;
  evening_brief_enabled: boolean;
  evening_hour: number;
  last_morning_date?: string | null;
  last_evening_date?: string | null;
}

export interface ProactiveFollowup {
  id: string;
  twin_id: string;
  title: string;
  context: string;
  due_at: string;
  source: string;
  status: "pending" | "notified" | "done" | "dismissed";
  created_at: string;
}

export interface ProactiveStatus {
  twin_id: string;
  settings: ProactiveSettings;
  followups: ProactiveFollowup[];
  pending_count: number;
}

export function createProactiveApi(
  twinId: string,
  getToken?: () => Promise<string | null>,
) {
  const base = `/api/twin/v1/twins/${encodeURIComponent(twinId)}/proactive`;

  const headers = async (): Promise<Record<string, string>> => {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (getToken) {
      const tok = await getToken().catch(() => null);
      if (tok && tok !== "via-proxy") h.Authorization = `Bearer ${tok}`;
    }
    return h;
  };

  return {
    async status(): Promise<ProactiveStatus> {
      const r = await fetch(`${base}/status`, { headers: await headers(), cache: "no-store" });
      if (!r.ok) throw new Error(`proactive status ${r.status}`);
      return (await r.json()) as ProactiveStatus;
    },

    async updateSettings(patch: Partial<ProactiveSettings>): Promise<ProactiveSettings> {
      const r = await fetch(`${base}/settings`, {
        method: "PUT",
        headers: await headers(),
        body: JSON.stringify(patch),
      });
      if (!r.ok) throw new Error(`proactive settings ${r.status}`);
      const data = await r.json();
      return data.settings as ProactiveSettings;
    },

    async triggerBrief(kind: "morning" | "evening"): Promise<{ title: string; body: string }> {
      const r = await fetch(`${base}/brief`, {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify({ kind }),
      });
      if (!r.ok) throw new Error(`proactive brief ${r.status}`);
      const data = await r.json();
      return data.brief;
    },

    async patchFollowup(
      followupId: string,
      patch: { status?: "done" | "dismissed"; snooze_minutes?: number },
    ): Promise<ProactiveFollowup> {
      const r = await fetch(`${base}/followups/${encodeURIComponent(followupId)}`, {
        method: "PATCH",
        headers: await headers(),
        body: JSON.stringify(patch),
      });
      if (!r.ok) throw new Error(`followup patch ${r.status}`);
      const data = await r.json();
      return data.followup as ProactiveFollowup;
    },

    async sendFeedback(body: {
      card_id: string;
      verdict: "up" | "down" | "correct";
      correction?: string;
      card_title?: string;
      card_kind?: string;
    }): Promise<{ ok: boolean }> {
      const r = await fetch(`${base}/feedback`, {
        method: "POST",
        headers: await headers(),
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(`proactive feedback ${r.status}`);
      return (await r.json()) as { ok: boolean };
    },
  };
}
