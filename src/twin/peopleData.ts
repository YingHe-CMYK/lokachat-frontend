export type AudienceKind = "investors" | "projects" | "partners" | "users";

export interface PersonCandidate {
  id: string;
  name: string;
  roleZh: string;
  roleEn: string;
  org: string;
  kind: AudienceKind;
  platform: "LinkedIn" | "X" | "Email";
  location: string;
  evidenceZh: string;
  evidenceEn: string;
  verifyZh: string;
  verifyEn: string;
  via?: string;
  tags: string[];
  email?: string;
  source_url?: string;
}

export interface OutreachMessage {
  id: string;
  sender: "twin" | "me" | "contact";
  text: string;
  at: string;
  status?: "sent" | "draft" | "received";
  delivery_channel?: string;
  delivery_status?:
    | "delivered_email"
    | "email_failed"
    | "delivered_social"
    | "social_failed"
    | "manual_social"
    | "recorded_only"
    | "received_email"
    | "received_social";
  delivery_error?: string | null;
  subject?: string | null;
}

export interface ContactRecord {
  id: string;
  person: PersonCandidate;
  status: "draft_ready" | "needs_reply" | "waiting" | "confirmed" | "declined";
  unread: boolean;
  takeOver: boolean;
  policy: "draft_review" | "auto_followup";
  updatedAt: string;
  goal: string;
  messages: OutreachMessage[];
}

export interface SearchResultBundle {
  id: string;
  query: string;
  kind: AudienceKind | "all";
  criteria: string[];
  matches: PersonCandidate[];
  at: string;
}

export const PEOPLE_CATALOG: PersonCandidate[] = [
  {
    id: "p_robin",
    name: "Robin Patel",
    roleZh: "早期投资人 · 合伙人",
    roleEn: "Early-stage Investor · Partner",
    org: "Northbridge Seed",
    kind: "investors",
    platform: "LinkedIn",
    location: "San Francisco",
    evidenceZh: "主投种子轮 AI 工具与订阅制软件团队，近期公开关注以经常性现金流挂钩的增长融资。",
    evidenceEn: "Backs seed-stage AI & subscription software teams; recently wrote about revenue-linked growth capital.",
    verifyZh: "确认本季度是否仍在接受新项目 Pitch",
    verifyEn: "Verify whether Q4 allocation slot is still open",
    via: "Jordan Lee",
    tags: ["seed", "ai", "saas", "revenue", "cashflow", "投资", "融资", "种子"],
  },
  {
    id: "p_ari",
    name: "Ari Brooks",
    roleZh: "天使投资人 · 前增长负责人",
    roleEn: "Angel Investor · Ex-Head of Growth",
    org: "Independent",
    kind: "investors",
    platform: "X",
    location: "New York",
    evidenceZh: "专注 Pre-seed 阶段 AI 产品，常直接参与用户获取实验与留存评估。",
    evidenceEn: "Invests in pre-seed AI products and actively advises on user acquisition & retention loops.",
    verifyZh: "确认单笔支票区间与是否领投",
    verifyEn: "Confirm typical check size and co-invest terms",
    tags: ["angel", "pre-seed", "growth", "acquisition", "ai", "天使", "投资", "增长"],
  },
  {
    id: "p_claire",
    name: "Claire Wu",
    roleZh: "基础设施基金投资总监",
    roleEn: "Principal · Infra & AI Fund",
    org: "Helios Ventures",
    kind: "investors",
    platform: "LinkedIn",
    location: "Singapore",
    evidenceZh: "覆盖亚太与北美 AI Agent 与算力软件项目，偏好有真实链上/现金流指标的团队。",
    evidenceEn: "Covers APAC & US AI Agent and infra teams with verifiable revenue or on-chain traction.",
    verifyZh: "确认是否偏好实体公司注册地",
    verifyEn: "Verify jurisdiction preferences for lead checks",
    via: "Alex Kim",
    tags: ["agent", "infra", "gpu", "apac", "ai", "投资", "算力", "基金"],
  },
  {
    id: "p_jamie",
    name: "Jamie Park",
    roleZh: "语音 AI 项目负责人",
    roleEn: "Voice AI Project Lead",
    org: "Sonora Studio",
    kind: "projects",
    platform: "LinkedIn",
    location: "Seattle",
    evidenceZh: "正在推进低延迟语音交互原型，公开寻找能够联合落地记忆与分身能力的合作团队。",
    evidenceEn: "Running low-latency voice AI pilots and looking for partner teams on memory & personal twins.",
    verifyZh: "核实当前试点排期与开源协议",
    verifyEn: "Check pilot timeline and licensing terms",
    tags: ["voice", "ai", "pilot", "studio", "项目", "语音", "团队"],
  },
  {
    id: "p_devon",
    name: "Devon Shah",
    roleZh: "独立产品创始人",
    roleEn: "Project Founder",
    org: "Kestrel Labs",
    kind: "projects",
    platform: "X",
    location: "Austin",
    evidenceZh: "构建面向开发者的 GPU 推理调度工具，近期发布了首个公开测试版。",
    evidenceEn: "Building GPU inference tooling for developers; shipped first public beta last month.",
    verifyZh: "确认是否开放 API 联合集成",
    verifyEn: "Verify API integration roadmap",
    tags: ["gpu", "inference", "developer", "founder", "项目", "算力", "推理"],
  },
  {
    id: "p_riley",
    name: "Riley Chen",
    roleZh: "独立产品合伙人 · 战略顾问",
    roleEn: "Independent Product Builder",
    org: "Craft & Scale",
    kind: "partners",
    platform: "X",
    location: "San Francisco",
    evidenceZh: "长期与技术创始人合作打磨 0→1 产品定位、冷启动发布与早期设计体系。",
    evidenceEn: "Partners with technical founders on 0-to-1 positioning, early launches, and product craft.",
    verifyZh: "确认下月档期与合作方式",
    verifyEn: "Check availability for next month",
    via: "Alex Kim",
    tags: ["partner", "product", "launch", "co-founder", "合伙", "合作", "产品"],
  },
  {
    id: "p_elena",
    name: "Elena Torres",
    roleZh: "首席后端工程师 · ML 基础设施",
    roleEn: "Staff Engineer · ML Infra",
    org: "VectorGrid",
    kind: "partners",
    platform: "LinkedIn",
    location: "London",
    evidenceZh: "主导过大规模 API 迁移与分布式推理网关，近期对个人 AI 分身方向表现出浓厚兴趣。",
    evidenceEn: "Led large-scale API migrations and distributed inference gateways; exploring personal AI twins.",
    verifyZh: "确认是否接受兼职顾问或联合创始",
    verifyEn: "Clarify advisory vs co-founder interest",
    via: "Alex Kim",
    tags: ["ml", "infra", "backend", "api", "technical", "技术", "合伙", "架构"],
  },
  {
    id: "p_drew",
    name: "Drew Reyes",
    roleZh: "小型工作室主理人",
    roleEn: "Small Studio Owner",
    org: "Harbor & Co",
    kind: "users",
    platform: "X",
    location: "Chicago",
    evidenceZh: "经常参与早期 AI 工具内测并输出详尽的团队工作流反馈。",
    evidenceEn: "Regularly joins early AI product trials and shares detailed workflow feedback.",
    verifyZh: "确认偏好的内测沟通渠道",
    verifyEn: "Confirm preferred beta feedback channel",
    tags: ["beta", "user", "workflow", "trial", "feedback", "用户", "内测", "试用"],
  },
  {
    id: "p_kai",
    name: "Kai Lin",
    roleZh: "早期内测用户 · 产品设计师",
    roleEn: "Beta Participant · Product Designer",
    org: "Atelier Nine",
    kind: "users",
    platform: "LinkedIn",
    location: "Tokyo",
    evidenceZh: "重度使用 Notion / Slack / 语音笔记，主动报名体验 AI 记忆与个人分身产品。",
    evidenceEn: "Heavy Notion, Slack & voice-note user actively testing AI memory and digital twin tools.",
    verifyZh: "确认可安排 20 分钟访谈的时间窗",
    verifyEn: "Check availability for a 20-min usability session",
    via: "Jordan Lee",
    tags: ["beta", "user", "notion", "voice", "design", "用户", "内测", "访谈"],
  },
];

export const INITIAL_CONTACTS: ContactRecord[] = [
  {
    id: "c_robin",
    person: PEOPLE_CATALOG[0],
    status: "needs_reply",
    unread: true,
    takeOver: false,
    policy: "draft_review",
    updatedAt: "18m ago",
    goal: "Seed funding & revenue-linked growth capital",
    messages: [
      {
        id: "m_1",
        sender: "twin",
        text: "Hi Robin — Jordan mentioned you're looking at AI subscription & personal twin teams. We're building LokaChat Twin with a 15D memory engine and live voice presence. Open to a brief 15-min intro next week?",
        at: "Yesterday 14:20",
        status: "sent",
      },
      {
        id: "m_2",
        sender: "contact",
        text: "Thanks for reaching out! Looks interesting — could you share current user retention numbers and your target valuation / check size before we lock a slot?",
        at: "Today 09:42",
        status: "received",
      },
      {
        id: "m_3",
        sender: "twin",
        text: "Draft ready (held for your approval — involves fundraising terms): We're in active test rollout with early teams; happy to walk through our metrics and round structure live on Thursday afternoon.",
        at: "Today 09:43",
        status: "draft",
      },
    ],
  },
  {
    id: "c_jamie",
    person: PEOPLE_CATALOG[3],
    status: "draft_ready",
    unread: false,
    takeOver: false,
    policy: "draft_review",
    updatedAt: "2h ago",
    goal: "Voice AI pilot collaboration",
    messages: [
      {
        id: "m_4",
        sender: "twin",
        text: "Draft ready: Hi Jamie — saw Sonora Studio's low-latency voice pilots. We just shipped Silero VAD continuous voice + 15D memory for personal AI Twins and would love to compare notes.",
        at: "Today 08:10",
        status: "draft",
      },
    ],
  },
];

export function detectPeopleIntent(text: string): AudienceKind | null {
  const q = text.toLowerCase();
  if (/找人|找一下|帮我找|寻人|find\s+(?:me\s+)?(?:an?\s+)?(?:investor|project|partner|user|people|client|founder|candidate)/i.test(q)) {
    if (/投资|融资|基金|investor|funder|seed|angel|capital/i.test(q)) return "investors";
    if (/项目方|项目团队|founder|project team|pilot|studio/i.test(q)) return "projects";
    if (/合伙|合作|技术搭档|partner|co-founder|engineer|collaborat/i.test(q)) return "partners";
    if (/用户|内测|试用|访谈|user|beta|tester|customer|feedback/i.test(q)) return "users";
    return "investors";
  }
  return null;
}

export function runPeopleSearch(query: string, explicitKind?: AudienceKind): SearchResultBundle {
  const q = query.trim();
  const inferred = explicitKind ?? detectPeopleIntent(q) ?? "all";
  const tokens = q
    .toLowerCase()
    .split(/[\s,，。；;、/]+/)
    .filter((t) => t.length >= 2);

  const scored = PEOPLE_CATALOG.map((p) => {
    let score = 0;
    if (inferred !== "all" && p.kind === inferred) score += 5;
    const hay = `${p.name} ${p.roleZh} ${p.roleEn} ${p.org} ${p.location} ${p.evidenceZh} ${p.evidenceEn} ${p.tags.join(" ")}`.toLowerCase();
    for (const tok of tokens) {
      if (hay.includes(tok)) score += 2;
    }
    if (p.via) score += 0.5;
    return { p, score };
  })
    .filter(({ p, score }) => (inferred === "all" ? score > 0 : p.kind === inferred || score >= 4))
    .sort((a, b) => b.score - a.score);

  const matches = (scored.length ? scored.map((x) => x.p) : PEOPLE_CATALOG.slice(0, 4)).slice(0, 6);

  const criteria: string[] = [];
  if (inferred === "investors") criteria.push("Target: Investors");
  else if (inferred === "projects") criteria.push("Target: Project teams");
  else if (inferred === "partners") criteria.push("Target: Partners");
  else if (inferred === "users") criteria.push("Target: Users / Beta");
  else criteria.push("Target: People directory");
  if (/ai|agent|语音|voice|llm|memory|分身/i.test(q)) criteria.push("Topic: AI / Voice / Twin");
  if (/gpu|算力|infra|后端|架构/i.test(q)) criteria.push("Topic: Infra / Engineering");
  if (/seed|种子|pre-seed|早期|cashflow|融资/i.test(q)) criteria.push("Stage: Early / Seed");
  criteria.push("Evidence: Public profile + warm path check");

  return {
    id: `search_${Date.now()}`,
    query: q,
    kind: inferred,
    criteria,
    matches,
    at: "Just now",
  };
}
