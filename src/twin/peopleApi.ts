import type { AudienceKind, ContactRecord, PersonCandidate } from "./peopleData";

export type RankingPref = "fit" | "warm" | "auto";
export type ScheduleCadence = "every_6h" | "daily" | "weekly";

export interface EditableCriterion {
  id: string;
  text: string;
  required: boolean;
}

export interface CriterionCheck {
  id: string;
  text: string;
  required: boolean;
  state: "supported" | "unverified" | "failed";
}

export interface EnrichedCandidate extends PersonCandidate {
  source_url?: string;
  email?: string;
  provider?: string;
  checks?: CriterionCheck[];
  verify?: string;
  score?: number;
}

export interface PeoplePlan {
  query: string;
  kind: AudienceKind | "all";
  criteria: EditableCriterion[];
  ranking_pref: RankingPref;
  providers?: Record<string, boolean>;
}

export interface LiveSearchResult {
  id: string;
  query: string;
  kind: AudienceKind | "all";
  criteria: EditableCriterion[];
  ranking_pref: RankingPref;
  providers_used: string[];
  matches: EnrichedCandidate[];
  at: string;
}

export interface PeopleSchedule {
  id: string;
  query: string;
  kind: string;
  criteria: EditableCriterion[];
  ranking_pref: RankingPref;
  cadence: ScheduleCadence;
  timezone: string;
  enabled: boolean;
  next_run_at: string;
  last_run_at: string | null;
  last_match_count: number;
}

export interface EmailChannelStatus {
  configured: boolean;
  provider: "connected_smtp" | "env_smtp" | "resend" | "none";
  from_email: string | null;
  host: string | null;
}

export interface LinkedInChannelStatus {
  provider: "unipile";
  env_configured: boolean;
  connected: boolean;
  account_id: string | null;
  display_name: string | null;
}

export interface XChannelStatus {
  provider: "x_oauth";
  env_configured: boolean;
  connected: boolean;
  username: string | null;
  user_id: string | null;
  display_name: string | null;
}

export interface OutreachChannelsStatus {
  email: EmailChannelStatus;
  linkedin: LinkedInChannelStatus;
  x: XChannelStatus;
}

export type OutreachSendMode = "email" | "linkedin_auto" | "x_auto" | "manual_social";

export function profileOpenUrl(person: { name: string; org?: string; platform?: string; source_url?: string }): string {
  if (person.source_url) return person.source_url;
  const q = encodeURIComponent(`${person.name} ${person.org ?? ""}`.trim());
  if (person.platform === "X") return `https://x.com/search?q=${q}&f=user`;
  return `https://www.linkedin.com/search/results/people/?keywords=${q}`;
}

async function req<T>(
  path: string,
  getToken?: () => Promise<string | null>,
  init?: RequestInit,
): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (getToken) {
    const tok = await getToken().catch(() => null);
    if (tok && tok !== "via-proxy") {
      headers.Authorization = `Bearer ${tok}`;
    }
  }
  const res = await fetch(`/api/twin${path}`, {
    ...init,
    headers: { ...headers, ...(init?.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

function normalizeCandidate(raw: Record<string, unknown>): EnrichedCandidate {
  const roleStr = String(raw.role ?? raw.roleEn ?? raw.roleZh ?? "Public profile");
  const evStr = String(raw.evidence ?? raw.evidenceEn ?? raw.evidenceZh ?? "");
  const verStr = String(raw.verify ?? raw.verifyEn ?? raw.verifyZh ?? "Confirm current availability");
  const platformRaw = String(raw.platform ?? "LinkedIn");
  const platform: "LinkedIn" | "X" | "Email" =
    platformRaw === "X" ? "X" : platformRaw === "Email" ? "Email" : "LinkedIn";
  const kindRaw = String(raw.kind ?? "partners");
  const kind: AudienceKind =
    kindRaw === "investors" || kindRaw === "projects" || kindRaw === "partners" || kindRaw === "users"
      ? kindRaw
      : "partners";

  return {
    id: String(raw.id ?? `p_${Math.random().toString(36).slice(2, 8)}`),
    name: String(raw.name ?? "Candidate"),
    roleZh: String(raw.roleZh ?? roleStr),
    roleEn: String(raw.roleEn ?? roleStr),
    org: String(raw.org ?? ""),
    kind,
    platform,
    location: String(raw.location ?? ""),
    evidenceZh: String(raw.evidenceZh ?? evStr),
    evidenceEn: String(raw.evidenceEn ?? evStr),
    verifyZh: String(raw.verifyZh ?? verStr),
    verifyEn: String(raw.verifyEn ?? verStr),
    via: raw.via ? String(raw.via) : undefined,
    tags: Array.isArray(raw.tags) ? (raw.tags as string[]) : [],
    source_url: raw.source_url ? String(raw.source_url) : undefined,
    email: raw.email ? String(raw.email) : undefined,
    provider: raw.provider ? String(raw.provider) : undefined,
    checks: Array.isArray(raw.checks) ? (raw.checks as CriterionCheck[]) : undefined,
    verify: verStr,
    score: typeof raw.score === "number" ? raw.score : undefined,
  };
}

function normalizeContact(raw: Record<string, unknown>): ContactRecord {
  const person = normalizeCandidate((raw.person as Record<string, unknown>) ?? {});
  return {
    id: String(raw.id ?? ""),
    person,
    status: (raw.status as ContactRecord["status"]) ?? "draft_ready",
    unread: Boolean(raw.unread),
    takeOver: Boolean(raw.take_over ?? raw.takeOver),
    policy: (raw.policy as ContactRecord["policy"]) ?? "draft_review",
    updatedAt: String(raw.updated_at ?? raw.updatedAt ?? "Just now").slice(0, 16).replace("T", " "),
    goal: String(raw.goal ?? ""),
    messages: Array.isArray(raw.messages) ? (raw.messages as ContactRecord["messages"]) : [],
  };
}

export function createPeopleApi(twinId: string, getToken?: () => Promise<string | null>) {
  const base = `/v1/twins/${encodeURIComponent(twinId)}`;
  return {
    async plan(query: string, kind?: AudienceKind): Promise<PeoplePlan> {
      return req<PeoplePlan>(`${base}/people/plan`, getToken, {
        method: "POST",
        body: JSON.stringify({ query, kind }),
      });
    },
    async search(
      query: string,
      opts: { kind?: AudienceKind | "all"; criteria: EditableCriterion[]; ranking_pref?: RankingPref },
    ): Promise<LiveSearchResult> {
      const raw = await req<Record<string, unknown>>(`${base}/people/search`, getToken, {
        method: "POST",
        body: JSON.stringify({
          query,
          kind: opts.kind === "all" ? undefined : opts.kind,
          criteria: opts.criteria,
          ranking_pref: opts.ranking_pref,
        }),
      });
      return {
        id: String(raw.id ?? `s_${Date.now()}`),
        query: String(raw.query ?? query),
        kind: (raw.kind as AudienceKind | "all") ?? "all",
        criteria: Array.isArray(raw.criteria) ? (raw.criteria as EditableCriterion[]) : opts.criteria,
        ranking_pref: (raw.ranking_pref as RankingPref) ?? "auto",
        providers_used: Array.isArray(raw.providers_used) ? (raw.providers_used as string[]) : [],
        matches: Array.isArray(raw.matches)
          ? (raw.matches as Record<string, unknown>[]).map(normalizeCandidate)
          : [],
        at: String(raw.at ?? "Just now"),
      };
    },
    async listSearches(): Promise<{ ranking_pref: RankingPref; searches: LiveSearchResult[] }> {
      const raw = await req<{ ranking_pref: RankingPref; searches: Record<string, unknown>[] }>(
        `${base}/people/searches`,
        getToken,
      );
      return {
        ranking_pref: raw.ranking_pref ?? "auto",
        searches: (raw.searches ?? []).map((s) => ({
          id: String(s.id ?? ""),
          query: String(s.query ?? ""),
          kind: (s.kind as AudienceKind | "all") ?? "all",
          criteria: Array.isArray(s.criteria) ? (s.criteria as EditableCriterion[]) : [],
          ranking_pref: (s.ranking_pref as RankingPref) ?? "auto",
          providers_used: Array.isArray(s.providers_used) ? (s.providers_used as string[]) : [],
          matches: Array.isArray(s.matches)
            ? (s.matches as Record<string, unknown>[]).map(normalizeCandidate)
            : [],
          at: String(s.at ?? ""),
        })),
      };
    },
    async setRankingPref(ranking_pref: RankingPref): Promise<{ ranking_pref: RankingPref }> {
      return req(`${base}/people/preferences`, getToken, {
        method: "PUT",
        body: JSON.stringify({ ranking_pref }),
      });
    },
    async listSchedules(): Promise<PeopleSchedule[]> {
      const res = await req<{ schedules: PeopleSchedule[] }>(`${base}/people/schedules`, getToken);
      return res.schedules ?? [];
    },
    async createSchedule(body: {
      query: string;
      kind: string;
      criteria: EditableCriterion[];
      ranking_pref: RankingPref;
      cadence: ScheduleCadence;
      timezone: string;
    }): Promise<PeopleSchedule> {
      return req<PeopleSchedule>(`${base}/people/schedules`, getToken, {
        method: "POST",
        body: JSON.stringify(body),
      });
    },
    async deleteSchedule(scheduleId: string): Promise<void> {
      await req(`${base}/people/schedules/${encodeURIComponent(scheduleId)}`, getToken, {
        method: "DELETE",
      });
    },
    async runScheduleNow(scheduleId: string): Promise<{ search: LiveSearchResult; schedule: PeopleSchedule }> {
      const raw = await req<{ search: Record<string, unknown>; schedule: PeopleSchedule }>(
        `${base}/people/schedules/${encodeURIComponent(scheduleId)}/run`,
        getToken,
        { method: "POST" },
      );
      return {
        schedule: raw.schedule,
        search: {
          id: String(raw.search.id ?? ""),
          query: String(raw.search.query ?? ""),
          kind: (raw.search.kind as AudienceKind | "all") ?? "all",
          criteria: Array.isArray(raw.search.criteria) ? (raw.search.criteria as EditableCriterion[]) : [],
          ranking_pref: (raw.search.ranking_pref as RankingPref) ?? "auto",
          providers_used: Array.isArray(raw.search.providers_used) ? (raw.search.providers_used as string[]) : [],
          matches: Array.isArray(raw.search.matches)
            ? (raw.search.matches as Record<string, unknown>[]).map(normalizeCandidate)
            : [],
          at: String(raw.search.at ?? ""),
        },
      };
    },
    async emailStatus(): Promise<EmailChannelStatus> {
      return req<EmailChannelStatus>(`${base}/outreach/email-status`, getToken);
    },
    async outreachChannels(): Promise<OutreachChannelsStatus> {
      return req<OutreachChannelsStatus>(`${base}/outreach/channels`, getToken);
    },
    async connectLinkedIn(returnOrigin?: string): Promise<{ env_configured: boolean; url: string | null; error?: string | null }> {
      return req(`${base}/outreach/linkedin/connect`, getToken, {
        method: "POST",
        body: JSON.stringify({ return_origin: returnOrigin || location.origin }),
      });
    },
    async disconnectLinkedIn(): Promise<void> {
      await req(`${base}/outreach/linkedin`, getToken, { method: "DELETE" });
    },
    async connectX(returnOrigin?: string): Promise<{ env_configured: boolean; url: string | null; error?: string | null }> {
      return req(`${base}/outreach/x/connect`, getToken, {
        method: "POST",
        body: JSON.stringify({ return_origin: returnOrigin || location.origin }),
      });
    },
    async disconnectX(): Promise<void> {
      await req(`${base}/outreach/x`, getToken, { method: "DELETE" });
    },
    async syncXReplies(): Promise<{ synced: number; matched: number }> {
      return req(`${base}/outreach/x/sync`, getToken, { method: "POST" });
    },
    async listContacts(): Promise<ContactRecord[]> {
      const raw = await req<{ contacts: Record<string, unknown>[] }>(`${base}/contacts`, getToken);
      return (raw.contacts ?? []).map(normalizeContact);
    },
    async createContact(person: EnrichedCandidate, goal: string, initial_draft: string): Promise<ContactRecord> {
      const raw = await req<Record<string, unknown>>(`${base}/contacts`, getToken, {
        method: "POST",
        body: JSON.stringify({ person, goal, initial_draft }),
      });
      return normalizeContact(raw);
    },
    async patchContact(
      contactId: string,
      patch: Partial<{
        status: ContactRecord["status"];
        unread: boolean;
        take_over: boolean;
        policy: ContactRecord["policy"];
        email: string;
        source_url: string;
      }>,
    ): Promise<ContactRecord> {
      const raw = await req<Record<string, unknown>>(
        `${base}/contacts/${encodeURIComponent(contactId)}`,
        getToken,
        { method: "PATCH", body: JSON.stringify(patch) },
      );
      return normalizeContact(raw);
    },
    async sendContactMessage(
      contactId: string,
      text: string,
      opts?: { deliver_email?: boolean; subject?: string; mode?: OutreachSendMode | "note" },
    ): Promise<ContactRecord> {
      const raw = await req<Record<string, unknown>>(
        `${base}/contacts/${encodeURIComponent(contactId)}/messages`,
        getToken,
        {
          method: "POST",
          body: JSON.stringify({
            text,
            deliver_email: opts?.deliver_email ?? true,
            subject: opts?.subject,
            mode: opts?.mode,
          }),
        },
      );
      return normalizeContact(raw);
    },
    async approveDraft(
      contactId: string,
      msgId: string,
      opts?: { deliver_email?: boolean; subject?: string; mode?: OutreachSendMode },
    ): Promise<ContactRecord> {
      const raw = await req<Record<string, unknown>>(
        `${base}/contacts/${encodeURIComponent(contactId)}/drafts/${encodeURIComponent(msgId)}/approve`,
        getToken,
        {
          method: "POST",
          body: JSON.stringify({
            deliver_email: opts?.deliver_email ?? true,
            subject: opts?.subject,
            mode: opts?.mode,
          }),
        },
      );
      return normalizeContact(raw);
    },
  };
}
