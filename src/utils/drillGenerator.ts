import { BadgeDefinition, KeyStatsMap, PromptCategory, TypingSession } from '../types/typing';

const PROSE_WORDS = [
  'velocity', 'precision', 'rhythm', 'horizon', 'kinetic', 'signal', 'parallel', 'cadence',
  'focus', 'memory', 'stream', 'carbon', 'lattice', 'vector', 'beacon', 'pulse',
  'crystal', 'circuit', 'aurora', 'matrix', 'bridge', 'motion', 'quantum', 'cipher',
  'prism', 'anchor', 'gravity', 'echo', 'spectrum', 'zenith', 'orbit', 'flux',
  'spark', 'draft', 'craft', 'steady', 'balance', 'clarity', 'swift', 'metric',
  'module', 'pattern', 'sprint', 'window', 'mirror', 'marble', 'amber', 'cobalt',
  'silver', 'copper', 'shadow', 'lantern', 'harbor', 'summit', 'canyon', 'valley',
  'forest', 'winter', 'garden', 'compass', 'engine', 'turbine', 'rocket', 'planet',
  'future', 'beyond', 'create', 'build', 'design', 'refine', 'master', 'learn',
  'always', 'never', 'between', 'through', 'across', 'around', 'within', 'without',
  'bright', 'silent', 'smooth', 'sharp', 'clean', 'quick', 'agile', 'direct',
  'number', 'letter', 'phrase', 'detail', 'system', 'result', 'record', 'streak',
  'trophy', 'league', 'arcade', 'studio', 'replay', 'target', 'escape', 'return',
  'format', 'syntax', 'render', 'buffer', 'socket', 'kernel', 'branch', 'thread',
  'quartz', 'zephyr', 'oxygen', 'exotic', 'jigsaw', 'vertex', 'matrix', 'puzzle'
];

const CODE_SNIPPETS = [
  'const latency = performance.now() - startTime;',
  'export async function syncSession(uid: string): Promise<void> {',
  'const accuracy = Math.round((correct / total) * 1000) / 10;',
  'if (streak >= 7 && !badges.includes("week-streak")) unlock("week-streak");',
  'return items.filter((item) => item.errorRate > 0.05).sort((a, b) => b.misses - a.misses);',
  'const [wpm, setWpm] = useState<number>(0);',
  'type KeyMetrics = Record<string, { hits: number; misses: number }>;',
  'const buffer = audioCtx.createBuffer(1, sampleRate * 0.1, sampleRate);',
  'for (const [key, count] of Object.entries(errorKeys)) { total += count; }',
  'navigator.clipboard?.writeText(summaryText).catch(() => null);',
];

const QUOTE_SNIPPETS = [
  'Speed is a byproduct of deliberate accuracy; never rush past a keystroke you have not truly mastered.',
  'Small daily improvements compound into effortless velocity when consistency outlasts short bursts of motivation.',
  'Every mistyped character is telemetry pointing directly toward the exact muscle memory worth refining next.',
  'True fluency arrives when your fingers translate thought directly onto the screen without conscious hesitation.',
  'Precision builds rhythm, rhythm builds confidence, and confidence unlocks speeds that once felt unreachable.',
  'Do not practice until you get it right once; practice until your hands simply cannot get it wrong.',
];

const SYMBOL_WORDS = [
  'v2.4', '100%', '#42', '$99.50', '[ok]', '(0..9)', 'a+b=c', '2026-12', 'x/y', 'k=16',
  '@root', '85wpm', '99.2%', '16:9', 'fn()', '{id}', '<T>', 'n>=10', 'r&d', '3.1415',
  '0xFF', '404!', '7/30', 'p*q', '->0', '::ok', '"key"', '128ms', '4kB', '90Hz'
];

export function generateStandardPrompt(category: PromptCategory, wordCount: number): string {
  if (category === 'code') {
    const picked: string[] = [];
    let currentWords = 0;
    const shuffled = [...CODE_SNIPPETS].sort(() => Math.random() - 0.5);
    let idx = 0;
    while (currentWords < wordCount) {
      const line = shuffled[idx % shuffled.length];
      picked.push(line);
      currentWords += line.split(/\s+/).length;
      idx++;
    }
    return picked.join(' ');
  }

  if (category === 'quotes') {
    const picked: string[] = [];
    let currentWords = 0;
    const shuffled = [...QUOTE_SNIPPETS].sort(() => Math.random() - 0.5);
    let idx = 0;
    while (currentWords < wordCount) {
      const q = shuffled[idx % shuffled.length];
      picked.push(q);
      currentWords += q.split(/\s+/).length;
      idx++;
    }
    return picked.join(' ');
  }

  const bank = category === 'symbols' ? [...PROSE_WORDS.slice(0, 40), ...SYMBOL_WORDS] : PROSE_WORDS;
  const words: string[] = [];
  let prev = '';
  for (let i = 0; i < wordCount; i++) {
    let candidate = bank[Math.floor(Math.random() * bank.length)];
    if (candidate === prev) {
      candidate = bank[(bank.indexOf(candidate) + 7) % bank.length];
    }
    words.push(candidate);
    prev = candidate;
  }
  return words.join(' ');
}

export interface WeakKeySummary {
  key: string;
  label: string;
  hits: number;
  misses: number;
  total: number;
  errorRate: number; // 0 to 100
}

export function getTopErrorProneKeys(keyStats: KeyStatsMap, limitCount = 8): WeakKeySummary[] {
  const rows: WeakKeySummary[] = [];
  for (const [key, stat] of Object.entries(keyStats)) {
    const total = stat.hits + stat.misses;
    if (total === 0 || stat.misses === 0) continue;
    rows.push({
      key,
      label: key === ' ' ? 'SPACE' : key.toUpperCase(),
      hits: stat.hits,
      misses: stat.misses,
      total,
      errorRate: Math.round((stat.misses / total) * 1000) / 10,
    });
  }
  return rows
    .sort((a, b) => {
      if (b.errorRate !== a.errorRate) return b.errorRate - a.errorRate;
      return b.misses - a.misses;
    })
    .slice(0, limitCount);
}

/**
 * Generates a custom adaptive practice drill heavily targeting the user's highest-error keys.
 */
export function generateAdaptiveDrill(
  keyStats: KeyStatsMap,
  wordCount = 35
): { text: string; targetKeys: string[] } {
  const weakKeys = getTopErrorProneKeys(keyStats, 5)
    .map((k) => k.key.toLowerCase())
    .filter((k) => k !== ' ' && k.length === 1);

  const fallbackTargets = ['q', 'x', 'z', 'p', 'r'];
  const targets = weakKeys.length > 0 ? weakKeys : fallbackTargets;

  const combinedBank = Array.from(new Set([...PROSE_WORDS, ...SYMBOL_WORDS]));

  // Score each word by how many occurrences of target keys it contains
  const scored = combinedBank.map((word) => {
    const lower = word.toLowerCase();
    let score = 0;
    for (let i = 0; i < targets.length; i++) {
      const targetChar = targets[i];
      const weight = targets.length - i;
      for (const ch of lower) {
        if (ch === targetChar) score += weight * 2;
      }
    }
    return { word, score };
  });

  const prioritized = scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 28)
    .map((item) => item.word);

  // Also synthesize custom bigram/trigram precision words if targets include punctuation or rare letters
  const syntheticTokens: string[] = [];
  for (const ch of targets.slice(0, 3)) {
    if (/[a-z]/.test(ch)) {
      syntheticTokens.push(`${ch}a${ch}e`, `${ch}r${ch}`, `re${ch}t`, `${ch}in${ch}`);
    } else {
      syntheticTokens.push(`v${ch}1`, `key${ch}ok`, `a${ch}b`);
    }
  }

  const pool = prioritized.length >= 6 ? [...prioritized, ...syntheticTokens] : [...PROSE_WORDS.slice(0, 20), ...syntheticTokens];
  const result: string[] = [];
  let prev = '';
  for (let i = 0; i < wordCount; i++) {
    let pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick === prev && pool.length > 1) {
      pick = pool[(pool.indexOf(pick) + 3) % pool.length];
    }
    result.push(pick);
    prev = pick;
  }

  return {
    text: result.join(' '),
    targetKeys: targets,
  };
}

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeNextStreak(
  lastPracticeDate: string,
  currentStreak: number,
  longestStreak: number
): { currentStreak: number; longestStreak: number; lastPracticeDate: string } {
  const today = getLocalDateString();
  if (lastPracticeDate === today) {
    const safeCurrent = Math.max(1, currentStreak);
    return {
      currentStreak: safeCurrent,
      longestStreak: Math.max(longestStreak, safeCurrent),
      lastPracticeDate: today,
    };
  }

  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = getLocalDateString(yesterdayDate);

  const nextCurrent = lastPracticeDate === yesterday ? currentStreak + 1 : 1;
  return {
    currentStreak: nextCurrent,
    longestStreak: Math.max(longestStreak, nextCurrent),
    lastPracticeDate: today,
  };
}

export const BADGE_CATALOG: BadgeDefinition[] = [
  {
    id: 'first-spark',
    title: 'First Signal',
    description: 'Complete your very first calibrated typing session.',
    category: 'mastery',
    requirementLabel: '1 session completed',
  },
  {
    id: 'velocity-60',
    title: 'Cruising 60',
    description: 'Break past 60 WPM with steady rhythm.',
    category: 'speed',
    requirementLabel: '60+ WPM in a session',
  },
  {
    id: 'velocity-90',
    title: 'Overdrive 90',
    description: 'Achieve 90+ WPM in any timed or word sprint.',
    category: 'speed',
    requirementLabel: '90+ WPM in a session',
  },
  {
    id: 'mach-120',
    title: 'Mach 120',
    description: 'Join the elite tier at 120+ WPM.',
    category: 'speed',
    requirementLabel: '120+ WPM in a session',
  },
  {
    id: 'surgical-98',
    title: 'Surgical Precision',
    description: 'Finish a session with 98% accuracy or higher.',
    category: 'accuracy',
    requirementLabel: '98%+ accuracy (20+ chars)',
  },
  {
    id: 'zero-error',
    title: 'Flawless Run',
    description: 'Complete an entire run with zero keystroke errors.',
    category: 'accuracy',
    requirementLabel: '100% accuracy (50+ chars)',
  },
  {
    id: 'streak-3',
    title: '3-Day Cadence',
    description: 'Practice three consecutive calendar days.',
    category: 'streak',
    requirementLabel: '3-day streak',
  },
  {
    id: 'streak-7',
    title: 'Week Warrior',
    description: 'Hold an unbroken seven-day practice streak.',
    category: 'streak',
    requirementLabel: '7-day streak',
  },
  {
    id: 'streak-30',
    title: 'Solaris Titan',
    description: 'Maintain daily typing practice for 30 straight days.',
    category: 'streak',
    requirementLabel: '30-day streak',
  },
  {
    id: 'mistake-tamer',
    title: 'Mistake Tamer',
    description: 'Complete 3 custom adaptive drills targeting weak keys.',
    category: 'mastery',
    requirementLabel: '3 adaptive drills finished',
  },
  {
    id: 'marathon-1000',
    title: 'Kiloword Runner',
    description: 'Type 1,000 cumulative words across your sessions.',
    category: 'mastery',
    requirementLabel: '1,000 total words typed',
  },
  {
    id: 'centurion-25',
    title: 'Session Veteran',
    description: 'Log 25 completed typing practice sessions.',
    category: 'mastery',
    requirementLabel: '25 sessions completed',
  },
];

export function evaluateUnlockedBadges(params: {
  existingBadges: string[];
  latestSession: TypingSession;
  totalSessions: number;
  totalWordsTyped: number;
  currentStreak: number;
  drillSessionsCount: number;
}): { allBadges: string[]; newlyUnlocked: BadgeDefinition[] } {
  const unlocked = new Set(params.existingBadges);
  const { latestSession, totalSessions, totalWordsTyped, currentStreak, drillSessionsCount } = params;

  const checks: Array<[string, boolean]> = [
    ['first-spark', totalSessions >= 1],
    ['velocity-60', latestSession.wpm >= 60],
    ['velocity-90', latestSession.wpm >= 90],
    ['mach-120', latestSession.wpm >= 120],
    ['surgical-98', latestSession.accuracy >= 98 && latestSession.charsTyped >= 20],
    ['zero-error', latestSession.errorCount === 0 && latestSession.charsTyped >= 50],
    ['streak-3', currentStreak >= 3],
    ['streak-7', currentStreak >= 7],
    ['streak-30', currentStreak >= 30],
    ['mistake-tamer', drillSessionsCount >= 3],
    ['marathon-1000', totalWordsTyped >= 1000],
    ['centurion-25', totalSessions >= 25],
  ];

  const newlyUnlocked: BadgeDefinition[] = [];
  for (const [badgeId, met] of checks) {
    if (met && !unlocked.has(badgeId)) {
      unlocked.add(badgeId);
      const def = BADGE_CATALOG.find((b) => b.id === badgeId);
      if (def) newlyUnlocked.push(def);
    }
  }

  return {
    allBadges: Array.from(unlocked).slice(0, 30),
    newlyUnlocked,
  };
}
