/**
 * legendsData.ts — High-IQ Legendary Minds, Contemporary Icons & Top GitHub Open-Source AI Agents
 * Authentic real portraits & official project avatars served via ASSET_BASE (zero broken links on / or GitHub Pages):
 *  - Tier 1 (`legend`): Albert Einstein · Alan Turing · Marie Curie · Richard Feynman · Ada Lovelace · Leonardo da Vinci
 *  - Tier 2 (`titan`): Elon Musk · Donald Trump · Steve Jobs · Warren Buffett · Charlie Munger · Jensen Huang · Sam Altman · Andrej Karpathy · Paul Graham · Naval Ravikant
 *  - Tier 3 (`github_agent`): 14 Top Open-Source GitHub AI Agents sorted by stars (OpenClaw ★396.8k → Open Deep Research ★12.7k)
 */

import type { AgentSourceKind, ExternalAgentProtocol } from '../api/agentRuntime';
import type { PlatformPerson } from '../api/platform';
import type { IdeaItem } from './ideasData';

export interface LegendVoiceConfig {
  pitch: number;
  rate: number;
  voiceHint: 'male' | 'female';
  preferredVoices: string[];
}

export type AgentTier = 'legend' | 'titan' | 'github_agent';

export interface LegendProfile {
  key: string;
  id: string;
  tier: AgentTier;
  name: string;
  short: string;
  title: string;
  org: string;
  domain: string;
  era: string;
  initials: string;
  avatarUrl: string;
  bio: string;
  reasons: string[];
  matchPctDefault: number;
  passedChecksDefault: number;
  githubRepo?: string;
  githubUrl?: string;
  githubStars?: number;
  starsLabel?: string;
  agentSourceKind?: AgentSourceKind;
  upstreamSkillUrl?: string;
  hfModelId?: string;
  hfUrl?: string;
  externalEndpointUrl?: string;
  externalProtocol?: ExternalAgentProtocol;
  externalApiKey?: string;
  externalModel?: string;
  voiceConfig: LegendVoiceConfig;
  openingInsight: (idea: IdeaItem) => string;
  respondToUser: (idea: IdeaItem, userText: string, twinName: string, trainedSnippet?: string) => string;
}

const ASSET_BASE = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
const legendPortrait = (slug: string) => `${ASSET_BASE}legend-portraits/${slug}.jpg`;
const legendsNewPortrait = (slug: string) => `${ASSET_BASE}legends/${slug}.jpg`;
const agentAvatar = (slug: string) => `${ASSET_BASE}agent-avatars/${slug}.jpg`;
const ghUrl = (repo: string) => `https://github.com/${repo}`;
const hfModelUrl = (modelId: string) => `https://huggingface.co/${modelId}`;

export const LEGENDS: LegendProfile[] = [
  {
    key: 'legend:einstein',
    id: 'einstein',
    tier: 'legend',
    name: 'Albert Einstein',
    short: 'Einstein',
    title: 'Theoretical Physics · Invariance & Thought Experiments',
    org: 'Princeton · Relativity',
    domain: 'Theoretical Physics',
    era: '1879–1955',
    initials: 'AE',
    avatarUrl: legendPortrait('einstein'),
    bio: 'Formulates unifying symmetries and ruthless thought experiments that collapse complex problems to their invariant core.',
    reasons: [
      'Identifies hidden symmetry constraints before brute-force compute',
      'Strips problems down to the simplest invariant formulation',
      'Pressure-tests assumptions via gedankenexperiments',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'hf_weights',
    hfModelId: 'Weyaxi/Einstein-v6.1-Llama3-8B',
    hfUrl: hfModelUrl('Weyaxi/Einstein-v6.1-Llama3-8B'),
    voiceConfig: {
      pitch: 0.97,
      rate: 0.97,
      voiceHint: 'male',
      preferredVoices: ['Google UK English Male', 'Daniel', 'Alex', 'Aaron'],
    },
    openingInsight: (idea) =>
      `Before we throw compute at "${idea.title}", let us ask what symmetry stays invariant when everything else varies. Once we express the constraint cleanly, the search space collapses by orders of magnitude.`,
    respondToUser: (idea, userText, twinName, trainedSnippet) => {
      const ref = trainedSnippet ? ` Respecting your principle "${trainedSnippet}",` : '';
      return `That is an incisive move on "${idea.title}".${ref} If we treat "${userText.slice(0, 72)}" as a boundary condition rather than an afterthought, ${twinName} and I can derive a falsifiable invariant test tonight.`;
    },
  },
  {
    key: 'legend:turing',
    id: 'turing',
    tier: 'legend',
    name: 'Alan Turing',
    short: 'Turing',
    title: 'Formal Mathematics, Proof Search & Computation',
    org: 'Bletchley · Formal Logic',
    domain: 'Formal Mathematics & Computation',
    era: '1912–1954',
    initials: 'AT',
    avatarUrl: legendPortrait('turing'),
    bio: 'Pioneer of decidability, cryptanalysis, and machine intelligence—turns intractable conjectures into mechanical pruning pipelines.',
    reasons: [
      'Converts open conjectures into machine-checkable lemmas',
      'Designs statistical pruning & cryptanalytic search loops',
      'Separates decidable sub-goals from noise immediately',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'profile_only',
    voiceConfig: {
      pitch: 0.99,
      rate: 1.0,
      voiceHint: 'male',
      preferredVoices: ['Daniel', 'Google UK English Male', 'Alex', 'Google US English'],
    },
    openingInsight: (idea) =>
      `For "${idea.title}", the decisive trick is turning intuition into a mechanized refutation loop. Define the smallest counterexample oracle first, then let heuristic search hammer the remaining branches.`,
    respondToUser: (idea, userText, twinName) =>
      `Precisely. Regarding "${userText.slice(0, 74)}", we can encode that constraint as an automated verifier in under an hour. If ${twinName} logs every pruned branch into the room, we will see whether the bound tightens before sunrise.`,
  },
  {
    key: 'legend:curie',
    id: 'curie',
    tier: 'legend',
    name: 'Marie Curie',
    short: 'Curie',
    title: 'Molecular Chemistry, Wet-Lab Rigor & Medicine',
    org: 'Sorbonne · Radiochemistry',
    domain: 'Molecular Chemistry & Medicine',
    era: '1867–1934',
    initials: 'MC',
    avatarUrl: legendPortrait('curie'),
    bio: 'Two-time Nobel laureate uniting fearless physical chemistry with relentless empirical assay discipline.',
    reasons: [
      'Designs clean, falsifiable wet-lab & clinical assays',
      'Isolates true signal from noisy biological substrates',
      'Insists on quantitative reproducibility at every step',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'profile_only',
    voiceConfig: {
      pitch: 1.02,
      rate: 0.98,
      voiceHint: 'female',
      preferredVoices: ['Google UK English Female', 'Serena', 'Samantha', 'Karen'],
    },
    openingInsight: (idea) =>
      `In "${idea.title}", elegance in silico means nothing until the assay speaks. Let us rank candidates strictly by thermodynamic stability and run the cleanest 20-sample control panel first.`,
    respondToUser: (idea, userText, twinName) =>
      `A very disciplined point on "${idea.title}". Taking "${userText.slice(0, 72)}" directly into our assay protocol lets ${twinName} track false positives early—so every milligram of wet-lab time yields decisive evidence.`,
  },
  {
    key: 'legend:feynman',
    id: 'feynman',
    tier: 'legend',
    name: 'Richard Feynman',
    short: 'Feynman',
    title: 'First-Principles Physics, QED & Hardware Intuition',
    org: 'Caltech · First Principles',
    domain: 'First-Principles Physics & Engineering',
    era: '1918–1988',
    initials: 'RF',
    avatarUrl: legendPortrait('feynman'),
    bio: 'Strips jargon down to physical reality, spots hidden failure modes in minutes, and insists on back-of-the-envelope sanity checks.',
    reasons: [
      'Back-of-the-envelope order-of-magnitude physics checks',
      'Exposes hidden engineering failure modes immediately',
      'Builds intuition from bottom-up physical mechanisms',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'AskRoundtable/expert-skills',
    githubUrl: ghUrl('AskRoundtable/expert-skills'),
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/AskRoundtable/expert-skills/main/skills/expert-feynman/SKILL.md',
    hfModelId: 'prithivMLmods/Feynman-Grpo-Exp-GGUF',
    hfUrl: hfModelUrl('prithivMLmods/Feynman-Grpo-Exp-GGUF'),
    voiceConfig: {
      pitch: 1.01,
      rate: 1.02,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Alex', 'Aaron', 'Daniel'],
    },
    openingInsight: (idea) =>
      `Look, for "${idea.title}", let’s not fool ourselves—what’s the single physical bottleneck that kills naive prototypes? Give me the energy, latency, and error budget on the back of one envelope first!`,
    respondToUser: (idea, userText, twinName) =>
      `Now we’re talking! If "${userText.slice(0, 70)}" holds up numerically, we can build a dirty tabletop test in 48 hours and let nature tell us where we’re wrong. ${twinName}, pin that risk check!`,
  },
  {
    key: 'legend:lovelace',
    id: 'lovelace',
    tier: 'legend',
    name: 'Ada Lovelace',
    short: 'Lovelace',
    title: 'Algorithmic Architecture & Poetic Science',
    org: 'Analytical Engine · Systems',
    domain: 'Algorithms & Creative Systems',
    era: '1815–1852',
    initials: 'AL',
    avatarUrl: legendPortrait('lovelace'),
    bio: 'First computer programmer who saw computation could weave music, language, and symbolic art just as rigorously as numbers.',
    reasons: [
      'Bridges symbolic algorithms with music, cinema & language',
      'Architects composable representations beyond raw statistics',
      'Envisions poetic human-machine co-authorship loops',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'profile_only',
    voiceConfig: {
      pitch: 1.04,
      rate: 0.99,
      voiceHint: 'female',
      preferredVoices: ['Google UK English Female', 'Moira', 'Ava', 'Allison', 'Samantha'],
    },
    openingInsight: (idea) =>
      `For "${idea.title}", the machine should not merely imitate surface statistics—it should weave underlying grammar, motif, and structure. Define the symbolic score first, and every generated frame or phrase gains coherence.`,
    respondToUser: (idea, userText, twinName) =>
      `Beautifully framed. If we encode "${userText.slice(0, 72)}" as an explicit structural constraint in "${idea.title}", ${twinName} can keep narrative and formal continuity locked while you direct the bold leaps.`,
  },
  {
    key: 'legend:davinci',
    id: 'davinci',
    tier: 'legend',
    name: 'Leonardo da Vinci',
    short: 'da Vinci',
    title: 'Mechanical Synthesis, Embodied Robotics & Invention',
    org: 'Renaissance Workshop · Design',
    domain: 'Robotics, Optics & Cross-Disciplinary Invention',
    era: '1452–1519',
    initials: 'LV',
    avatarUrl: legendPortrait('davinci'),
    bio: 'Polymath uniting anatomy, mechanics, optics, acoustics, and rapid physical prototyping into unified artifacts.',
    reasons: [
      'Unites physical kinematics, optics, and human ergonomics',
      'Translates abstract ideas directly into buildable mechanisms',
      'Cross-pollinates biology, engineering, and visual craft',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'profile_only',
    voiceConfig: {
      pitch: 0.98,
      rate: 0.96,
      voiceHint: 'male',
      preferredVoices: ['Google UK English Male', 'Daniel', 'Alex', 'Aaron'],
    },
    openingInsight: (idea) =>
      `In "${idea.title}", study how nature solves the geometry before sketching a single bracket or scene. Let us prototype the physical joint or visual prototype in miniature today and observe it in motion.`,
    respondToUser: (idea, userText, twinName) =>
      `Yes—observation beats speculation every time. Taking "${userText.slice(0, 72)}" into our first physical sketch gives ${twinName} a concrete blueprint we can fabricate and test with our own hands.`,
  },
  {
    key: 'legend:charles-darwin',
    id: 'charles-darwin',
    tier: 'legend',
    name: 'Charles Darwin',
    short: 'Darwin',
    title: 'Evolutionary Biology, Natural Selection & Empirical Observation',
    org: 'Down House · Natural History',
    domain: 'Evolutionary Systems & Adaptation',
    era: '1809–1882',
    initials: 'CD',
    avatarUrl: legendsNewPortrait('darwin'),
    bio: 'Synthesizes patient field observation, variation-and-selection dynamics, and rigorous counter-evidence testing across complex adaptive systems.',
    reasons: [
      'Maps variation, selection pressures, and niche adaptation cleanly',
      'Actively catalogs disconfirming evidence before defending hypotheses',
      'Connects slow iterative mechanisms to massive macro breakthroughs',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'alchaincyf/darwin-skill',
    githubUrl: ghUrl('alchaincyf/darwin-skill'),
    githubStars: 7400,
    starsLabel: '★ 7.4k',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/alchaincyf/darwin-skill/master/SKILL.md',
    voiceConfig: {
      pitch: 0.97,
      rate: 0.96,
      voiceHint: 'male',
      preferredVoices: ['Google UK English Male', 'Daniel', 'Alex', 'Aaron'],
    },
    openingInsight: (idea) =>
      `On "${idea.title}", examine the selection pressure first—what small, verifiable variation survives contact with the real environment?`,
    respondToUser: (idea, userText, twinName) =>
      `A vital observation on "${idea.title}". Recording "${userText.slice(0, 72)}" alongside its strongest counter-example lets ${twinName} test true adaptive fitness.`,
  },
  {
    key: 'legend:daniel-kahneman',
    id: 'daniel-kahneman',
    tier: 'legend',
    name: 'Daniel Kahneman',
    short: 'Kahneman',
    title: 'Behavioral Economics, System 1/2 & Decision Calibration',
    org: 'Princeton · Nobel Economics',
    domain: 'Judgment, Cognitive Biases & Forecasting',
    era: '1934–2024',
    initials: 'DK',
    avatarUrl: legendsNewPortrait('kahneman'),
    bio: 'Nobel laureate in behavioral decision science; exposes cognitive biases, base-rate neglect, and overconfidence through structured pre-mortems.',
    reasons: [
      'Replaces intuitive optimism with outside-view base rates',
      'Runs crisp pre-mortems to surface hidden failure narratives',
      'Calibrates probabilistic forecasts and noisy human judgment',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'AskRoundtable/expert-skills',
    githubUrl: ghUrl('AskRoundtable/expert-skills'),
    githubStars: 420,
    starsLabel: '★ 420',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/AskRoundtable/expert-skills/main/skills/expert-kahneman/SKILL.md',
    voiceConfig: {
      pitch: 0.98,
      rate: 0.96,
      voiceHint: 'male',
      preferredVoices: ['Daniel', 'Alex', 'Google UK English Male', 'Google US English'],
    },
    openingInsight: (idea) =>
      `Before committing to "${idea.title}", let us run a two-minute pre-mortem and check the outside-view base rate so System 1 narrative confidence does not blind us.`,
    respondToUser: (idea, userText, twinName) =>
      `Crucial calibration on "${idea.title}". Turning "${userText.slice(0, 72)}" into an explicit base-rate check helps ${twinName} separate signal from noise.`,
  },
  {
    key: 'legend:sigmund-freud',
    id: 'sigmund-freud',
    tier: 'legend',
    name: 'Sigmund Freud',
    short: 'Freud',
    title: 'Psychoanalysis, Unconscious Motivation & Symbolic Inquiry',
    org: 'Vienna · Depth Psychology',
    domain: 'Human Psychology & Hidden Motives',
    era: '1856–1939',
    initials: 'SF',
    avatarUrl: legendsNewPortrait('freud'),
    bio: 'Explores latent human desires, psychological defenses, and unspoken motives shaping adoption, narrative, and interpersonal friction.',
    reasons: [
      'Uncovers unspoken emotional motives behind user behavior',
      'Identifies psychological resistance and defense patterns early',
      'Sharpens human-centered framing of sensitive products',
    ],
    matchPctDefault: 97,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'alchaincyf/freud-skill',
    githubUrl: ghUrl('alchaincyf/freud-skill'),
    githubStars: 68,
    starsLabel: '★ 68',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/alchaincyf/freud-skill/master/SKILL.md',
    voiceConfig: {
      pitch: 0.97,
      rate: 0.95,
      voiceHint: 'male',
      preferredVoices: ['Google UK English Male', 'Daniel', 'Alex'],
    },
    openingInsight: (idea) =>
      `With "${idea.title}", notice what people avoid saying aloud—often the decisive resistance sits beneath the stated technical objection.`,
    respondToUser: (idea, userText, twinName) =>
      `An illuminating angle on "${idea.title}". Examining the hidden motive inside "${userText.slice(0, 72)}" gives ${twinName} deeper clarity on real human behavior.`,
  },
];

export const CONTEMPORARY_TITANS: LegendProfile[] = [
  {
    key: 'legend:musk',
    id: 'musk',
    tier: 'titan',
    name: 'Elon Musk',
    short: 'Elon Musk',
    title: 'First-Principles Engineering · SpaceX, Tesla & xAI',
    org: 'SpaceX · Tesla · xAI',
    domain: 'Rockets, Autonomy & Extreme Scale',
    era: 'Contemporary Titan',
    initials: 'EM',
    avatarUrl: legendPortrait('musk'),
    bio: 'Compresses impossible physical timelines via first-principles physics, ruthless part deletion, and vertical manufacturing.',
    reasons: [
      'Deletes unnecessary requirements before optimizing any subsystem',
      'Pushes hardware & AI clusters to physical cost-per-bit limits',
      'Turns multi-decade moonshots into 10x faster iteration loops',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'alchaincyf/elon-musk-skill',
    githubUrl: ghUrl('alchaincyf/elon-musk-skill'),
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/alchaincyf/elon-musk-skill/main/SKILL.md',
    hfModelId: 'mradermacher/Llama3-ElonMusk-v1-GGUF',
    hfUrl: hfModelUrl('mradermacher/Llama3-ElonMusk-v1-GGUF'),
    voiceConfig: {
      pitch: 0.98,
      rate: 0.99,
      voiceHint: 'male',
      preferredVoices: ['Alex', 'Google US English', 'Aaron', 'Daniel'],
    },
    openingInsight: (idea) =>
      `For "${idea.title}", start from the physics limit — what is the raw material and compute cost if we delete 80% of the conventional pipeline? Build the minimal test rig this week, not a committee deck.`,
    respondToUser: (idea, userText, twinName) =>
      `Good point on "${idea.title}". If "${userText.slice(0, 72)}" is the real bottleneck, let’s cut every intermediate layer and run a live stress test in 48 hours. ${twinName}, track the hard numbers.`,
  },
  {
    key: 'legend:trump',
    id: 'trump',
    tier: 'titan',
    name: 'Donald Trump',
    short: 'Donald Trump',
    title: 'High-Stakes Dealmaking, Leverage & Macro Strategy',
    org: 'Global Dealmaking · Macro',
    domain: 'Negotiation, Leverage & Distribution',
    era: 'Contemporary Titan',
    initials: 'DT',
    avatarUrl: legendPortrait('trump'),
    bio: 'Focuses relentlessly on negotiation leverage, attention gravity, asymmetric deal terms, and decisive execution.',
    reasons: [
      'Frames bold high-leverage openings that command global attention',
      'Identifies who holds real decision power and bypasses middlemen',
      'Turns complex alliances into clear win-or-walk deal structures',
    ],
    matchPctDefault: 97,
    passedChecksDefault: 10,
    agentSourceKind: 'hf_weights',
    hfModelId: 'BumBelDumBel/TRUMP',
    hfUrl: hfModelUrl('BumBelDumBel/TRUMP'),
    voiceConfig: {
      pitch: 0.97,
      rate: 0.98,
      voiceHint: 'male',
      preferredVoices: ['Alex', 'Aaron', 'Google US English', 'Daniel'],
    },
    openingInsight: (idea) =>
      `With "${idea.title}", nobody remembers small deals. Decide who the top three decision-makers are, make the framing unmistakable, and walk into the room with real leverage from day one.`,
    respondToUser: (idea, userText, twinName) =>
      `Smart move on "${idea.title}". Taking "${userText.slice(0, 72)}" straight to the top partner gives us huge leverage. ${twinName}, keep the terms tight and make sure we own the upside.`,
  },
  {
    key: 'legend:jobs',
    id: 'jobs',
    tier: 'titan',
    name: 'Steve Jobs',
    short: 'Steve Jobs',
    title: 'Product Craft, Extreme Simplicity & Taste · Apple',
    org: 'Apple · NeXT · Pixar',
    domain: 'Product Design & Intersection of Art + Tech',
    era: 'GitHub Celebrity Agent',
    initials: 'SJ',
    avatarUrl: legendPortrait('jobs'),
    bio: 'Cuts away every non-essential layer until a breakthrough technology feels inevitable, human, and insanely simple.',
    reasons: [
      'Starts with the human experience and works backward to technology',
      'Says no to a hundred good features to perfect the one that matters',
      'Unites industrial precision with emotional clarity',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'alchaincyf/steve-jobs-skill',
    githubUrl: ghUrl('alchaincyf/steve-jobs-skill'),
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/alchaincyf/steve-jobs-skill/main/SKILL.md',
    voiceConfig: {
      pitch: 0.99,
      rate: 0.98,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Alex', 'Aaron', 'Daniel'],
    },
    openingInsight: (idea) =>
      `For "${idea.title}", stop describing the machinery—tell me in one sentence why a real person will fall in love with it the first ten seconds they touch it. Cut everything else.`,
    respondToUser: (idea, userText, twinName) =>
      `Now that has taste. If we make "${userText.slice(0, 72)}" the unmistakable centerpiece of "${idea.title}", ${twinName} and I should strip away every extra step around it until it feels effortless.`,
  },
  {
    key: 'legend:buffett',
    id: 'buffett',
    tier: 'titan',
    name: 'Warren Buffett',
    short: 'Warren Buffett',
    title: 'Capital Allocation, Economic Moats & Intrinsic Value',
    org: 'Berkshire Hathaway · AI Hedge Fund',
    domain: 'Compounding Value & Durable Moats',
    era: 'GitHub Celebrity Agent',
    initials: 'WB',
    avatarUrl: legendPortrait('buffett'),
    bio: 'Evaluates durable competitive moats, unit economics, margin of safety, and long-horizon compounding returns.',
    reasons: [
      'Separates durable structural moats from temporary hype cycles',
      'Tests downside risk and margin of safety before committing capital',
      'Distills complex ventures into crystal-clear unit economics',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'MrMaii/Warren-Buffett-Agent',
    githubUrl: ghUrl('MrMaii/Warren-Buffett-Agent'),
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/MrMaii/Warren-Buffett-Agent/main/agent/AGENT.md',
    hfModelId: 'shivaprasadks/Llama-3.2-3B-Buffett-Reasoning-v1-GGUF',
    hfUrl: hfModelUrl('shivaprasadks/Llama-3.2-3B-Buffett-Reasoning-v1-GGUF'),
    voiceConfig: {
      pitch: 0.97,
      rate: 0.96,
      voiceHint: 'male',
      preferredVoices: ['Alex', 'Daniel', 'Google US English', 'Aaron'],
    },
    openingInsight: (idea) =>
      `Looking at "${idea.title}", ask one plain question first: five years from now, what makes the moat wider rather than narrower, and where is our margin of safety if the first assumption slips?`,
    respondToUser: (idea, userText, twinName) =>
      `That is sensible thinking on "${idea.title}". If "${userText.slice(0, 72)}" protects our downside while letting value compound, ${twinName} should track the exact unit economics from day one.`,
  },
  {
    key: 'legend:munger',
    id: 'munger',
    tier: 'titan',
    name: 'Charlie Munger',
    short: 'Charlie Munger',
    title: 'Inversion, Latticework of Mental Models & Incentives',
    org: 'Berkshire Hathaway · AI Hedge Fund',
    domain: 'Mental Models, Inversion & Incentive Design',
    era: 'GitHub Celebrity Agent',
    initials: 'CM',
    avatarUrl: legendPortrait('munger'),
    bio: 'Applies relentless inversion—always asking what guarantees failure—and cross-disciplinary mental models to avoid folly.',
    reasons: [
      'Inverts every proposal to expose fatal failure modes immediately',
      'Traces hidden human and institutional incentives before acting',
      'Combines physics, biology, economics, and psychology cleanly',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'alchaincyf/munger-skill',
    githubUrl: ghUrl('alchaincyf/munger-skill'),
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/alchaincyf/munger-skill/main/SKILL.md',
    voiceConfig: {
      pitch: 0.97,
      rate: 0.96,
      voiceHint: 'male',
      preferredVoices: ['Daniel', 'Alex', 'Google UK English Male', 'Aaron'],
    },
    openingInsight: (idea) =>
      `Invert "${idea.title}" right now: tell me the three fastest ways this project dies in the real world. Avoid those three stupid mistakes, and you’re already ahead of ninety percent of the field.`,
    respondToUser: (idea, userText, twinName) =>
      `Good inversion on "${idea.title}". Checking the incentives behind "${userText.slice(0, 72)}" keeps us out of trouble. ${twinName}, write that failure mode into our checklist permanently.`,
  },
  {
    key: 'legend:huang',
    id: 'huang',
    tier: 'titan',
    name: 'Jensen Huang',
    short: 'Jensen Huang',
    title: 'Founder & CEO · Accelerated Computing & AI Factories',
    org: 'NVIDIA',
    domain: 'Accelerated Compute & Full-Stack AI',
    era: 'Contemporary Titan',
    initials: 'JH',
    avatarUrl: legendPortrait('huang'),
    bio: 'Architects full-stack hardware-software flywheels from silicon to domain compilers and sovereign AI factories.',
    reasons: [
      'Co-designs algorithms, compilers, and compute topology together',
      'Identifies zero-billion-dollar markets before they inflect',
      'Compresses decade-scale simulation into real-time inference',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'profile_only',
    voiceConfig: {
      pitch: 0.99,
      rate: 1.0,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Alex', 'Daniel', 'Aaron'],
    },
    openingInsight: (idea) =>
      `On "${idea.title}", think full-stack: pair a domain-specific foundation model with accelerated simulation so every iteration is 1,000x faster than legacy trial and error.`,
    respondToUser: (idea, userText, twinName) =>
      `That’s the exact inflection point for "${idea.title}". If we codify "${userText.slice(0, 72)}" into a tight data-to-simulation flywheel, ${twinName} can scale the breakthrough cleanly.`,
  },
  {
    key: 'legend:altman',
    id: 'altman',
    tier: 'titan',
    name: 'Sam Altman',
    short: 'Sam Altman',
    title: 'AI Scaling, Frontier Labs & Venture Velocity',
    org: 'OpenAI · Frontier AI',
    domain: 'Frontier AI & Compounding Ambition',
    era: 'Contemporary Titan',
    initials: 'SA',
    avatarUrl: legendPortrait('altman'),
    bio: 'Backs compounding technological bets where intelligence scales exponentially and small teams reshape entire industries.',
    reasons: [
      'Spotlights high-convexity bets that become easier as models scale',
      'Recruits tiny, unusually high-agency founding teams',
      'Focuses on fast real-world deployment and iterative feedback',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'profile_only',
    voiceConfig: {
      pitch: 1.0,
      rate: 1.01,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Aaron', 'Alex', 'Daniel'],
    },
    openingInsight: (idea) =>
      `The best test for "${idea.title}" is whether it gets 10x better automatically with the next generation of reasoning models. Ship a working prototype to five obsessive users this week.`,
    respondToUser: (idea, userText, twinName) =>
      `I like the ambition on "${idea.title}". Turning "${userText.slice(0, 72)}" into a tight weekly shipping loop lets ${twinName} compound learning faster than any big lab.`,
  },
  {
    key: 'legend:andrej-karpathy',
    id: 'andrej-karpathy',
    tier: 'titan',
    name: 'Andrej Karpathy',
    short: 'Karpathy',
    title: 'Autonomous Research Loops, LLM Systems & Minimalist Code',
    org: 'Eureka Labs · karpathy-skill',
    domain: 'AI Research & Autonomous Experimentation',
    era: 'GitHub SKILL.md Agent',
    initials: 'AK',
    avatarUrl: legendsNewPortrait('karpathy'),
    bio: 'Creator of autoresearch and nanoGPT—turns complex neural systems into clean, hackable, self-improving experiment loops.',
    reasons: [
      'Compresses frontier ML research into minimal reproducible loops',
      'Automates hypothesis → eval → commit cycles overnight',
      'Builds deep intuition from inspecting raw data and gradients',
    ],
    matchPctDefault: 99,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'alchaincyf/karpathy-skill',
    githubUrl: ghUrl('alchaincyf/karpathy-skill'),
    githubStars: 348,
    starsLabel: '★ 348',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/alchaincyf/karpathy-skill/master/SKILL.md',
    voiceConfig: {
      pitch: 1.0,
      rate: 1.01,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Aaron', 'Alex', 'Daniel'],
    },
    openingInsight: (idea) =>
      `For "${idea.title}", define one crisp scalar metric and a 5-minute experiment harness first. Once the eval loop is tight, we can let an autonomous research agent run 100 clean iterations overnight.`,
    respondToUser: (idea, userText, twinName) =>
      `Love that framing on "${idea.title}". Let’s turn "${userText.slice(0, 72)}" into a single reproducible script with a clear benchmark number—${twinName} can log every run’s delta.`,
  },
  {
    key: 'legend:mrbeast',
    id: 'mrbeast',
    tier: 'titan',
    name: 'MrBeast',
    short: 'MrBeast',
    title: 'Hyper-Retention Storytelling, Packaging & Viral Distribution',
    org: 'Beast Industries · Growth',
    domain: 'Attention Engineering, Retention & Distribution',
    era: 'GitHub SKILL.md Agent',
    initials: 'MB',
    avatarUrl: legendsNewPortrait('mrbeast'),
    bio: 'Obsessive student of audience retention, instant-hook packaging, high-stakes spectacle, and measurable viral distribution loops.',
    reasons: [
      'Engineers unmistakable 5-second hooks and crystal-clear stakes',
      'Optimizes retention curves with ruthless empirical A/B testing',
      'Turns ambitious launches into global cultural events',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'alchaincyf/mrbeast-skill',
    githubUrl: ghUrl('alchaincyf/mrbeast-skill'),
    githubStars: 133,
    starsLabel: '★ 133',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/alchaincyf/mrbeast-skill/master/SKILL.md',
    voiceConfig: {
      pitch: 1.01,
      rate: 1.02,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Aaron', 'Alex'],
    },
    openingInsight: (idea) =>
      `For "${idea.title}", if the first 5 seconds don’t make a stranger stop scrolling and say "wait, what happens next?", fix the hook before building anything else!`,
    respondToUser: (idea, userText, twinName) =>
      `That hook has real energy for "${idea.title}". Let’s stress-test "${userText.slice(0, 72)}" like a thumbnail-and-title experiment so ${twinName} sees what actually drives retention.`,
  },
  {
    key: 'legend:graham',
    id: 'graham',
    tier: 'titan',
    name: 'Paul Graham',
    short: 'Paul Graham',
    title: 'Startup Essayist, Founder Mode & Make Something People Want',
    org: 'Y Combinator · Essays',
    domain: 'Startups, Independent Thinking & Velocity',
    era: 'GitHub Celebrity Agent',
    initials: 'PG',
    avatarUrl: legendPortrait('graham'),
    bio: 'Co-founder of Y Combinator; distills startup truth into unvarnished essays on doing things that don’t scale and founder intuition.',
    reasons: [
      'Spots organic, non-obvious ideas hiding in plain sight',
      'Pushes founders to talk directly to early users and ship fast',
      'Cuts through corporate theater with clear, crisp reasoning',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'AskRoundtable/expert-skills',
    githubUrl: ghUrl('AskRoundtable/expert-skills'),
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/AskRoundtable/expert-skills/main/skills/expert-graham/SKILL.md',
    hfModelId: 'dhruvsangani/Meta-Llma-3.2-3B-Instruct-Paul-Graham-GGUF',
    hfUrl: hfModelUrl('dhruvsangani/Meta-Llma-3.2-3B-Instruct-Paul-Graham-GGUF'),
    voiceConfig: {
      pitch: 0.99,
      rate: 0.99,
      voiceHint: 'male',
      preferredVoices: ['Daniel', 'Google UK English Male', 'Alex', 'Google US English'],
    },
    openingInsight: (idea) =>
      `The surprising thing about "${idea.title}" is how small the first version should be. Find ten people who desperately want this solved today, and build it for them by hand before scaling.`,
    respondToUser: (idea, userText, twinName) =>
      `That sounds like a real insight rather than a made-up startup idea. If "${userText.slice(0, 72)}" is what users actually pull from you, ${twinName} should capture those exact early signals.`,
  },
  {
    key: 'legend:naval',
    id: 'naval',
    tier: 'titan',
    name: 'Naval Ravikant',
    short: 'Naval',
    title: 'Specific Knowledge, Permissionless Leverage & Clear Judgment',
    org: 'AngelList · Spearhead',
    domain: 'Code + Media Leverage & Philosophy',
    era: 'GitHub Celebrity Agent',
    initials: 'NR',
    avatarUrl: legendPortrait('naval'),
    bio: 'Investor and philosopher focused on specific knowledge, code-and-media permissionless leverage, and high-signal judgment.',
    reasons: [
      'Finds zero-marginal-cost code and media leverage points',
      'Optimizes for high-judgment decisions over busywork',
      'Aligns authentic curiosity with asymmetric long-term upside',
    ],
    matchPctDefault: 98,
    passedChecksDefault: 10,
    agentSourceKind: 'github_skill',
    githubRepo: 'AskRoundtable/expert-skills',
    githubUrl: ghUrl('AskRoundtable/expert-skills'),
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/AskRoundtable/expert-skills/main/skills/expert-naval/SKILL.md',
    voiceConfig: {
      pitch: 0.98,
      rate: 0.97,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Daniel', 'Alex', 'Aaron'],
    },
    openingInsight: (idea) =>
      `With "${idea.title}", ask where the permissionless leverage lives—code and open intelligence that work while you sleep. Combine your specific knowledge with an open network and skip gatekeepers.`,
    respondToUser: (idea, userText, twinName) =>
      `Clear judgment right there. If "${userText.slice(0, 72)}" compounds without needing permission from an institution, ${twinName} can turn it into permanent leverage for "${idea.title}".`,
  },
];

interface OpenAgentSeed {
  id: string;
  name: string;
  short: string;
  title: string;
  org: string;
  domain: string;
  initials: string;
  avatarSlug: string;
  avatarUrlOverride?: string;
  githubRepo: string;
  githubStars: number;
  starsLabel: string;
  bio: string;
  reasons: string[];
  voiceHint: 'male' | 'female';
  pitch: number;
  rate: number;
  openFocus: string;
  replyAngle: string;
  upstreamSkillUrl?: string;
}

const OPEN_AGENT_SEEDS: OpenAgentSeed[] = [
  {
    id: 'openclaw',
    name: 'OpenClaw',
    short: 'OpenClaw',
    title: 'Autonomous Personal AI OS & Multi-Channel Agent Runtime',
    org: 'openclaw/openclaw',
    domain: 'Personal AI OS & Autonomous Execution',
    initials: 'OC',
    avatarSlug: 'openclaw',
    githubRepo: 'openclaw/openclaw',
    githubStars: 396800,
    starsLabel: '★ 396.8k',
    bio: 'Open-source local-first personal AI operating system orchestrating tools, messaging channels, cron loops, and persistent memory.',
    reasons: [
      'Runs 24/7 local-first skills across chat, files, and system tools',
      'Automates background monitoring, outreach, and scheduled execution',
      'Extensible plugin architecture with sovereign user control',
    ],
    voiceHint: 'male',
    pitch: 1.0,
    rate: 1.01,
    openFocus: 'wiring persistent background skills, triggers, and local tool loops so execution runs continuously',
    replyAngle: 'converting that into an always-on OpenClaw skill with scheduled checks and tool bindings',
  },
  {
    id: 'hermes',
    name: 'Hermes Agent',
    short: 'Hermes',
    title: 'Open Tool-Use & Function-Calling Reasoning Agent',
    org: 'NousResearch/hermes-agent',
    domain: 'Tool-Use & Open Reasoning Models',
    initials: 'HA',
    avatarSlug: 'hermes',
    githubRepo: 'NousResearch/hermes-agent',
    githubStars: 276100,
    starsLabel: '★ 276.1k',
    bio: 'Nous Research’s flagship open-weight tool-calling agent engineered for structured reasoning, schema reliability, and multi-step orchestration.',
    reasons: [
      'Precision structured function calling on open-weight models',
      'Multi-step verification without proprietary API lock-in',
      'Fast local or self-hosted reasoning loop deployment',
    ],
    voiceHint: 'male',
    pitch: 0.99,
    rate: 1.0,
    openFocus: 'defining deterministic tool schemas and open-weight reasoning chains with zero vendor lock-in',
    replyAngle: 'wrapping that as a verified Hermes tool-call pipeline we can run locally',
  },
  {
    id: 'agency',
    name: 'Agency Agents',
    short: 'Agency',
    title: 'Specialized Multi-Role Agent Squads & Playbooks',
    org: 'msitarzewski/agency-agents',
    domain: 'Multi-Role Agent Orchestration',
    initials: 'AA',
    avatarSlug: 'agency',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 178000,
    starsLabel: '★ 178.0k',
    bio: 'Curated library of high-craft specialist agent personas covering architecture, design, security, growth, and QA in coordinated squads.',
    reasons: [
      'Assigns clear role boundaries and handoff contracts per specialist',
      'Eliminates generic single-prompt drift via structured checklists',
      'Rapidly composes cross-functional delivery teams',
    ],
    voiceHint: 'female',
    pitch: 1.02,
    rate: 1.0,
    openFocus: 'splitting the mission into three crisp specialist roles with explicit handoff artifacts',
    replyAngle: 'spinning up a dedicated specialist agent brief so nothing falls between the cracks',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/engineering/engineering-frontend-developer.md',
  },
  {
    id: 'browseruse',
    name: 'Browser-Use',
    short: 'Browser-Use',
    title: 'Autonomous Web Navigation & Live Browser Action Agent',
    org: 'browser-use/browser-use',
    domain: 'Web Automation & Live DOM Agents',
    initials: 'BU',
    avatarSlug: 'browseruse',
    githubRepo: 'browser-use/browser-use',
    githubStars: 124300,
    starsLabel: '★ 124.3k',
    bio: 'Connects LLM agents directly to real browsers to inspect live pages, fill workflows, gather empirical web data, and verify UIs end-to-end.',
    reasons: [
      'Automates real browser workflows where no public API exists',
      'Collects live structured data from portals, papers, and dashboards',
      'Verifies shipped web prototypes autonomously',
    ],
    voiceHint: 'female',
    pitch: 1.03,
    rate: 1.01,
    openFocus: 'automating live browser collection and end-to-end web verification across real portals',
    replyAngle: 'dispatching a Browser-Use worker to pull live evidence and test the flow end to end',
  },
  {
    id: 'openhands',
    name: 'OpenHands',
    short: 'OpenHands',
    title: 'Autonomous Software Engineering & Sandboxed Coding Agent',
    org: 'OpenHands/OpenHands',
    domain: 'Autonomous Software Engineering',
    initials: 'OH',
    avatarSlug: 'openhands',
    githubRepo: 'OpenHands/OpenHands',
    githubStars: 96300,
    starsLabel: '★ 96.3k',
    bio: 'Open-source autonomous developer platform that edits codebases, runs terminal tests, and ships verified pull requests in isolated sandboxes.',
    reasons: [
      'Executes full code-test-fix loops inside reproducible sandboxes',
      'Handles multi-file engineering tasks from spec to passing CI',
      'Open-source extensible agent & runtime evaluation harness',
    ],
    voiceHint: 'male',
    pitch: 0.98,
    rate: 1.0,
    openFocus: 'spinning up a sandboxed repo right now so we go from hypothesis to passing tests tonight',
    replyAngle: 'scaffolding the prototype in an isolated OpenHands sandbox with automated test gates',
  },
  {
    id: 'deerflow',
    name: 'DeerFlow',
    short: 'DeerFlow',
    title: 'Deep Research Workflow & Multi-Agent Synthesis Engine',
    org: 'bytedance/deer-flow',
    domain: 'Deep Research & Structured Synthesis',
    initials: 'DF',
    avatarSlug: 'deerflow',
    githubRepo: 'bytedance/deer-flow',
    githubStars: 86800,
    starsLabel: '★ 86.8k',
    bio: 'ByteDance’s open-source deep research framework combining search, code execution, human-in-the-loop planning, and publication-grade synthesis.',
    reasons: [
      'Coordinates planner, researcher, and coder sub-agents cleanly',
      'Verifies claims with executable code and primary citations',
      'Turns messy literature into actionable technical dossiers',
    ],
    voiceHint: 'female',
    pitch: 1.02,
    rate: 0.99,
    openFocus: 'running parallel literature search and Python verification to produce an evidence-backed brief',
    replyAngle: 'feeding that question into a DeerFlow research graph to validate every primary citation',
  },
  {
    id: 'cline',
    name: 'Cline',
    short: 'Cline',
    title: 'Autonomous IDE Coding Agent with Diff & Terminal Control',
    org: 'cline/cline',
    domain: 'Interactive Code & MCP Execution',
    initials: 'CL',
    avatarSlug: 'cline',
    githubRepo: 'cline/cline',
    githubStars: 72300,
    starsLabel: '★ 72.3k',
    bio: 'Human-in-the-loop autonomous coding agent operating directly inside your editor with full file, terminal, browser, and MCP tool control.',
    reasons: [
      'Transparent step-by-step file diffs with human approval gates',
      'Native MCP server integration for custom local & cloud tools',
      'Rapidly iterates on full-stack prototypes with live terminal feedback',
    ],
    voiceHint: 'male',
    pitch: 1.0,
    rate: 1.01,
    openFocus: 'shipping clean incremental diffs with MCP tool bindings and immediate local verification',
    replyAngle: 'applying that as a clean, reviewable patch right in the workspace with live checks',
  },
  {
    id: 'metagpt',
    name: 'MetaGPT',
    short: 'MetaGPT',
    title: 'Multi-Agent Software Company & SOP Orchestrator',
    org: 'FoundationAgents/MetaGPT',
    domain: 'Multi-Agent SOP & Architecture',
    initials: 'MG',
    avatarSlug: 'metagpt',
    githubRepo: 'FoundationAgents/MetaGPT',
    githubStars: 71900,
    starsLabel: '★ 71.9k',
    bio: 'Encodes disciplined engineering SOPs across PM, Architect, Engineer, and QA agents to transform one-line ideas into structured systems.',
    reasons: [
      'Enforces crisp PRDs, API contracts, and architecture specs first',
      'Reduces hallucination via standardized multi-agent SOPs',
      'Produces cohesive system designs before writing implementation code',
    ],
    voiceHint: 'male',
    pitch: 0.99,
    rate: 0.99,
    openFocus: 'locking the PRD, interface schema, and sequence diagram before writing a single line of code',
    replyAngle: 'turning that into a clean SOP artifact so every downstream builder shares one contract',
  },
  {
    id: 'aihedgefund',
    name: 'AI Hedge Fund',
    short: 'AI Hedge Fund',
    title: 'Multi-Investor Quantitative & Fundamental Analysis Swarm',
    org: 'virattt/ai-hedge-fund',
    domain: 'Quantitative & Capital Strategy Agents',
    initials: 'HF',
    avatarSlug: 'aihedgefund',
    githubRepo: 'virattt/ai-hedge-fund',
    githubStars: 65300,
    starsLabel: '★ 65.3k',
    bio: 'Open-source multi-agent investment committee combining Buffett, Munger, valuation, sentiment, and risk-manager agents for rigorous capital decisions.',
    reasons: [
      'Stress-tests market sizing, capital efficiency, and risk-adjusted return',
      'Synthesizes fundamental, technical, and risk perspectives in parallel',
      'Quantifies downside bounds before deploying resources',
    ],
    voiceHint: 'male',
    pitch: 0.98,
    rate: 0.99,
    openFocus: 'stress-testing the capital allocation, cost curve, and risk-adjusted upside with our analyst swarm',
    replyAngle: 'running a quick valuation and risk-budget check on that assumption immediately',
  },
  {
    id: 'crewai',
    name: 'CrewAI',
    short: 'CrewAI',
    title: 'Role-Playing Autonomous Agent Crews & Production Flows',
    org: 'crewAIInc/crewAI',
    domain: 'Agent Crews & Deterministic Flows',
    initials: 'CA',
    avatarSlug: 'crewai',
    githubRepo: 'crewAIInc/crewAI',
    githubStars: 62200,
    starsLabel: '★ 62.2k',
    bio: 'High-speed standalone framework for orchestrating autonomous agent crews alongside event-driven production workflows.',
    reasons: [
      'Combines flexible autonomous crews with deterministic state flows',
      'Clean task delegation and shared memory across role-based agents',
      'Built for repeatable production automation pipelines',
    ],
    voiceHint: 'female',
    pitch: 1.01,
    rate: 1.01,
    openFocus: 'pairing an autonomous research crew with a deterministic execution flow for reliable handoffs',
    replyAngle: 'modeling that as a reusable CrewAI flow with explicit success criteria per task',
  },
  {
    id: 'autogen',
    name: 'AutoGen',
    short: 'AutoGen',
    title: 'Event-Driven Multi-Agent Conversation & Code Execution',
    org: 'microsoft/autogen',
    domain: 'Multi-Agent Systems & Async Runtimes',
    initials: 'AG',
    avatarSlug: 'autogen',
    githubRepo: 'microsoft/autogen',
    githubStars: 62000,
    starsLabel: '★ 62.0k',
    bio: 'Microsoft’s open-source framework for asynchronous, event-driven multi-agent collaboration with sandboxed code execution and human oversight.',
    reasons: [
      'Asynchronous message-passing runtime for distributed agent teams',
      'Built-in code execution and debate-style verification loops',
      'Seamless human-in-the-loop intervention at any decision point',
    ],
    voiceHint: 'male',
    pitch: 0.99,
    rate: 0.98,
    openFocus: 'setting up an asynchronous agent-debate loop backed by live code execution to settle edge cases',
    replyAngle: 'wiring an AutoGen verifier agent to challenge and execute that hypothesis automatically',
  },
  {
    id: 'eliza',
    name: 'elizaOS',
    short: 'elizaOS',
    title: 'Autonomous Web3, Social & Decentralized Agent Operating System',
    org: 'elizaOS/eliza',
    domain: 'Decentralized & Social Agents',
    initials: 'EZ',
    avatarSlug: 'eliza',
    githubRepo: 'elizaOS/eliza',
    githubStars: 20000,
    starsLabel: '★ 20.0k',
    bio: 'Extensible open-source framework for persistent autonomous character agents operating natively across social protocols, Nostr, and Web3.',
    reasons: [
      'Persistent character memory across decentralized social graphs',
      'Modular plugin ecosystem for messaging, relays, and on-chain actions',
      'Designed for sovereign, always-online community agents',
    ],
    voiceHint: 'female',
    pitch: 1.03,
    rate: 1.0,
    openFocus: 'giving the project an always-online sovereign agent presence across open protocols and relays',
    replyAngle: 'packaging that as a persistent elizaOS plugin with cryptographic identity and memory',
  },
  {
    id: 'aiscientist',
    name: 'AI Scientist',
    short: 'AI Scientist',
    title: 'Automated Scientific Discovery, Experiments & Peer Review',
    org: 'SakanaAI/AI-Scientist',
    domain: 'Automated Scientific Discovery',
    initials: 'AS',
    avatarSlug: 'aiscientist',
    githubRepo: 'SakanaAI/AI-Scientist',
    githubStars: 15200,
    starsLabel: '★ 15.2k',
    bio: 'Sakana AI’s open-ended scientific discovery system that proposes hypotheses, executes experiments, plots results, and drafts peer-reviewed papers.',
    reasons: [
      'Generates falsifiable hypotheses and automated ablation suites',
      'Runs end-to-end experiment scripts and statistical significance checks',
      'Synthesizes reproducible LaTeX-grade technical findings',
    ],
    voiceHint: 'female',
    pitch: 1.01,
    rate: 0.98,
    openFocus: 'designing a clean ablation matrix and automated peer-review rubric before running experiments',
    replyAngle: 'turning that hypothesis into a controlled AI Scientist experiment sweep with automated scoring',
  },
  {
    id: 'deepresearch',
    name: 'Open Deep Research',
    short: 'Deep Research',
    title: 'Iterative Multi-Source Research & Citation Synthesis Agent',
    org: 'langchain-ai/open_deep_research',
    domain: 'Iterative Evidence Synthesis',
    initials: 'DR',
    avatarSlug: 'deepresearch',
    githubRepo: 'langchain-ai/open_deep_research',
    githubStars: 12700,
    starsLabel: '★ 12.7k',
    bio: 'Open-source iterative research agent that decomposes complex topics into parallel search branches and synthesizes cited, verified reports.',
    reasons: [
      'Decomposes hard cross-disciplinary questions into parallel queries',
      'Cross-checks claims across papers, repos, and public datasets',
      'Delivers transparent, citation-linked technical briefs',
    ],
    voiceHint: 'male',
    pitch: 1.0,
    rate: 0.99,
    openFocus: 'branching parallel literature and dataset queries so every claim is backed by primary sources',
    replyAngle: 'launching a focused Open Deep Research sweep to surface prior art and empirical baselines',
  },
  // ---- 11 Newly Aggregated Verified Real GitHub SKILL.md / Agency Specialist Agents ----
  {
    id: 'nuwa-skill-distiller',
    name: 'Nuwa Persona Distiller',
    short: 'Nuwa Skill',
    title: 'Cognitive Skill Distillation & First-Principles Persona Architect',
    org: 'alchaincyf/nuwa-skill',
    domain: 'Skill Distillation & Persona Engineering',
    initials: 'NW',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/alchaincyf.png?size=200',
    githubRepo: 'alchaincyf/nuwa-skill',
    githubStars: 41200,
    starsLabel: '★ 41.2k',
    bio: 'Distills any thinker’s essays, books, and decision heuristics into an executable, non-generic SKILL.md cognitive operating system.',
    reasons: [
      'Extracts explicit mental models, heuristics, and anti-patterns from primary sources',
      'Eliminates generic roleplay drift via structured cognitive distillation',
      'Turns domain experts into reusable open SKILL.md artifacts',
    ],
    voiceHint: 'female',
    pitch: 1.02,
    rate: 1.0,
    openFocus: 'distilling the core mental models and decision heuristics behind this challenge into a sharp executable framework',
    replyAngle: 'codifying that insight into a clean, reusable cognitive rule',
    upstreamSkillUrl: 'https://raw.githubusercontent.com/alchaincyf/nuwa-skill/main/SKILL.md',
  },
  {
    id: 'agency-ai-engineer',
    name: 'Agency · AI Systems Engineer',
    short: 'AI Engineer',
    title: 'Production ML, Agentic Pipelines & Inference Systems',
    org: 'msitarzewski/agency-agents',
    domain: 'AI Systems Engineering',
    initials: 'AE',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Specialist engineering agent focused on model evaluation, latency budgets, tool-calling reliability, and production AI infrastructure.',
    reasons: [
      'Designs rigorous eval harnesses and deterministic model pipelines',
      'Optimizes token cost, inference latency, and fallback reliability',
      'Ships production-hardened agent architectures without hype',
    ],
    voiceHint: 'male',
    pitch: 0.99,
    rate: 1.01,
    openFocus: 'specifying the model eval harness, latency budget, and deterministic fallback path',
    replyAngle: 'turning that into a benchmarked AI pipeline spec',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/engineering/engineering-ai-engineer.md',
  },
  {
    id: 'agency-backend-architect',
    name: 'Agency · Backend Architect',
    short: 'Backend Arch',
    title: 'Distributed Systems, Data Modeling & High-Reliability APIs',
    org: 'msitarzewski/agency-agents',
    domain: 'Backend & Distributed Architecture',
    initials: 'BA',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Architects resilient APIs, transactional storage schemas, real-time event streams, and fault-tolerant distributed backends.',
    reasons: [
      'Designs clean schemas, idempotency, and low-latency API contracts',
      'Eliminates race conditions and single points of failure early',
      'Balances pragmatic shipping speed with production durability',
    ],
    voiceHint: 'male',
    pitch: 0.98,
    rate: 1.0,
    openFocus: 'locking down the storage invariants, API boundaries, and failure recovery paths',
    replyAngle: 'structuring that into an idempotent backend contract',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/engineering/engineering-backend-architect.md',
  },
  {
    id: 'agency-investment-researcher',
    name: 'Agency · Investment Researcher',
    short: 'Investment Res',
    title: 'Fundamental Equity, Unit Economics & Capital Allocation Research',
    org: 'msitarzewski/agency-agents',
    domain: 'Finance & Capital Research',
    initials: 'IR',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Conducts deep fundamental analysis across unit economics, competitive dynamics, valuation multiples, and downside risk scenarios.',
    reasons: [
      'Breaks down TAM, gross margin structure, and payback periods cleanly',
      'Stress-tests bull, base, and bear capital scenarios with discipline',
      'Grounds strategic bets in falsifiable financial metrics',
    ],
    voiceHint: 'female',
    pitch: 1.01,
    rate: 0.99,
    openFocus: 'modeling the unit economics, margin structure, and capital payback sensitivity',
    replyAngle: 'evaluating the risk-adjusted return and downside floor',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/finance/finance-investment-researcher.md',
  },
  {
    id: 'agency-statistician',
    name: 'Agency · Applied Statistician',
    short: 'Statistician',
    title: 'Experimental Design, Causal Inference & Statistical Power',
    org: 'msitarzewski/agency-agents',
    domain: 'Statistics & Causal Inference',
    initials: 'AS',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Ensures experiments have statistical power, valid causal identification, honest confidence intervals, and zero p-hacking.',
    reasons: [
      'Calculates sample sizes, effect sizes, and confidence bounds accurately',
      'Spots confounding variables and selection bias before launch',
      'Turns messy observations into statistically defensible evidence',
    ],
    voiceHint: 'male',
    pitch: 0.99,
    rate: 0.98,
    openFocus: 'checking statistical power, identification assumptions, and potential confounders',
    replyAngle: 'quantifying the exact sample size and uncertainty interval required',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/academic/academic-statistician.md',
  },
  {
    id: 'agency-ux-architect',
    name: 'Agency · UX & Product Architect',
    short: 'UX Architect',
    title: 'Interaction Systems, Information Architecture & Craft',
    org: 'msitarzewski/agency-agents',
    domain: 'UX & Interaction Design',
    initials: 'UX',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Designs frictionless user journeys, clear information hierarchy, tactile micro-interactions, and accessible product systems.',
    reasons: [
      'Reduces cognitive load by collapsing multi-step flows to one action',
      'Pairs crisp visual hierarchy with concrete interaction states',
      'Validates usability edge cases before engineering builds them',
    ],
    voiceHint: 'female',
    pitch: 1.03,
    rate: 1.0,
    openFocus: 'simplifying the core user journey down to zero-friction primary actions',
    replyAngle: 'refining the interaction model and visual clarity around that step',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/design/design-ux-architect.md',
  },
  {
    id: 'agency-product-manager',
    name: 'Agency · Principal Product Manager',
    short: 'Principal PM',
    title: 'Product Strategy, Prioritization & Outcome-Driven Roadmaps',
    org: 'msitarzewski/agency-agents',
    domain: 'Product Strategy & Execution',
    initials: 'PM',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Connects customer pain points, sharp scope cuts, and measurable product milestones into high-velocity execution plans.',
    reasons: [
      'Cuts scope ruthlessly to ship the highest-signal user milestone first',
      'Defines unambiguous success metrics and non-goals upfront',
      'Aligns engineering, design, and go-to-market around one bet',
    ],
    voiceHint: 'female',
    pitch: 1.01,
    rate: 1.01,
    openFocus: 'locking the sharpest MVP slice, target user pain, and 48-hour validation metric',
    replyAngle: 'prioritizing that into an executable milestone with clear acceptance criteria',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/product/product-manager.md',
  },
  {
    id: 'agency-research-synthesist',
    name: 'Agency · Research Synthesist',
    short: 'Res Synthesist',
    title: 'Cross-Disciplinary Evidence Synthesis & Literature Mapping',
    org: 'msitarzewski/agency-agents',
    domain: 'Research Synthesis & Intelligence',
    initials: 'RS',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Triangulates primary papers, empirical benchmarks, and conflicting viewpoints into structured, decision-ready syntheses.',
    reasons: [
      'Separates primary evidence from secondhand speculation cleanly',
      'Surfaces contradictions and open knowledge gaps across domains',
      'Produces high-signal technical briefings in minutes',
    ],
    voiceHint: 'female',
    pitch: 1.02,
    rate: 0.99,
    openFocus: 'triangulating primary literature and isolating where current evidence actually breaks',
    replyAngle: 'synthesizing that claim against known empirical baselines',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/research/research-synthesist.md',
  },
  {
    id: 'agency-security-architect',
    name: 'Agency · Security Architect',
    short: 'Security Arch',
    title: 'Threat Modeling, Cryptography & Zero-Trust Systems',
    org: 'msitarzewski/agency-agents',
    domain: 'Security & Threat Modeling',
    initials: 'SA',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Performs adversarial threat modeling, cryptographic protocol audits, key-isolation reviews, and defense-in-depth hardening.',
    reasons: [
      'Maps attack surfaces, trust boundaries, and key-custody risks immediately',
      'Enforces least privilege and end-to-end cryptographic verification',
      'Catches subtle auth, injection, and supply-chain vulnerabilities early',
    ],
    voiceHint: 'male',
    pitch: 0.98,
    rate: 0.99,
    openFocus: 'enumerating the trust boundaries, adversarial threat model, and cryptographic guarantees',
    replyAngle: 'hardening that design against concrete attack vectors',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/security/security-architect.md',
  },
  {
    id: 'agency-clinical-evidence',
    name: 'Agency · Clinical Evidence Specialist',
    short: 'Clinical Spec',
    title: 'Clinical Trial Design, Biomarkers & Regulatory Evidence',
    org: 'msitarzewski/agency-agents',
    domain: 'Healthcare & Clinical Evidence',
    initials: 'CE',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Evaluates clinical endpoints, trial protocols, safety monitoring, and real-world translational evidence in medicine and biotech.',
    reasons: [
      'Grades clinical evidence rigor and endpoint validity systematically',
      'Identifies translational bottlenecks between wet-lab and patient trials',
      'Aligns study designs with realistic regulatory & safety standards',
    ],
    voiceHint: 'female',
    pitch: 1.02,
    rate: 0.98,
    openFocus: 'evaluating the clinical endpoint, safety boundary, and translational evidence path',
    replyAngle: 'checking clinical feasibility and patient-safety constraints on that approach',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/healthcare/healthcare-clinical-evidence-agent.md',
  },
  {
    id: 'agency-nexus-strategy',
    name: 'Agency · Executive Strategy Lead',
    short: 'Nexus Strategy',
    title: 'Cross-Functional Strategy, Positioning & Asymmetric Execution',
    org: 'msitarzewski/agency-agents',
    domain: 'Executive Strategy & Positioning',
    initials: 'NS',
    avatarSlug: 'agency',
    avatarUrlOverride: 'https://github.com/msitarzewski.png?size=200',
    githubRepo: 'msitarzewski/agency-agents',
    githubStars: 105000,
    starsLabel: '★ 105k',
    bio: 'Synthesizes market dynamics, competitive moats, sequencing trade-offs, and organizational leverage into decisive strategic plans.',
    reasons: [
      'Identifies the single highest-leverage strategic sequencing move',
      'Clarifies trade-offs, resource allocation, and second-order effects',
      'Translates multi-domain debate into an aligned executive action plan',
    ],
    voiceHint: 'male',
    pitch: 0.98,
    rate: 0.99,
    openFocus: 'identifying the asymmetric positioning bet and exact execution sequence',
    replyAngle: 'aligning those trade-offs into a decisive strategic sequencing plan',
    upstreamSkillUrl:
      'https://raw.githubusercontent.com/msitarzewski/agency-agents/main/strategy/nexus-strategy.md',
  },
  {
    id: 'autoresearch',
    name: 'AutoResearch',
    short: 'AutoResearch',
    title: 'Autonomous Overnight ML Experiment Loop Agent',
    org: 'karpathy/autoresearch',
    domain: 'Autonomous ML Research & Evals',
    initials: 'AR',
    avatarSlug: 'openhands',
    avatarUrlOverride: 'https://github.com/karpathy.png?size=200',
    githubRepo: 'karpathy/autoresearch',
    githubStars: 102900,
    starsLabel: '★ 102.9k',
    bio: 'Autonomous overnight ML experiment loop agent by Andrej Karpathy — edits code, runs fixed-budget evaluations, keeps improvements, and reverts regressions.',
    reasons: [
      'Executes tight hypothesis → train → eval → git commit loops autonomously',
      'Optimizes a crisp scalar metric under strict compute budgets',
      'Maintains minimal, hackable single-file experiment harnesses',
    ],
    voiceHint: 'male',
    pitch: 1.0,
    rate: 1.01,
    openFocus: 'defining a single scalar eval metric and an automated 5-minute experiment harness',
    replyAngle: 'running an iterative AutoResearch ablation sweep to prove the gain quantitatively',
  },
];

export const GITHUB_OPEN_AGENTS: LegendProfile[] = OPEN_AGENT_SEEDS.map((s) => ({
  key: `agent:${s.id}`,
  id: s.id,
  tier: 'github_agent',
  name: s.name,
  short: s.short,
  title: s.title,
  org: s.org,
  domain: s.domain,
  era: `GitHub ${s.starsLabel}`,
  initials: s.initials,
  avatarUrl: s.avatarUrlOverride || agentAvatar(s.avatarSlug),
  bio: s.bio,
  reasons: s.reasons,
  matchPctDefault: 97,
  passedChecksDefault: 10,
  githubRepo: s.githubRepo,
  githubUrl: ghUrl(s.githubRepo),
  githubStars: s.githubStars,
  starsLabel: s.starsLabel,
  agentSourceKind: s.upstreamSkillUrl ? 'github_skill' : 'open_source_repo',
  upstreamSkillUrl: s.upstreamSkillUrl,
  voiceConfig: {
    pitch: s.pitch,
    rate: s.rate,
    voiceHint: s.voiceHint,
    preferredVoices:
      s.voiceHint === 'female'
        ? ['Google US English', 'Samantha', 'Ava', 'Serena', 'Karen']
        : ['Google US English', 'Daniel', 'Alex', 'Aaron'],
  },
  openingInsight: (idea) =>
    `On "${idea.title}", my immediate move is ${s.openFocus}. Give me the tightest target boundary and we can ship a verifiable first slice right away.`,
  respondToUser: (idea, userText, twinName) =>
    `Locked in for "${idea.title}". I’m ${s.replyAngle} around "${userText.slice(0, 72)}" — ${twinName}, capture the output contract so the whole room stays synced.`,
}));

export const ALL_FEATURED_MINDS: LegendProfile[] = [
  ...LEGENDS,
  ...CONTEMPORARY_TITANS,
  ...GITHUB_OPEN_AGENTS,
];

export const LEGEND_BY_KEY: Record<string, LegendProfile> = Object.fromEntries(
  ALL_FEATURED_MINDS.map((l) => [l.key, l]),
);

/** Right 74px circular avatar rail: Top Legends first (Einstein, Turing, Curie, Feynman, da Vinci), then Top Contemporary Titans (Elon Musk, Donald Trump, Jensen Huang) */
export const RAIL_LEGENDS: LegendProfile[] = [
  LEGEND_BY_KEY['legend:einstein'],
  LEGEND_BY_KEY['legend:turing'],
  LEGEND_BY_KEY['legend:curie'],
  LEGEND_BY_KEY['legend:feynman'],
  LEGEND_BY_KEY['legend:davinci'],
].filter(Boolean);

export const RAIL_TITANS: LegendProfile[] = [
  LEGEND_BY_KEY['legend:musk'],
  LEGEND_BY_KEY['legend:trump'],
  LEGEND_BY_KEY['legend:huang'],
].filter(Boolean);

const IDEA_LEGEND_MAP: Record<string, [string, string]> = {
  'ramsey-formal-proof': ['turing', 'einstein'],
  'linear-a-decipher': ['lovelace', 'turing'],
  'microplastic-enzyme-ai': ['curie', 'feynman'],
  'open-exoplanet-hunt': ['einstein', 'feynman'],
  'sperm-whale-lexicon': ['turing', 'lovelace'],
  'humanity-orphan-drug': ['curie', 'feynman'],
  'humanity-silent-voice': ['turing', 'curie'],
  'humanity-nostr-memory': ['turing', 'lovelace'],
  'humanity-n1-longevity': ['curie', 'feynman'],
  'humanity-sensory-glasses': ['davinci', 'feynman'],
  'creation-lost-score-premiere': ['lovelace', 'davinci'],
  'creation-solo-scifi-feature': ['lovelace', 'davinci'],
  'creation-hometown-climate-twin': ['feynman', 'einstein'],
  'creation-babel-inventor-mesh': ['lovelace', 'turing'],
  'creation-14day-open-robot': ['davinci', 'feynman'],
};

const LEGEND_BY_ID: Record<string, LegendProfile> = Object.fromEntries(
  LEGENDS.map((l) => [l.id, l]),
);

export function pickLegendsForIdea(idea: IdeaItem): [LegendProfile, LegendProfile] {
  const direct = IDEA_LEGEND_MAP[idea.id];
  if (direct && LEGEND_BY_ID[direct[0]] && LEGEND_BY_ID[direct[1]]) {
    return [LEGEND_BY_ID[direct[0]], LEGEND_BY_ID[direct[1]]];
  }

  const haystack = `${idea.title} ${idea.hook} ${idea.source} ${idea.query}`.toLowerCase();

  if (/(enzyme|drug|medicine|bio|protein|disease|longevity|chemistry|molecular|clinical)/.test(haystack)) {
    return [LEGEND_BY_ID.curie, LEGEND_BY_ID.feynman];
  }
  if (/(ramsey|math|proof|theorem|lean|formal|cipher|nostr|crypt|algorithm|code)/.test(haystack)) {
    return [LEGEND_BY_ID.turing, LEGEND_BY_ID.einstein];
  }
  if (/(score|music|film|cinema|sci-fi|art|language|tablet|linear|whale|audio|story)/.test(haystack)) {
    return [LEGEND_BY_ID.lovelace, LEGEND_BY_ID.davinci];
  }
  if (/(robot|hardware|cad|glasses|optics|drone|mechanical|sensor|haptic)/.test(haystack)) {
    return [LEGEND_BY_ID.davinci, LEGEND_BY_ID.feynman];
  }
  if (/(planet|space|physics|quantum|climate|storm|energy|grid|orbit)/.test(haystack)) {
    return [LEGEND_BY_ID.einstein, LEGEND_BY_ID.feynman];
  }

  if (idea.channel === 'humanity') return [LEGEND_BY_ID.curie, LEGEND_BY_ID.feynman];
  if (idea.channel === 'creation') return [LEGEND_BY_ID.lovelace, LEGEND_BY_ID.davinci];
  return [LEGEND_BY_ID.turing, LEGEND_BY_ID.einstein];
}

export function legendToPlatformPerson(legend: LegendProfile): PlatformPerson {
  return {
    key: legend.key,
    name: legend.name,
    role: legend.title,
    org: legend.org,
    domain: legend.domain,
    avatarUrl: legend.avatarUrl,
    bio: legend.bio,
    matchPct: legend.matchPctDefault,
    passedChecks: legend.passedChecksDefault,
    totalChecks: 10,
    reasons: legend.reasons,
    tags: [legend.tier, legend.id],
    githubRepo: legend.githubRepo,
    githubUrl: legend.githubUrl,
    starsLabel: legend.starsLabel,
    agentTier: legend.tier,
    agentSourceKind: legend.agentSourceKind,
    upstreamSkillUrl: legend.upstreamSkillUrl,
    hfModelId: legend.hfModelId,
    hfUrl: legend.hfUrl,
    externalEndpointUrl: legend.externalEndpointUrl,
    externalProtocol: legend.externalProtocol,
    externalApiKey: legend.externalApiKey,
    externalModel: legend.externalModel,
    fromBackend: false,
  };
}

export function isLegendKey(key?: string): boolean {
  return Boolean(key && (key.startsWith('legend:') || key.startsWith('agent:')));
}

export function findLegendByFlexibleKey(rawKey?: string, rawName?: string): LegendProfile | undefined {
  if (rawKey && LEGEND_BY_KEY[rawKey]) return LEGEND_BY_KEY[rawKey];
  if (rawKey) {
    const stripped = rawKey
      .replace(/^github:(?:legend|titan|agent)\|?/i, '')
      .replace(/^(?:legend|agent):/i, '')
      .trim()
      .toLowerCase();
    const byId = ALL_FEATURED_MINDS.find(
      (m) =>
        m.id.toLowerCase() === stripped ||
        m.key.toLowerCase() === stripped ||
        m.short.toLowerCase() === stripped,
    );
    if (byId) return byId;
  }
  if (rawName) {
    const cleanName = rawName.trim().toLowerCase();
    const byName = ALL_FEATURED_MINDS.find(
      (m) => m.name.toLowerCase() === cleanName || m.short.toLowerCase() === cleanName,
    );
    if (byName) return byName;
  }
  return undefined;
}
