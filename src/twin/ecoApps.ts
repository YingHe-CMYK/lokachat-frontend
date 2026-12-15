import { tr } from "../i18n";

export interface EcoAppCategory {
  id: string;
  labelZh: string;
  labelEn: string;
  prompts: { labelZh: string; labelEn: string; promptZh: string; promptEn: string }[];
}

export interface EcoApp {
  id: "lokaworld" | "round-exchange" | "distribution";
  nameZh: string;
  nameEn: string;
  taglineZh: string;
  taglineEn: string;
  heroZh: string;
  heroEn: string;
  placeholderZh: string;
  placeholderEn: string;
  url?: string;
  status: "live" | "in_dev";
  accent: string;
  gradient: string;
  permissions: { titleZh: string; titleEn: string; descZh: string; descEn: string }[];
  categories: EcoAppCategory[];
}

export const ECO_APPS: EcoApp[] = [
  {
    id: "lokaworld",
    nameZh: "LokaWorld",
    nameEn: "LokaWorld",
    taglineZh: "数字分身社交与生态世界",
    taglineEn: "Digital Twin social & ecosystem world",
    heroZh: "LokaWorld · 让你的分身在生态世界持续活跃",
    heroEn: "LokaWorld · Let your Twin explore & connect across the ecosystem",
    placeholderZh: "欢迎使用 LokaWorld 应用，告诉分身你想探索的场景、人物或生态活动…",
    placeholderEn: "Welcome to LokaWorld — tell your Twin which worlds, people, or events to explore…",
    url: "https://lokaworld.vercel.app/",
    status: "in_dev",
    accent: "#7cb8ff",
    gradient: "linear-gradient(135deg, #3b82f6, #6366f1)",
    permissions: [
      {
        titleZh: "同步分身画像与偏好上下文",
        titleEn: "Sync Twin persona & preference context",
        descZh: "允许 LokaWorld 读取分身的公开介绍与兴趣标签，代表你参与世界互动",
        descEn: "Allow LokaWorld to read public Twin persona & interest tags for world interactions",
      },
      {
        titleZh: "接收生态动态与主动提醒",
        titleEn: "Receive ecosystem updates & alerts",
        descZh: "当世界内出现与你相关的分身或活动时，自动推送回 LokaChat",
        descEn: "Push relevant Twin encounters and world events back to LokaChat",
      },
    ],
    categories: [
      {
        id: "explore",
        labelZh: "世界探索",
        labelEn: "Explore",
        prompts: [
          {
            labelZh: "推荐匹配我的分身",
            labelEn: "Match similar Twins",
            promptZh: "帮我在 LokaWorld 里找几位和我方向最契合的数字分身，说明推荐理由。",
            promptEn: "Find Digital Twins in LokaWorld whose focus matches mine and explain why.",
          },
          {
            labelZh: "今日热门话题",
            labelEn: "Trending rooms",
            promptZh: "总结今天 LokaWorld 里最值得关注的 3 个讨论话题或活动。",
            promptEn: "Summarize the top 3 discussions or events happening in LokaWorld today.",
          },
          {
            labelZh: "生成我的世界名片",
            labelEn: "Draft world bio",
            promptZh: "结合我的 15 维识海记忆，帮我写一段适合展示在 LokaWorld 的个人分身简介。",
            promptEn: "Draft a crisp LokaWorld bio for my Twin based on my 15D Memory Sea.",
          },
        ],
      },
      {
        id: "social",
        labelZh: "分身社交",
        labelEn: "Twin Social",
        prompts: [
          {
            labelZh: "发起分身破冰",
            labelEn: "Start Twin intro",
            promptZh: "帮我草拟一段自然的 LokaWorld 分身破冰开场白，适合认识 AI 创业者。",
            promptEn: "Draft a natural LokaWorld Twin icebreaker for meeting AI founders.",
          },
          {
            labelZh: "整理近期互动",
            labelEn: "Recap interactions",
            promptZh: "帮我复盘最近在 LokaWorld 认识的关键人物，标出值得深入合作的。",
            promptEn: "Recap recent LokaWorld encounters and highlight the strongest potential collaborators.",
          },
        ],
      },
      {
        id: "events",
        labelZh: "活动与任务",
        labelEn: "Events",
        prompts: [
          {
            labelZh: "筛选本周活动",
            labelEn: "Filter this week",
            promptZh: "帮我挑出本周 LokaWorld 中与 AI Agent / 投融资最相关的在线活动。",
            promptEn: "Filter this week's LokaWorld events most relevant to AI Agents and fundraising.",
          },
          {
            labelZh: "代我做活动纪要",
            labelEn: "Summarize session",
            promptZh: "整理一场 LokaWorld 主题分享的核心要点，并提炼 3 条可执行建议。",
            promptEn: "Summarize a LokaWorld session into key takeaways and 3 actionable next steps.",
          },
        ],
      },
    ],
  },
  {
    id: "round-exchange",
    nameZh: "Loka 现金流交易所",
    nameEn: "Loka Round Exchange",
    taglineZh: "现金流轮次资产 · 智能询价与交易助手",
    taglineEn: "Cashflow rounds · pricing & trading desk",
    heroZh: "Loka 现金流交易所 · 你的专属 AI 交易与风控助手",
    heroEn: "Loka Round Exchange · Your AI Cashflow Trading & Risk Desk",
    placeholderZh: "欢迎使用现金流交易所应用，请输入你想筛选的轮次、收益率或风控条件…",
    placeholderEn: "Welcome to Round Exchange — ask to screen rounds, model yield, or check risk…",
    url: "https://loka-round-exchange.pages.dev/",
    status: "in_dev",
    accent: "#6ee7b7",
    gradient: "linear-gradient(135deg, #10b981, #0ea5e9)",
    permissions: [
      {
        titleZh: "读取风险偏好与资金上限",
        titleEn: "Read risk profile & budget guardrails",
        descZh: "按你在分身中设定的风险习惯筛选现金流轮次，超出阈值必须你本人确认",
        descEn: "Filter cashflow rounds by your Twin's risk preferences; actions above limits require approval",
      },
      {
        titleZh: "推送新轮次与价格异动",
        titleEn: "Push new rounds & price alerts",
        descZh: "当现金流交易所出现符合条件的新轮次或折价机会时实时通知你",
        descEn: "Notify you in real time when matching rounds or yield opportunities open",
      },
    ],
    categories: [
      {
        id: "rounds",
        labelZh: "轮次筛选",
        labelEn: "Screen Rounds",
        prompts: [
          {
            labelZh: "高收益稳健轮次",
            labelEn: "Top yield rounds",
            promptZh: "按我偏好的稳健风格，帮我筛选当前现金流交易所里最值得关注的轮次机会，并列出核心指标。",
            promptEn: "Screen the strongest risk-adjusted rounds on Round Exchange matching my preferences.",
          },
          {
            labelZh: "对比两笔挂单",
            labelEn: "Compare two lots",
            promptZh: "帮我从回本周期、年化收益率、底层现金流稳定性三个维度，对比两笔现金流轮次标的。",
            promptEn: "Compare two cashflow rounds across payback period, annualized yield, and cashflow stability.",
          },
          {
            labelZh: "新上线标的速览",
            labelEn: "New listings brief",
            promptZh: "给我一份现金流交易所最新上线项目的 1 分钟投研简报。",
            promptEn: "Give me a 1-minute research brief on the latest listings on Round Exchange.",
          },
        ],
      },
      {
        id: "yield",
        labelZh: "收益测算",
        labelEn: "Yield Model",
        prompts: [
          {
            labelZh: "回本周期测算",
            labelEn: "Payback calculator",
            promptZh: "假设投入 5 万美元参与一个 12 个月分红轮次，帮我测算保守/中性/乐观三种情景下的现金流回本曲线。",
            promptEn: "Model conservative, base, and upside payback curves for a $50k 12-month cashflow round.",
          },
          {
            labelZh: "组合仓位建议",
            labelEn: "Portfolio allocation",
            promptZh: "帮我设计一个兼顾流动性与稳定现金流回款的分散配置方案。",
            promptEn: "Design a diversified allocation across short-term and higher-yield cashflow rounds.",
          },
        ],
      },
      {
        id: "risk",
        labelZh: "风控核查",
        labelEn: "Risk Check",
        prompts: [
          {
            labelZh: "项目现金流尽调清单",
            labelEn: "Cashflow DD checklist",
            promptZh: "给出一份评估现金流交易所挂牌项目的 5 项核心尽调清单，重点标出红旗风险。",
            promptEn: "Generate a 5-point cashflow due diligence checklist with key red flags.",
          },
          {
            labelZh: "设置异动预警规则",
            labelEn: "Set alert rules",
            promptZh: "帮我拟定一套现金流轮次的自动监控预警规则（含折价触发、回款延迟提醒）。",
            promptEn: "Draft automated alert rules for round discounts and repayment anomalies.",
          },
        ],
      },
    ],
  },
  {
    id: "distribution",
    nameZh: "Loka 宣传分发",
    nameEn: "Loka Distribution",
    taglineZh: "AI 生成宣传视频 · 一键分发至多平台",
    taglineEn: "AI promo video studio & multi-platform distribution",
    heroZh: "Loka 宣传分发 · 从创意脚本到全平台自动分发",
    heroEn: "Loka Distribution · From AI Video Creation to Multi-Platform Publishing",
    placeholderZh: "欢迎使用宣传分发应用，请输入你想推广的产品卖点、目标人群或分发平台…",
    placeholderEn: "Welcome to Distribution — describe your product hook, audience, or target channels…",
    status: "in_dev",
    accent: "#c084fc",
    gradient: "linear-gradient(135deg, #a855f7, #ec4899)",
    permissions: [
      {
        titleZh: "读取品牌语调与产品素材",
        titleEn: "Read brand voice & product context",
        descZh: "结合分身记忆中的产品定位与表达风格，生成更贴合你口吻的宣传脚本与视频",
        descEn: "Use your Twin's product context and tone to craft authentic scripts and videos",
      },
      {
        titleZh: "多平台分发排期管理（开发中）",
        titleEn: "Multi-platform scheduling (In development)",
        descZh: "后续支持生成成片后一键定时分发到 X / YouTube Shorts / 抖音 / 小红书 / 视频号",
        descEn: "Soon: publish generated videos directly to X, YouTube Shorts, TikTok, and Xiaohongshu",
      },
    ],
    categories: [
      {
        id: "video",
        labelZh: "视频创作",
        labelEn: "Video Studio",
        prompts: [
          {
            labelZh: "30秒产品宣传片脚本",
            labelEn: "30s promo script",
            promptZh: "帮我写一条 30 秒的 LokaChat AI 分身爆款宣传短视频脚本，包含前 3 秒钩子、画面分镜和字幕。",
            promptEn: "Write a 30s high-retention promo video script for LokaChat Twin with a 3s hook and storyboard.",
          },
          {
            labelZh: "功能发布演示分镜",
            labelEn: "Launch storyboard",
            promptZh: "针对「AI 分身自动找人 + 自动外联」新功能，生成一套 5 镜头的口播+录屏宣传分镜。",
            promptEn: "Create a 5-scene voiceover + screen-capture storyboard launching our AI People Finder.",
          },
          {
            labelZh: "口播提词稿",
            labelEn: "Founder talking points",
            promptZh: "按创始人自然聊天口吻，写一段 60 秒的产品介绍口播稿。",
            promptEn: "Write a natural 60-second founder talking-head script introducing our product.",
          },
        ],
      },
      {
        id: "channels",
        labelZh: "多平台分发",
        labelEn: "Multi-Platform",
        prompts: [
          {
            labelZh: "一鱼多吃改写矩阵",
            labelEn: "Cross-platform pack",
            promptZh: "把一条核心宣传视频分别改写成适配 X (Twitter)、YouTube Shorts、小红书、视频号的标题、正文与标签。",
            promptEn: "Adapt one core promo video into tailored titles, captions, and hashtags for X, Shorts, and Xiaohongshu.",
          },
          {
            labelZh: "本周分发排期表",
            labelEn: "Weekly schedule",
            promptZh: "帮我规划一份 7 天的多平台内容分发排期表，覆盖预热、上线、案例拆解三个阶段。",
            promptEn: "Plan a 7-day multi-platform distribution calendar covering teaser, launch, and case study.",
          },
        ],
      },
      {
        id: "growth",
        labelZh: "爆款复盘",
        labelEn: "Growth Review",
        prompts: [
          {
            labelZh: "优化前3秒完播率",
            labelEn: "Fix 3s hook",
            promptZh: "给我 5 个不同风格的前 3 秒开头钩子（反常识型、痛点型、数据冲击型），提升短视频完播率。",
            promptEn: "Give me 5 opening 3-second hooks (contrarian, pain-point, stat-led) to boost retention.",
          },
          {
            labelZh: "评论区引流话术",
            labelEn: "Comment CTA",
            promptZh: "设计 3 套适合放在视频评论区置顶的转化引流话术，引导观众体验 Loka 分身。",
            promptEn: "Write 3 pinned comment CTAs that drive viewers to try Loka Digital Twin.",
          },
        ],
      },
    ],
  },
];

export function getEcoApp(id: string | null | undefined): EcoApp | null {
  if (!id) return null;
  return ECO_APPS.find((a) => a.id === id) ?? null;
}

export function appDisplayName(app: EcoApp) {
  return tr(app.nameZh, app.nameEn);
}
