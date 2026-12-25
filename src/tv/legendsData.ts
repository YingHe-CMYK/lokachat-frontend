/**
 * legendsData.ts — High-IQ Legendary Minds & Contemporary Titans
 * Authentic real portraits (zero abstract SVG charts/diagrams):
 * Top tier: Albert Einstein · Alan Turing · Marie Curie · Richard Feynman · Ada Lovelace · Leonardo da Vinci
 * Contemporary Titans: Elon Musk · Donald Trump · Jensen Huang · Sam Altman
 */

import type { PlatformPerson } from '../api/platform';
import type { IdeaItem } from './ideasData';

export interface LegendVoiceConfig {
  pitch: number;
  rate: number;
  voiceHint: 'male' | 'female';
  preferredVoices: string[];
}

export interface LegendProfile {
  key: string;
  id:
    | 'einstein'
    | 'turing'
    | 'curie'
    | 'feynman'
    | 'lovelace'
    | 'davinci'
    | 'musk'
    | 'trump'
    | 'huang'
    | 'altman';
  tier: 'legend' | 'titan';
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
  voiceConfig: LegendVoiceConfig;
  openingInsight: (idea: IdeaItem) => string;
  respondToUser: (idea: IdeaItem, userText: string, twinName: string, trainedSnippet?: string) => string;
}

const ASSET_BASE = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
const legendPortrait = (slug: string) => `${ASSET_BASE}legend-portraits/${slug}.jpg`;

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
    voiceConfig: {
      pitch: 1.01,
      rate: 1.02,
      voiceHint: 'male',
      preferredVoices: ['Google US English', 'Alex', 'Aaron', 'Daniel'],
    },
    openingInsight: (idea) =>
      `Look, for "${idea.title}", let’s not fool ourselves—what’s the single physical bottleneck that kills naive prototypes? Give me the energy, latency, and error budget on the back of one envelope first!`,
    respondToUser: (idea, userText, twinName) =>
      `Haha, now we’re talking! If "${userText.slice(0, 70)}" holds up numerically, we can build a dirty tabletop test in 48 hours and let nature tell us where we’re wrong. ${twinName}, pin that risk check!`,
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
];

export const ALL_FEATURED_MINDS: LegendProfile[] = [...LEGENDS, ...CONTEMPORARY_TITANS];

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

const IDEA_LEGEND_MAP: Record<string, [LegendProfile['id'], LegendProfile['id']]> = {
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

const LEGEND_BY_ID: Record<LegendProfile['id'], LegendProfile> = Object.fromEntries(
  LEGENDS.map((l) => [l.id, l]),
) as Record<LegendProfile['id'], LegendProfile>;

export function pickLegendsForIdea(idea: IdeaItem): [LegendProfile, LegendProfile] {
  const direct = IDEA_LEGEND_MAP[idea.id];
  if (direct) {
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
    tags: ['legend', legend.id],
    fromBackend: false,
  };
}

export function isLegendKey(key?: string): boolean {
  return Boolean(key && key.startsWith('legend:'));
}
