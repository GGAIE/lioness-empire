import type { GameState, Story } from './schema';

export const importantCharacters = [
  { key: 'alinda', name: '艾琳達', letter: 'A' },
  { key: 'finley', name: '芬利', letter: 'F' },
  { key: 'tamara', name: '塔瑪拉', letter: 'T' },
  { key: 'shalia', name: '莎莉雅', letter: 'S' },
] as const;
type Character = (typeof importantCharacters)[number]['key'];
type Outcome = 'COMPLETE' | 'FAILED' | 'IN_PROGRESS';
type Category = 'MAIN' | 'RANDOM' | 'SUPPLEMENTAL';
export interface CharacterEventReceipt {
  id: string;
  character: Character;
  title: string;
  chapter: string;
  category: Category;
  outcome: Outcome;
}
type Rule = {
  id: string;
  character: Character;
  title: string;
  chapter: string;
  category?: Category;
  evaluate: (state: GameState) => Outcome | undefined;
};

function value(s: GameState, key: string) {
  return s.unverifiedHistoryFlags?.includes(key) ? undefined : s.flags[key];
}
const yes = (s: GameState, key: string) => value(s, key) === true;
const status =
  (key: string, passed: string, failed: readonly string[], progress: readonly string[] = []) =>
  (s: GameState): Outcome | undefined => {
    const v = value(s, key);
    if (v === passed) return 'COMPLETE';
    if (typeof v === 'string' && failed.includes(v)) return 'FAILED';
    if (typeof v === 'string' && progress.includes(v)) return 'IN_PROGRESS';
  };
const receipt =
  (success: string, finished?: string) =>
  (s: GameState): Outcome | undefined =>
    yes(s, success)
      ? 'COMPLETE'
      : finished && yes(s, finished) && value(s, success) === false
        ? 'FAILED'
        : undefined;

// Only source-backed success receipts; a numeric CLEAR increase, a visited scene,
// an unfinished multi-part event, or a generic story flag isn't proof of completion.
const rules: Rule[] = [
  {
    id: 'A1',
    character: 'alinda',
    title: '災區調查與救援安排',
    chapter: 'EP06',
    evaluate: status('A1_STATUS', 'SUCCESS', ['FAILED']),
  },
  {
    id: 'A2',
    character: 'alinda',
    title: '卡巴剛得的地方協助',
    chapter: 'EP07',
    evaluate: (s) =>
      yes(s, 'ALINDA_A2_CLEAR')
        ? 'COMPLETE'
        : (s.politicalRoute === 'SACRED'
              ? yes(s, 'EP07_S3_A2_RECORDED')
              : s.politicalRoute === 'WORLD' && yes(s, 'EP07_W5_A2_RESOLVED')) &&
            value(s, 'ALINDA_A2_CLEAR') === false
          ? 'FAILED'
          : undefined,
  },
  {
    id: 'A3',
    character: 'alinda',
    title: '古老傳承與地方協調',
    chapter: 'EP08',
    evaluate: (s) =>
      s.politicalRoute === 'SACRED'
        ? receipt('EP08_SACRED_ALINDA_EVENT_CLEAR_GRANTED', 'EP08_S3_SETTLED')(s)
        : s.politicalRoute === 'WORLD'
          ? status('EP08_WORLD_EIRINDA_SURVEY_RESULT', 'SUCCESS', ['FAILURE'])(s)
          : undefined,
  },
  {
    id: 'A4',
    character: 'alinda',
    title: '尼爾斯的調查',
    chapter: 'EP09–EP11',
    evaluate: (s) =>
      yes(s, 'NILS_EVENT_PENDING_EP11') ||
      (s.politicalRoute === 'SACRED' &&
        (yes(s, 'EP09_S3_ALINDA_DELIVERED') || yes(s, 'EP09_S4_KARA_JOINT_INVESTIGATION'))) ||
      (s.politicalRoute === 'WORLD' &&
        (yes(s, 'EP09_W3_SUCCESS') ||
          yes(s, 'EP09_W4_SCORE_SETTLED') ||
          yes(s, 'EP09_W3_SOURCE_FAILED') ||
          yes(s, 'EP09_W3_SELF_SEARCH_FAILED') ||
          yes(s, 'EP09_W3_KAZIMIR_FRICTION')))
        ? 'IN_PROGRESS'
        : undefined,
  },
  {
    id: 'F1',
    character: 'finley',
    title: '東北塔的研究支線',
    chapter: 'EP04',
    evaluate: status(
      'FINLEY_RESEARCH_F1_STATE',
      'CLEARED',
      ['DECLINED'],
      ['ACTIVE', 'MATERIAL_OBTAINED']
    ),
  },
  {
    id: 'F2',
    character: 'finley',
    title: '奧特丹帳冊調查',
    chapter: 'EP05–EP06',
    evaluate: (s) =>
      receipt('F2_CLEAR', 'F2_RESOLVED')(s) ??
      (yes(s, 'F2_INVESTIGATION_PENDING') ? 'IN_PROGRESS' : undefined),
  },
  {
    id: 'F3',
    character: 'finley',
    title: '學院授權',
    chapter: 'EP06',
    evaluate: (s) =>
      yes(s, 'F3_CLEAR')
        ? 'COMPLETE'
        : value(s, 'F3_RESOLUTION') === 'AD_HOC_ONLY'
          ? 'FAILED'
          : undefined,
  },
  {
    id: 'F4',
    character: 'finley',
    title: '魔法學派貨物調查',
    chapter: 'EP07',
    evaluate: (s) =>
      receipt('F4_CLEAR', 'EP07_T2_F4_RESOLVED')(s) ??
      (yes(s, 'F4_STARTED') ? 'IN_PROGRESS' : undefined),
  },
  {
    id: 'F5',
    character: 'finley',
    title: '研究與調查支線',
    chapter: 'EP08',
    evaluate: (s) =>
      s.politicalRoute === 'SACRED'
        ? receipt('EP08_SACRED_ACT05_F5_CLEAR_GRANTED', 'EP08_SACRED_ACT05_F5_RESOLVED')(s)
        : s.politicalRoute === 'WORLD'
          ? yes(s, 'EP08_WORLD_ACT05_F5_COMPLETE')
            ? 'COMPLETE'
            : value(s, 'EP08_WORLD_ACT05_F5_CHOICE') === 'B'
              ? 'FAILED'
              : undefined
          : undefined,
  },
  {
    id: 'F-EP10-COORDINATION',
    character: 'finley',
    title: '魔法學派的代表協調',
    chapter: 'EP10',
    evaluate: (s) =>
      s.tarotRoute !== 'STAR'
        ? undefined
        : yes(s, 'STAR_EP10_FINLEY_CLEAR') && yes(s, 'STAR_MAGIC_SEATS_RESOLVED')
          ? 'COMPLETE'
          : ['JOINT_FAILED', 'ROYAL_ONLY'].includes(String(value(s, 'STAR_EP10_FINLEY_RESOLUTION')))
            ? 'FAILED'
            : ['AUTO_NEW_SEAL', 'JOINT_PENDING'].includes(
                  String(value(s, 'STAR_EP10_FINLEY_RESOLUTION'))
                )
              ? 'IN_PROGRESS'
              : undefined,
  },
  {
    id: 'T1',
    character: 'tamara',
    title: '路恩流亡貴族的安置',
    chapter: 'EP04–EP05',
    evaluate: status('T1_STATUS', 'SUCCESS', ['FAILED']),
  },
  {
    id: 'T2',
    character: 'tamara',
    title: '城門與貨運調查',
    chapter: 'EP06–EP07',
    evaluate: (s) =>
      receipt('T2_CLEAR', 'EP07_T2_F4_RESOLVED')(s) ??
      (yes(s, 'T2_STARTED') ? 'IN_PROGRESS' : undefined),
  },
  {
    id: 'S1',
    character: 'shalia',
    title: '接收路恩流亡貴族',
    chapter: 'EP05',
    evaluate: status('S1_STATUS', 'SUCCESS', ['FAILED']),
  },
  {
    id: 'S2',
    character: 'shalia',
    title: '難民的安置',
    chapter: 'EP06',
    evaluate: status('S2_REFUGEE_OUTCOME', 'SUCCESS', ['FAILURE']),
  },
  {
    id: 'S3',
    character: 'shalia',
    title: '誰的共同體',
    chapter: 'EP07',
    evaluate: receipt('S3_CLEAR'),
  },
  // EP08 has its own confirmed scene result. Its link to S3's lower half is not approved.
  // Show the real result, but avoid silently counting it twice in the event total.
  {
    id: 'S-EP08-RELIEF',
    character: 'shalia',
    title: '第三團災後救濟',
    chapter: 'EP08',
    category: 'SUPPLEMENTAL',
    evaluate: (s) =>
      s.politicalRoute === 'SACRED'
        ? status('EP08_SACRED_SHALIA_ACT04_EVENT', 'COMPLETE', ['FAILED', 'FAILURE'])(s)
        : s.politicalRoute === 'WORLD'
          ? status('EP08_WORLD_SHALIA_ACT04_EVENT', 'COMPLETE', ['FAILED', 'FAILURE'])(s)
          : undefined,
  },
];

export function characterEventReceipts(story: Story, state: GameState): CharacterEventReceipt[] {
  const found = new Map<string, CharacterEventReceipt>();
  for (const r of rules) {
    const outcome = r.evaluate(state);
    if (outcome)
      found.set(r.id, {
        id: r.id,
        character: r.character,
        title: r.title,
        chapter: r.chapter,
        category: r.category ?? 'MAIN',
        outcome,
      });
  }
  // The old planning system can also store genuine explicit event-part receipts.
  // A multi-part event counts once only after every required part succeeds.
  for (const event of story.plan?.events ?? []) {
    if (state.campaign?.mode !== 'PLAYER') continue;
    const parts = event.parts.map((p) => state.campaign!.eventParts[p.id]);
    if (!parts.some((x) => x !== undefined)) continue;
    if (found.has(event.id)) {
      // Current script-specific receipts supersede a stale planning record.
      continue;
    }
    // The latest EP10 coordination event has a distinct receipt; its historical F7
    // mapping was left unresolved. Do not double-count an old F7 ledger entry.
    if (event.id === 'F7' && found.has('F-EP10-COORDINATION')) continue;
    const outcome: Outcome = parts.every((x) => x === 'SUCCEEDED')
      ? 'COMPLETE'
      : parts.includes('FAILED')
        ? 'FAILED'
        : 'IN_PROGRESS';
    found.set(event.id, {
      id: event.id,
      character: event.character,
      title: event.title,
      chapter: event.chapters.join('–'),
      category: 'MAIN',
      outcome,
    });
  }
  for (const e of story.manifest.randomActs ?? []) {
    const record = state.randomActs?.records[e.id];
    if (!record) continue;
    const outcome = e.outcomes.find(
      (o) =>
        o.first === record.first &&
        o.second === record.second &&
        o.ending === record.ending &&
        o.success === record.success
    );
    if (!outcome) continue;
    found.set(e.id, {
      id: e.id,
      character: e.character,
      title: e.title,
      chapter: record.chapter,
      category: 'RANDOM',
      outcome: outcome.success ? 'COMPLETE' : 'FAILED',
    });
  }
  return [...found.values()];
}

export function characterEventProgress(story: Story, state: GameState) {
  const receipts = characterEventReceipts(story, state);
  const characters = importantCharacters.map((c) => {
    const events = receipts.filter((e) => e.character === c.key);
    const count = (category: Category) =>
      events.filter((e) => e.category === category && e.outcome === 'COMPLETE').length;
    const main = count('MAIN'),
      random = count('RANDOM'),
      supplemental = count('SUPPLEMENTAL');
    return {
      ...c,
      main,
      random,
      supplemental,
      total: main + random,
      clear: state.clear[c.key],
      events,
    };
  });
  return {
    characters,
    total: characters.reduce((sum, c) => sum + c.total, 0),
    supplemental: characters.reduce((sum, c) => sum + c.supplemental, 0),
  };
}
