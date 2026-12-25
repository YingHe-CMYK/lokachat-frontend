/**
 * ideasData.ts — 100% English curated catalog of 15 breakthrough cross-disciplinary Ideas,
 * 6 Featured Founders, and 23 Paired Founders — all backed by verified local portraits (/portraits/*.jpg).
 */

import type { PlatformPerson } from '../api/platform';

export type ChannelId = 'all' | 'frontier' | 'humanity' | 'creation';
export type TonePreset = 'porcelain' | 'alabaster' | 'gallery' | 'studio';

export interface FounderProfile {
  key: string;
  name: string;
  short: string;
  role: string;
  org: string;
  initials: string;
  avatarUrl: string;
  bio: string;
  reasons: string[];
  matchPctDefault: number;
  passedChecksDefault: number;
  voicePitch?: number;
  voiceRate?: number;
  featured?: boolean;
}

export interface IdeaItem {
  id: string;
  channel: Exclude<ChannelId, 'all'>;
  title: string;
  hook: string;
  source: string;
  requiredScopes: string[];
  impossibleBefore: string;
  aiUnlock: string;
  firstStep: string;
  broadcastLine: string;
  query: string;
  pairKeys: [string, string];
  relLeft: string;
  relRight: string;
  isUserCreated?: boolean;
}

export const TONE_PRESETS: Array<{ id: TonePreset; label: string; temp: string }> = [
  { id: 'porcelain', label: 'Porcelain', temp: '5600K' },
  { id: 'alabaster', label: 'Alabaster', temp: '5400K' },
  { id: 'gallery', label: 'Gallery', temp: '5800K' },
  { id: 'studio', label: 'Studio', temp: '6000K' },
];

export const CHANNELS: Array<{ id: ChannelId; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'frontier', label: 'Frontiers' },
  { id: 'humanity', label: 'Humanity' },
  { id: 'creation', label: 'Creation' },
];

export const FEATURED_FOUNDERS: FounderProfile[] = [
  {
    key: 'dir:angstrom-ai.com:jose-miguel-hernandez-lobato',
    name: 'Jose Miguel Hernandez Lobato',
    short: 'Miguel',
    role: 'Cambridge ML Professor · Ångström AI',
    org: 'Ångström AI',
    initials: 'JM',
    avatarUrl: '/portraits/23d7273e2fcfff56.jpg',
    bio: 'University of Cambridge ML professor and Ångström AI co-founder accelerating molecular free-energy simulation by orders of magnitude.',
    reasons: ['Generative molecular simulation', 'Drug binding free-energy benchmarks', 'Cambridge probabilistic ML lab'],
    matchPctDefault: 96,
    passedChecksDefault: 10,
    voicePitch: 0.88,
    voiceRate: 1.01,
    featured: true,
  },
  {
    key: 'dir:liquidenergy.world:sid-ravikumar',
    name: 'Sid Ravikumar',
    short: 'Sid',
    role: 'Founder & CEO · Liquid Energy',
    org: 'Liquid Energy',
    initials: 'SR',
    avatarUrl: '/portraits/2a33b2a1eca3c666.jpg',
    bio: 'Building factory-assembled, solar-coupled off-grid NanoDC compute modules that bypass multi-year grid interconnection queues.',
    reasons: ['Off-grid solar AI compute', 'Microgrid resilience architecture', 'Hardware deployment velocity'],
    matchPctDefault: 94,
    passedChecksDefault: 9,
    voicePitch: 0.94,
    voiceRate: 1.04,
    featured: true,
  },
  {
    key: 'dir:rasyn.ai:ansh-tiwari',
    name: 'Ansh Tiwari',
    short: 'Ansh',
    role: 'Founder & CEO · Rasyn',
    org: 'Rasyn',
    initials: 'AT',
    avatarUrl: '/portraits/70e98a74ba8f3b5a.jpg',
    bio: 'Caltech physicist and former NASA researcher building autonomous chemistry data, evaluation, and reaction reasoning infrastructure.',
    reasons: ['Autonomous reaction modeling', 'Caltech physics & NASA telemetry', 'Closed-loop wet-lab evaluation'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
    voicePitch: 1.0,
    voiceRate: 1.04,
    featured: true,
  },
  {
    key: 'dir:koyal.ai:gauri-agarwal',
    name: 'Gauri Agarwal',
    short: 'Gauri',
    role: 'Co-Founder & CTO · Koyal AI',
    org: 'Koyal AI',
    initials: 'GA',
    avatarUrl: '/portraits/68cba071d28da28b.jpg',
    bio: 'MIT Media Lab and former Meta Video engineer turning audio scripts directly into cinema-grade AI narrative films.',
    reasons: ['Temporal consistency video pipelines', 'MIT Media Lab cinema tooling', 'Audio-to-film production stack'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
    voicePitch: 1.12,
    voiceRate: 1.03,
    featured: true,
  },
  {
    key: 'dir:orcaaerospace.com:hakan-chunton',
    name: 'Hakan Chunton',
    short: 'Hakan',
    role: 'Founder & CTO · Orca Aerospace',
    org: 'Orca Aerospace',
    initials: 'HC',
    avatarUrl: '/portraits/9635bea0ad495c32.jpg',
    bio: 'MIT EECS & Aerospace engineer building onboard autonomous spacecraft navigators for millisecond orbital collision avoidance.',
    reasons: ['Orbital mechanics & trajectory control', 'Spacecraft telemetry processing', 'Real-time autonomous navigation'],
    matchPctDefault: 93,
    passedChecksDefault: 9,
    voicePitch: 0.91,
    voiceRate: 1.02,
    featured: true,
  },
  {
    key: 'dir:alterauth.com:srikar-dandamuraju',
    name: 'Srikar Dandamuraju',
    short: 'Srikar',
    role: 'Founder & CEO · Alter',
    org: 'Alter',
    initials: 'SD',
    avatarUrl: '/portraits/6399acf7bd055e92.jpg',
    bio: 'Architecting zero-trust identity and least-privilege cryptographic delegation infrastructure for autonomous AI agents.',
    reasons: ['Zero-trust cryptographic identity', 'Delegated key custody architecture', 'Agent permission enforcement'],
    matchPctDefault: 94,
    passedChecksDefault: 9,
    voicePitch: 0.96,
    voiceRate: 1.05,
    featured: true,
  },
];

export const PAIRED_FOUNDERS: FounderProfile[] = [
  {
    key: 'dir:research.repovive.com:shayan-chashm-jahan',
    name: 'Shayan Chashm Jahan',
    short: 'Shayan',
    role: 'CS PhD & IOI Gold Medalist · Repovive',
    org: 'Repovive',
    initials: 'SC',
    avatarUrl: '/portraits/2dbf9743217946fb.jpg',
    bio: 'University of Maryland CS PhD and national informatics olympiad gold medalist specializing in formal search and hard combinatorics.',
    reasons: ['Formal reasoning & proof search', 'Combinatorial optimization track record', 'IOI gold medalist algorithmic rigor'],
    matchPctDefault: 96,
    passedChecksDefault: 10,
  },
  {
    key: 'dir:conductorquantum.com:brandon-severin',
    name: 'Brandon Severin',
    short: 'Brandon',
    role: 'Oxford Quantum PhD & CEO · Conductor Quantum',
    org: 'Conductor Quantum',
    initials: 'BS',
    avatarUrl: '/portraits/8fa550ef3cfea9c4.jpg',
    bio: 'Oxford quantum physics PhD building high-precision mathematical modeling and complex system control engines.',
    reasons: ['Mathematical physics & state space search', 'Oxford quantum simulation background', 'High-precision optimization'],
    matchPctDefault: 93,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:daqstra.com:anchit-kumar',
    name: 'Anchit Kumar',
    short: 'Anchit',
    role: 'Founder & CTO · Daqstra',
    org: 'Daqstra',
    initials: 'AK',
    avatarUrl: '/portraits/bf40e6d95433b9fa.jpg',
    bio: 'YC founder specializing in automated multimodal research data orchestration and extracting high-confidence structure from noisy archives.',
    reasons: ['Noisy scientific dataset curation', 'Automated hypothesis pipelines', 'Multimodal archival indexing'],
    matchPctDefault: 92,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:deepreach.ai:chris-liu',
    name: 'Chris Liu',
    short: 'Chris',
    role: 'Founder & CTO · DeepReach',
    org: 'DeepReach',
    initials: 'CL',
    avatarUrl: '/portraits/2b630f11034f5621.jpg',
    bio: 'Former staff research engineer focused on multimodal visual reconstruction, unsupervised alignment, and cross-lingual knowledge graphs.',
    reasons: ['Unsupervised cross-lingual alignment', 'Visual glyph restoration models', 'Large-scale embedding clustering'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:pando.bio:will-cao',
    name: 'Will Cao',
    short: 'Will',
    role: 'PhD & CEO · Pando Bioscience',
    org: 'Pando Bioscience',
    initials: 'WC',
    avatarUrl: '/portraits/a68dd23e713776e8.jpg',
    bio: 'Molecular biology PhD combining high-throughput computation and synthetic biology to screen novel functional enzymes at scale.',
    reasons: ['High-throughput enzyme assay design', 'Synthetic biology wet-lab execution', 'Halophilic protein stability'],
    matchPctDefault: 94,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:tamarind.bio:sherry-liu',
    name: 'Sherry Liu',
    short: 'Sherry',
    role: 'Founder · Tamarind Bio',
    org: 'Tamarind Bio',
    initials: 'SL',
    avatarUrl: '/portraits/d7a25731b71ffad2.jpg',
    bio: 'Building turnkey generative protein design infrastructure that runs ESM and RFdiffusion enzyme campaigns in hours.',
    reasons: ['ESM & RFdiffusion compute orchestration', 'De novo catalytic site design', 'Rapid sequence-to-structure triage'],
    matchPctDefault: 96,
    passedChecksDefault: 10,
  },
  {
    key: 'dir:navier.ai:cameron-flannery',
    name: 'Cameron Flannery',
    short: 'Cameron',
    role: 'Aerospace Engineer & Founder · Navier AI',
    org: 'Navier AI',
    initials: 'CF',
    avatarUrl: '/portraits/d33571d9bb96ae2c.jpg',
    bio: 'Aerospace engineer who has built rocket engines and satellites, specializing in physics simulation and faint astronomical time-series signals.',
    reasons: ['Physics-informed signal denoising', 'Spacecraft & sensor telemetry', 'Transit light-curve anomaly detection'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:elbic.com:viktor-presber',
    name: 'Viktor Presber',
    short: 'Viktor',
    role: 'Founder · KugelAudio',
    org: 'KugelAudio',
    initials: 'VP',
    avatarUrl: '/portraits/bffa416dfb4754d4.jpg',
    bio: 'Foundation speech and bio-acoustic model founder clustering unlabeled acoustic streams into structured phoneme lexicons.',
    reasons: ['Self-supervised acoustic tokenization', 'Unlabeled bio-signal clustering', 'Low-SNR hydrophone modeling'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:willowvoice.com:allan-guo',
    name: 'Allan Guo',
    short: 'Allan',
    role: 'Stanford Neuro + ML · CEO, Willow',
    org: 'Willow',
    initials: 'AG',
    avatarUrl: '/portraits/c7e87083fd5b72df.jpg',
    bio: 'Stanford CS and Medical School neuroscience researcher focused on low-latency neural speech intent decoding and voice interfaces.',
    reasons: ['Non-invasive neural intent decoding', 'Stanford neuro + ML research', 'Sub-100ms speech interaction'],
    matchPctDefault: 96,
    passedChecksDefault: 10,
  },
  {
    key: 'dir:blank.bio:jonny-hsu',
    name: 'Jonny Hsu',
    short: 'Jonny',
    role: 'Founder & CEO · Blank Bio',
    org: 'Blank Bio',
    initials: 'JH',
    avatarUrl: '/portraits/ddb71bde1c403b0c.jpg',
    bio: 'Early Valence Discovery builder developing RNA foundation models and molecular target discovery for underserved rare diseases.',
    reasons: ['Rare disease molecular target screening', 'RNA & small-molecule repurposing', 'Preclinical validation network'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:elbic.com:kajo-kratzenstein',
    name: 'Kajo Kratzenstein',
    short: 'Kajo',
    role: 'Founder & CTO · KugelAudio',
    org: 'KugelAudio',
    initials: 'KK',
    avatarUrl: '/portraits/58a1ef0478282b87.jpg',
    bio: 'Real-time audio foundation model architect building zero-shot voice preservation and ultra-low-latency streaming synthesis.',
    reasons: ['Zero-shot voice cloning fidelity', 'Streaming millisecond audio synthesis', 'Assistive speech ergonomics'],
    matchPctDefault: 94,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:mousecat.ai:nicholas-aldridge',
    name: 'Nicholas Aldridge',
    short: 'Nicholas',
    role: 'MCP Core Maintainer & CEO · MouseCat',
    org: 'MouseCat',
    initials: 'NA',
    avatarUrl: '/portraits/95f3ced1b10cff99.jpg',
    bio: 'Core MCP maintainer dedicated to local-first memory protocols, durable personal archives, and sovereign user data ownership.',
    reasons: ['Local-first encrypted memory vaults', 'Long-horizon personal knowledge graphs', 'Sovereign key-backed storage'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:glass.health:dereck-paul',
    name: 'Dereck Paul',
    short: 'Dereck',
    role: 'MD & CEO · Glass Health',
    org: 'Glass Health',
    initials: 'DP',
    avatarUrl: '/portraits/dc867f917554c523.jpg',
    bio: 'Internal medicine physician building evidence-based clinical AI reasoning systems grounded in peer-reviewed trials.',
    reasons: ['Clinical trial evidence synthesis', 'MD-verified safety guardrails', 'N=1 biomarker protocol design'],
    matchPctDefault: 96,
    passedChecksDefault: 10,
  },
  {
    key: 'dir:askanatomic.com:abhishek-bhayana',
    name: 'Abhishek Bhayana',
    short: 'Abhishek',
    role: 'Founder & CEO · Anatomic',
    org: 'Anatomic',
    initials: 'AB',
    avatarUrl: '/portraits/9c923f2dc0831f7a.jpg',
    bio: 'Building real-world medical imaging, longitudinal biomarker, and verifiable clinical data pipelines.',
    reasons: ['Longitudinal biomarker telemetry', 'Lab & wearable data normalization', 'Empirical clinical validation'],
    matchPctDefault: 93,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:interfaze.ai:yoeven-d-khemlani',
    name: 'Yoeven D Khemlani',
    short: 'Yoeven',
    role: 'Founder & CEO · Interfaze',
    org: 'Interfaze',
    initials: 'YK',
    avatarUrl: '/portraits/7c3ea1a31dc48ecb.jpg',
    bio: '8-year edge computer vision researcher and repeat founder building ultra-low-power millisecond scene perception.',
    reasons: ['Edge vision under 1W power envelope', 'Sub-30ms obstacle segmentation', 'Compact micro-camera optics'],
    matchPctDefault: 94,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:markovstudios.com:harish-ashok',
    name: 'Harish Ashok',
    short: 'Harish',
    role: 'Founder & CTO · Markov',
    org: 'Markov',
    initials: 'HA',
    avatarUrl: '/portraits/5c4f329d99f7dc75.jpg',
    bio: 'Former robotics founder specializing in embedded AI hardware, bone-conduction spatial audio, and wearable haptic prototyping.',
    reasons: ['Sub-$150 BOM wearable prototyping', 'Spatial haptic & bone-conduction hardware', 'Open-source assistive manufacturing'],
    matchPctDefault: 93,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:wondercraft.ai:youssef-rizk',
    name: 'Youssef Rizk',
    short: 'Youssef',
    role: 'Co-Founder · Wondercraft',
    org: 'Wondercraft',
    initials: 'YR',
    avatarUrl: '/portraits/dbd329fb1215e2f5.jpg',
    bio: 'Former Palantir engineer building AI audio production studios that transform symbolic manuscripts into concert-ready spatial sound.',
    reasons: ['Symbolic-to-orchestral audio rendering', 'Multi-track acoustic mastering', 'Live spatial sound direction'],
    matchPctDefault: 94,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:summerengine.com:marcus-teller',
    name: 'Marcus Teller',
    short: 'Marcus',
    role: 'Co-Founder & CTO · Summer Engine',
    org: 'Summer Engine',
    initials: 'MT',
    avatarUrl: '/portraits/11520f2cfc47c310.jpg',
    bio: 'Building collaborative 3D world engines where solo directors and AI agents co-produce feature-length visual effects.',
    reasons: ['Real-time 3D scene & camera direction', 'Solo VFX pipeline compression', 'Agent-assisted world continuity'],
    matchPctDefault: 94,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:plumefinder.com:marc-w',
    name: 'Marc W',
    short: 'Marc',
    role: 'Founder & CEO · Plume',
    org: 'Plume',
    initials: 'MW',
    avatarUrl: '/portraits/5997e429859c0271.jpg',
    bio: 'Energy transition and geospatial climate risk modeler pinpointing vulnerable grid and flood nodes using open atmospheric data.',
    reasons: ['Geospatial flood & grid stress modeling', 'Neural surrogate weather ensembles', 'Substation vulnerability mapping'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:pangolin.net:owen-schwartz',
    name: 'Owen Schwartz',
    short: 'Owen',
    role: 'Co-Founder · Pangolin',
    org: 'Pangolin',
    initials: 'OS',
    avatarUrl: '/portraits/568d9e21b9e97d1c.jpg',
    bio: 'Open-source zero-trust networking and decentralized tunnel author building censorship-resistant peer-to-peer collaboration meshes.',
    reasons: ['Censorship-resistant P2P relays', 'Encrypted cross-border routing', 'Open-source protocol stewardship'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:decuff.ai:maceo-cardinale-kwik',
    name: 'Maceo Cardinale Kwik',
    short: 'Maceo',
    role: 'Founder & CEO · decuff',
    org: 'decuff',
    initials: 'MK',
    avatarUrl: '/portraits/4f4fcd44550c58b9.jpg',
    bio: 'Focused on open-weight multilingual inference networks that eliminate language barriers for independent inventors worldwide.',
    reasons: ['Low-resource language AI translation', 'Open-weight distributed inference', 'Cross-lingual technical alignment'],
    matchPctDefault: 93,
    passedChecksDefault: 9,
  },
  {
    key: 'dir:shepherdrobotics.ai:david-fang',
    name: 'David Fang',
    short: 'David',
    role: 'Ex-Dyna Robotics Scientist · Shepherd',
    org: 'Shepherd Robotics',
    initials: 'DF',
    avatarUrl: '/portraits/8285d07d6b01b27f.jpg',
    bio: 'Former Dyna Robotics research scientist specializing in embodied actuator control and rapid open-hardware robotics iteration.',
    reasons: ['Embodied motor control & kinematics', 'Rapid open-hardware assembly', 'Sim-to-real transfer validation'],
    matchPctDefault: 96,
    passedChecksDefault: 10,
  },
  {
    key: 'dir:outerport.com:towaki-takikawa',
    name: 'Towaki Takikawa',
    short: 'Towaki',
    role: 'Ex-NVIDIA Researcher & CEO · Outerport',
    org: 'Outerport',
    initials: 'TT',
    avatarUrl: '/portraits/adeb91bdbd8d067b.jpg',
    bio: 'Former NVIDIA neural fields and 3D physics simulation scientist enabling solo builders to ship manufacturable parametric CAD.',
    reasons: ['Parametric CAD & neural 3D geometry', 'Rigid-body physics verification', 'Direct-to-fab 3D printing pipeline'],
    matchPctDefault: 95,
    passedChecksDefault: 9,
  },
];

const ASSET_BASE = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL || '/';
const withBase = (url: string) => (url.startsWith('/portraits/') ? `${ASSET_BASE}${url.slice(1)}` : url);

FEATURED_FOUNDERS.forEach((f) => {
  f.avatarUrl = withBase(f.avatarUrl);
});
PAIRED_FOUNDERS.forEach((f) => {
  f.avatarUrl = withBase(f.avatarUrl);
});

export const ALL_LOCAL_FOUNDERS: FounderProfile[] = [...FEATURED_FOUNDERS, ...PAIRED_FOUNDERS];

export const FOUNDER_BY_KEY: Record<string, FounderProfile> = Object.fromEntries(
  ALL_LOCAL_FOUNDERS.map((f) => [f.key, f]),
);

/**
 * 15 Iconic Cross-Disciplinary Ideas
 * Distributed across 5 tracks (idx % 5): each track holds 1 Frontiers + 1 Humanity + 1 Creation (zero cross-track duplicates).
 */
export const INITIAL_IDEAS: IdeaItem[] = [
  // ========== FRONTIERS (5) ==========
  {
    id: 'ramsey-formal-proof',
    channel: 'frontier',
    title: 'Crack Ramsey R(5,5) with AI Formal Search',
    hook: 'Paul Erdős said humanity could never compute R(5,5) directly—now Lean 4 + heuristic search lets small teams tighten the bounds.',
    source: 'Mathematics · Formal Verification',
    requiredScopes: [],
    impossibleBefore:
      'Combinatorial explosion and steep formal proof barriers locked century-old Ramsey conjectures inside tiny elite math departments for decades.',
    aiUnlock:
      'Lean 4 proof verification paired with LLM-guided heuristic graph search lets focused builders systematically prune forbidden subgraphs and verify new bounds.',
    firstStep:
      'Match formal search specialist Shayan with quantum math modeler Brandon to launch the first open Lean 4 counterexample sweep on R(5,5) subspaces.',
    broadcastLine:
      'Erdős called R(5,5) unreachable with all of humanity’s compute. Pair a formal prover with heuristic search and crack open a new bound tonight.',
    query: 'formal verification math theorem reasoning proof algorithm physics scientific researcher founder',
    pairKeys: ['dir:research.repovive.com:shayan-chashm-jahan', 'dir:conductorquantum.com:brandon-severin'],
    relLeft: 'Formal Search',
    relRight: 'Math Modeling',
  },
  {
    id: 'linear-a-decipher',
    channel: 'frontier',
    title: 'Decipher 3,800-Year-Old Linear A',
    hook: 'Give voice to 1,400 fragmented Minoan clay tablets using multimodal glyph restoration and unsupervised phonetic alignment.',
    source: 'Civilization · Epigraphy',
    requiredScopes: [],
    impossibleBefore:
      'Only ~1,400 damaged Minoan tablets survive with no bilingual Rosetta Stone, confining decipherment to a handful of lifelong epigraphers.',
    aiUnlock:
      'Multimodal vision models reconstruct eroded strokes while unsupervised cross-family alignment tests phonetic hypotheses across Aegean corpora at scale.',
    firstStep:
      'Bring together multimodal researcher Chris and research data architect Anchit to cluster all 1,400 public tablet scans against Linear B transfer priors.',
    broadcastLine:
      'Minoan clay tablets have been silent for 3,800 years. Put vision restoration and cross-lingual alignment in one room and let them speak.',
    query: 'multimodal vision ocr language linguistics translation nlp knowledge graph researcher founder',
    pairKeys: ['dir:deepreach.ai:chris-liu', 'dir:daqstra.com:anchit-kumar'],
    relLeft: 'Glyph Vision',
    relRight: 'Phonetic Graph',
  },
  {
    id: 'microplastic-enzyme-ai',
    channel: 'frontier',
    title: 'Salt-Tolerant Enzyme That Eats Microplastics',
    hook: 'Design high-activity marine PET-degrading enzymes in hours with open protein models, then validate in cloud wet labs.',
    source: 'Synthetic Biology · Protein Design',
    requiredScopes: [],
    impossibleBefore:
      'Directed evolution of a salt-tolerant plastic-eating enzyme used to require pharma-scale budgets, years of benchwork, and millions of blind assays.',
    aiUnlock:
      'Open protein generation stacks (ESM + RFdiffusion) draft stable marine-salinity catalytic candidates in hours for low-cost synthesis in cloud wet labs.',
    firstStep:
      'Pair protein-compute founder Sherry with synthetic biologist Will to generate 20 cold-water halophilic PETase candidates and submit for assay.',
    broadcastLine:
      'Microplastics are in every ocean trench. Pair generative protein design with cloud wet labs to engineer an enzyme that digests them.',
    query: 'protein enzyme molecular biology biotech chemistry polymer synthetic discovery lab founder',
    pairKeys: ['dir:tamarind.bio:sherry-liu', 'dir:pando.bio:will-cao'],
    relLeft: 'Protein AI',
    relRight: 'Wet-Lab Assay',
  },
  {
    id: 'open-exoplanet-hunt',
    channel: 'frontier',
    title: 'Discover an Unknown Exoplanet in Open NASA Data',
    hook: 'NASA publishes terabytes of raw TESS starlight curves daily—AI time-series anomaly detection surfaces missed planetary transits.',
    source: 'Deep Space · Citizen Astrophysics',
    requiredScopes: [],
    impossibleBefore:
      'Hunting worlds beyond our solar system was once restricted to billion-dollar observatories and national astrophysics consortia.',
    aiUnlock:
      'Public NASA TESS and Kepler archives stream raw photometry to everyone; neural time-series filters isolate faint transit dips missed by standard pipelines.',
    firstStep:
      'Pair aerospace physics modeler Cameron with orbital specialist Hakan to scan the latest TESS sector and rank the top 50 candidate exoplanet transits.',
    broadcastLine:
      'NASA drops terabytes of raw starlight every week. Spin up an anomaly detector with two aerospace builders and name the next exoplanet.',
    query: 'astronomy physics satellite aerospace geospatial radar sensor simulation anomaly discovery founder',
    pairKeys: ['dir:navier.ai:cameron-flannery', 'dir:orcaaerospace.com:hakan-chunton'],
    relLeft: 'Signal Physics',
    relRight: 'Orbital Dynamics',
  },
  {
    id: 'sperm-whale-lexicon',
    channel: 'frontier',
    title: 'Decode Sperm Whale Clicks',
    hook: 'Cluster deep-ocean hydrophone codas with self-supervised audio foundation models into the first open non-human lexicon.',
    source: 'Interspecies AI · Bioacoustics',
    requiredScopes: ['docs'],
    impossibleBefore:
      'Sperm whales have exchanged rhythmic deep-sea click codas for millions of years with zero bilingual dictionary, leaving interspecies translation pure sci-fi.',
    aiUnlock:
      'Self-supervised speech foundation models discover recurring acoustic tokens, cadence shifts, and behavioral contexts directly from open hydrophone arrays.',
    firstStep:
      'Match audio foundation model founder Viktor with Stanford neuro-speech researcher Allan to cluster open Dominica coda archives into recurring roots.',
    broadcastLine:
      'Sperm whales have been talking in deep-ocean clicks for ten million years. Cluster open hydrophone audio and draft Earth’s first non-human lexicon.',
    query: 'audio speech voice sound signal diarization transcription foundation neural multimodal founder',
    pairKeys: ['dir:elbic.com:viktor-presber', 'dir:willowvoice.com:allan-guo'],
    relLeft: 'Acoustic Models',
    relRight: 'Neural Decoding',
  },

  // ========== HUMANITY (5) ==========
  {
    id: 'humanity-orphan-drug',
    channel: 'humanity',
    title: 'Repurposed Drugs for Orphan Diseases',
    hook: 'Sweep millions of papers and approved compound libraries overnight to surface life-saving candidates pharma left behind.',
    source: 'Medicine · Rare Disease',
    requiredScopes: [],
    impossibleBefore:
      'Traditional drug discovery costs billions over a decade, leaving orphan conditions affecting only a few hundred patients permanently unfunded.',
    aiUnlock:
      'Literature reasoning agents and fast molecular free-energy simulators screen approved safe compounds overnight for immediate clinician review.',
    firstStep:
      'Connect RNA therapeutics founder Jonny with Cambridge molecular ML professor Miguel to score the top 10 approved repurposing hits for one orphan target.',
    broadcastLine:
      'Pharma walks away when a disease hits only 400 people. Screen approved compound libraries overnight and put real candidates in front of clinicians.',
    query: 'computational biology drug repurposing rare disease bioinformatics genomics biotech medical researcher',
    pairKeys: ['dir:blank.bio:jonny-hsu', 'dir:angstrom-ai.com:jose-miguel-hernandez-lobato'],
    relLeft: 'Target Discovery',
    relRight: 'Molecular ML',
  },
  {
    id: 'humanity-silent-voice',
    channel: 'humanity',
    title: 'Restore ALS Patient’s Real Voice',
    hook: 'Skip brain surgery—pair non-invasive EMG/EEG decoding with zero-shot cloning to turn subtle intent into a patient’s own voice.',
    source: 'Assistive Neuro · Voice Restoration',
    requiredScopes: [],
    impossibleBefore:
      'Giving voice back to ALS patients meant either invasive cranial implants or slow, robotic eye-tracking spellers stripped of human warmth.',
    aiUnlock:
      'Consumer non-invasive neuromuscular headbands paired with neural intent decoders and zero-shot cloning restore a patient’s authentic timbre in real time.',
    firstStep:
      'Match Stanford neuro-voice founder Allan with streaming audio CTO Kajo to prototype 20 daily phrases from a 60-second archival family recording.',
    broadcastLine:
      'No open-brain surgery required. Combine non-invasive neural decoding with zero-shot cloning so locked-in voices speak as themselves again.',
    query: 'brain computer interface EEG neuroscience speech synthesis voice cloning assistive hardware',
    pairKeys: ['dir:willowvoice.com:allan-guo', 'dir:elbic.com:kajo-kratzenstein'],
    relLeft: 'Neural Intent',
    relRight: 'Voice Synthesis',
  },
  {
    id: 'humanity-nostr-memory',
    channel: 'humanity',
    title: 'Preserve Grandparent’s Voice on Nostr',
    hook: 'Keep a family’s stories, idioms, and voice alive forever using local models and family-held Nostr E2EE keys—zero big-tech cloud.',
    source: 'Living Archive · Nostr E2EE',
    requiredScopes: ['contacts'],
    impossibleBefore:
      'When elders pass, decades of stories vanish into fragile phones or proprietary clouds that shut down without warning.',
    aiUnlock:
      'Local voice synthesis, personal memory graphs, and censorship-resistant Nostr end-to-end encryption seal living oral history under family-owned keys.',
    firstStep:
      'Pair local-memory protocol maintainer Nicholas with zero-trust identity founder Srikar to seal a 30-minute family interview into an encrypted Nostr vault.',
    broadcastLine:
      'Don’t trust a cloud subscription with family memory. Seal a grandparent’s voice, stories, and idioms on Nostr under your own cryptographic keys.',
    query: 'nostr cryptography decentralized storage voice AI personal memory local LLM privacy',
    pairKeys: ['dir:mousecat.ai:nicholas-aldridge', 'dir:alterauth.com:srikar-dandamuraju'],
    relLeft: 'Memory Protocol',
    relRight: 'Key Custody',
  },
  {
    id: 'humanity-n1-longevity',
    channel: 'humanity',
    title: 'Turn Global Longevity Trials into Your N=1 Lab',
    hook: 'Connect peer-reviewed clinical evidence directly to your blood panels and wearables for rigorous, safety-bounded N=1 tracking.',
    source: 'Evidence Medicine · Biomarkers',
    requiredScopes: ['calendar'],
    impossibleBefore:
      'Cutting-edge clinical literature was trapped behind jargon and concierge longevity clinics reserved for billionaires.',
    aiUnlock:
      'Clinical synthesis engines map peer-reviewed trial outcomes onto personal lab panels and wearable streams with clear guardrails and measurable endpoints.',
    firstStep:
      'Connect clinical AI physician Dereck with biomarker data founder Abhishek to convert 50 recent trials and your latest blood panel into an N=1 dashboard.',
    broadcastLine:
      'You don’t need a billionaire’s concierge doctor. Wire peer-reviewed longevity trials directly to your own blood biomarkers and measure what works.',
    query: 'longevity medicine clinical trials biomarkers aging biology health tech wearable data',
    pairKeys: ['dir:glass.health:dereck-paul', 'dir:askanatomic.com:abhishek-bhayana'],
    relLeft: 'Clinical AI',
    relRight: 'Biomarker Data',
  },
  {
    id: 'humanity-sensory-glasses',
    channel: 'humanity',
    title: '$150 Open Sensory Glasses',
    hook: 'Translate sight into spatial bone-conduction audio and micro-haptics using edge vision models and open-source hardware.',
    source: 'Sensory Equity · Open Hardware',
    requiredScopes: [],
    impossibleBefore:
      'Assistive sensory wearables cost thousands, shipped as closed black boxes, and rarely adapted to real-world navigation needs.',
    aiUnlock:
      'Sub-watt edge vision models coupled with micro-cameras, spatial bone conduction, and tactile actuators put real-time sensory translation at a $150 BOM.',
    firstStep:
      'Match edge-vision veteran Yoeven with wearable hardware CTO Harish to assemble a first obstacle-to-spatial-audio prototype this week.',
    broadcastLine:
      'Turn geometry into spatial sound and micro-haptics. Two builders with edge vision and open hardware can ship $150 sensory glasses for everyone.',
    query: 'computer vision embedded hardware accessibility wearable spatial audio haptic assistive tech',
    pairKeys: ['dir:interfaze.ai:yoeven-d-khemlani', 'dir:markovstudios.com:harish-ashok'],
    relLeft: 'Edge Vision',
    relRight: 'Haptic Hardware',
  },

  // ========== CREATION (5) ==========
  {
    id: 'creation-lost-score-premiere',
    channel: 'creation',
    title: 'Complete Lost Score & Premiere It Live',
    hook: 'Reconstruct missing centuries-old orchestral movements with symbolic music models and stage a cross-century live premiere.',
    source: 'Temporal Craft · Acoustic Revival',
    requiredScopes: [],
    impossibleBefore:
      'Completing a fragmented classical manuscript and hearing it performed required conservatory doctorates and a six-figure symphony budget.',
    aiUnlock:
      'Symbolic music models infer period-accurate counterpoint from surviving bars while AI sound engines prepare live chamber arrangements in days.',
    firstStep:
      'Connect AI audio founder Youssef with cinema-tech CTO Gauri to complete a 90-second lost chamber fragment and master the rehearsal stem.',
    broadcastLine:
      'Centuries-old manuscripts are waiting in museum archives. Complete the missing movements with symbolic AI and premiere them live.',
    query: 'generative music AI audio synthesis sound design composer creative media founder',
    pairKeys: ['dir:wondercraft.ai:youssef-rizk', 'dir:koyal.ai:gauri-agarwal'],
    relLeft: 'Audio Studio',
    relRight: 'Visual Direction',
  },
  {
    id: 'creation-solo-scifi-feature',
    channel: 'creation',
    title: 'Direct 90-Minute Sci-Fi Film Solo',
    hook: 'Fit a 100-person VFX studio inside a laptop and ship a festival-grade 90-minute sci-fi feature without waiting for studio financing.',
    source: 'Cinema · Solo Production',
    requiredScopes: [],
    impossibleBefore:
      'Producing a theatrical sci-fi feature demanded tens of millions in financing, massive soundstages, and multi-continent VFX houses.',
    aiUnlock:
      'Character-consistent video generation and real-time 3D collaborative world engines compress an entire studio pipeline to one director and two collaborators.',
    firstStep:
      'Pair AI filmmaking CTO Gauri with 3D world engine founder Marcus to lock look-dev and render a 3-minute festival proof-of-concept reel.',
    broadcastLine:
      'Stop waiting for studio greenlights. Put consistent AI cinema and a real-time 3D world engine together and direct a 90-minute sci-fi feature solo.',
    query: 'AI video generation filmmaking VFX studio creative tools cinema director founder',
    pairKeys: ['dir:koyal.ai:gauri-agarwal', 'dir:summerengine.com:marcus-teller'],
    relLeft: 'AI Cinema',
    relRight: '3D World Engine',
  },
  {
    id: 'creation-hometown-climate-twin',
    channel: 'creation',
    title: 'Simulate 100,000 Hometown Storms',
    hook: 'Run neural weather surrogates over open elevation and grid data to uncover flood and blackout blind spots six months early.',
    source: 'Civic Compute · Grid Resilience',
    requiredScopes: ['email'],
    impossibleBefore:
      'Coupled urban hydrology and power-grid stress testing required national supercomputers, leaving local towns blind until disasters hit.',
    aiUnlock:
      'Neural physics surrogates compress million-core storm ensembles into minutes on cloud GPUs, exposing vulnerable substations before storm season.',
    firstStep:
      'Match climate-grid modeler Marc with off-grid compute founder Sid to map your hometown’s low-lying substations and draft an emergency microgrid plan.',
    broadcastLine:
      'Run 100,000 storm simulations for your own hometown in an afternoon—spot every flood and substation blind spot before extreme weather arrives.',
    query: 'climate tech weather forecasting geospatial energy grid simulation resilience founder',
    pairKeys: ['dir:plumefinder.com:marc-w', 'dir:liquidenergy.world:sid-ravikumar'],
    relLeft: 'Climate Grid',
    relRight: 'Off-Grid Power',
  },
  {
    id: 'creation-babel-inventor-mesh',
    channel: 'creation',
    title: 'Inventor Roundtable Across 30 Rare Languages',
    hook: 'Unite overlooked non-English inventors in a censorship-resistant Nostr voice mesh with zero-friction real-time technical translation.',
    source: 'Open Protocol · Global Mesh',
    requiredScopes: [],
    impossibleBefore:
      'English dominance and algorithmic platform walls kept brilliant hardware and math inventors outside major hubs isolated for life.',
    aiUnlock:
      'Nostr’s open relays paired with low-resource open-weight translation agents let inventors across 30+ languages co-design schematics live.',
    firstStep:
      'Pair zero-trust tunnel author Owen with open-inference founder Maceo to spin up a multilingual encrypted Nostr roundtable relay.',
    broadcastLine:
      'Genius doesn’t only speak English. Wire Nostr relays to low-resource AI translation and host an inventor roundtable across 30 rare languages.',
    query: 'decentralized protocol Nostr cryptography peer to peer multilingual AI social graph founder',
    pairKeys: ['dir:pangolin.net:owen-schwartz', 'dir:decuff.ai:maceo-cardinale-kwik'],
    relLeft: 'Encrypted Mesh',
    relRight: 'Multilingual AI',
  },
  {
    id: 'creation-14day-open-robot',
    channel: 'creation',
    title: 'Ship Working Physical Robot in 14 Days',
    hook: 'Generate parametric CAD, rigid-body physics sims, and motor control policies with AI—then fabricate a working robot in two weeks.',
    source: 'Embodied Hardware · 14-Day Sprint',
    requiredScopes: [],
    impossibleBefore:
      'Taking a robot from sketch to moving metal required mechanical, PCB, firmware, and control teams plus months of costly tooling.',
    aiUnlock:
      'AI-authored parametric CAD, neural physics verification, and rapid CNC/3D fab chains compress months of mechatronics into a 14-day sprint.',
    firstStep:
      'Match embodied robotics scientist David with ex-NVIDIA 3D simulation founder Towaki to generate and print the first actuated joint assembly today.',
    broadcastLine:
      'Don’t leave your hardware idea on paper. Pair neural CAD simulation with embodied control and ship a moving physical robot in 14 days.',
    query: 'robotics open source hardware CAD PCB manufacturing drone prototype embodied AI founder',
    pairKeys: ['dir:shepherdrobotics.ai:david-fang', 'dir:outerport.com:towaki-takikawa'],
    relLeft: 'Embodied Control',
    relRight: 'Neural CAD',
  },
];

export function founderToPlatformPerson(f: FounderProfile, rankBump = 0): PlatformPerson {
  return {
    key: f.key,
    name: f.name,
    role: f.role,
    org: f.org,
    avatarUrl: f.avatarUrl,
    bio: f.bio,
    matchPct: Math.max(84, Math.min(98, f.matchPctDefault - rankBump)),
    passedChecks: Math.max(8, Math.min(10, f.passedChecksDefault - (rankBump > 2 ? 1 : 0))),
    totalChecks: 10,
    reasons: f.reasons,
    fromBackend: false,
  };
}

export function fallbackMatchForIdea(idea: IdeaItem, offset = 0): [PlatformPerson, PlatformPerson] {
  const ordered: FounderProfile[] = [];
  for (const k of idea.pairKeys) {
    if (FOUNDER_BY_KEY[k]) ordered.push(FOUNDER_BY_KEY[k]);
  }
  const qTokens = idea.query
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 2);

  const rest = ALL_LOCAL_FOUNDERS.filter((f) => !idea.pairKeys.includes(f.key)).sort((a, b) => {
    const hayA = `${a.role} ${a.org} ${a.bio} ${a.reasons.join(' ')}`.toLowerCase();
    const hayB = `${b.role} ${b.org} ${b.bio} ${b.reasons.join(' ')}`.toLowerCase();
    const scoreA = qTokens.reduce((acc, tok) => acc + (hayA.includes(tok) ? 1 : 0), 0);
    const scoreB = qTokens.reduce((acc, tok) => acc + (hayB.includes(tok) ? 1 : 0), 0);
    return scoreB - scoreA;
  });

  const pool = [...ordered, ...rest];
  const idxA = (offset * 2) % pool.length;
  const idxB = (offset * 2 + 1) % pool.length;
  return [
    founderToPlatformPerson(pool[idxA], offset % 3),
    founderToPlatformPerson(pool[idxB], (offset + 1) % 3),
  ];
}

export function searchLocalFounders(q: string): PlatformPerson[] {
  const needle = q.trim().toLowerCase();
  if (!needle) {
    return ALL_LOCAL_FOUNDERS.map((f) => founderToPlatformPerson(f));
  }
  return ALL_LOCAL_FOUNDERS.filter((f) => {
    const hay = `${f.name} ${f.role} ${f.org} ${f.bio} ${f.reasons.join(' ')}`.toLowerCase();
    return hay.includes(needle);
  }).map((f) => founderToPlatformPerson(f));
}
