import {
  advance,
  choose,
  choiceUnavailableReason,
  completionTarget,
  continueChapter,
  initialState,
  markRead,
  nextSceneId,
  visibleChoices,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import {
  completedEndingV46,
  endingPerformanceV46,
  isResourceGameOver as gameOver,
} from '../../packages/narrative-core/ending-v46';
import {
  resolveRandomInvitation,
  returnFromRandomAct,
} from '../../packages/narrative-core/random-acts';
import {
  returnFromPoliticalEvent,
  schedulePoliticalEvent,
} from '../../packages/narrative-core/political-events';
import type { Effect, GameState, Scene, Story } from '../../packages/narrative-core/schema';

export const routes = ['STAR', 'CHARIOT', 'TOWER'] as const;
export const strategies = [
  'perfect',
  'steady',
  'ordinary',
  'character',
  'academy',
  'military',
  'passive',
  'poor',
  'noRandom',
  'random',
] as const;
export const people = ['alinda', 'shalia', 'tamara', 'finley'] as const;
type Route = (typeof routes)[number];
type Strategy = (typeof strategies)[number];
type Choice = Scene['choices'][number];
export type Row = {
  ps: number;
  unrest: number;
  alinda: number;
  shalia: number;
  tamara: number;
  finley: number;
};
export type Run = {
  route: Route;
  strategy: Strategy;
  seed: number;
  ending: string;
  position: string;
  chapters: Record<string, Row>;
  final: Row;
  decisions?: string[];
  repeatAnomalies?: string[];
  error?: string;
};

export function rng(seed: number) {
  let n = seed >>> 0 || 1;
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n >>> 0) / 0x100000000;
  };
}
const value = (state: GameState): Row => ({
  ps: state.campaign!.politicalPoints!,
  unrest: state.campaign!.unrest!,
  ...state.clear,
});
function choosePolicy(
  state: GameState,
  scene: Scene,
  options: Choice[],
  route: Route,
  strategy: Strategy,
  random: () => number,
  directives?: Map<string, string>
) {
  const fixed = directives?.get(scene.id);
  if (fixed) {
    const choice = options.find((c) => c.id === fixed);
    if (!choice) throw Error('Replay choice unavailable: ' + scene.id + ':' + fixed);
    return choice;
  }
  const routeIntent =
    scene.id === 'EP06_ACT06_SC07'
      ? route === 'CHARIOT' || (route === 'TOWER' && state.decisionLog.length % 2 === 0)
        ? 'B'
        : 'A'
      : scene.id === 'EP_INTERLUDE_EAST_ALARM_ACT04_SC02_S'
        ? route === 'TOWER'
          ? 'B'
          : 'A'
        : undefined;
  const intended = options.find((c) => c.id === routeIntent);
  if (intended) return intended;
  const routeChoice = options.find((c) =>
    c.effects.some((e) =>
      e.type === 'political'
        ? route === 'STAR'
          ? e.value === 'SACRED'
          : route === 'CHARIOT'
            ? e.value === 'WORLD'
            : false
        : e.type === 'reinforce' && e.value === (route !== 'TOWER')
    )
  );
  if (routeChoice) return routeChoice;
  const weights: Record<Strategy, number[]> = {
    perfect: [0.7, 1.6, 15, 5, 1.2],
    steady: [0.65, 1.25, 9, 0.5, 6],
    ordinary: [0.6, 0.95, 6, 0, 13],
    character: [0.4, 0.8, 20, 3, 7],
    academy: [0.55, 0.9, 13, 3, 8],
    military: [0.45, 0.85, 13, 2, 8],
    passive: [0.15, -0.65, 0, 0, 9],
    poor: [-0.7, -1.2, -10, -2, 5],
    noRandom: [0.6, 1.3, 15, 4, 4],
    random: [0, 0, 0, 0, 1],
  };
  const [ps, ur, clear, preferA, noise] = weights[strategy];
  function score(effects: Effect[]) {
    return effects.reduce(
      (sum, e) =>
        sum +
        (e.type === 'points'
          ? e.delta * ps * (state.campaign!.politicalPoints! < 45 ? 1.5 : 1)
          : e.type === 'unrest'
            ? -e.delta * ur
            : e.type === 'clear'
              ? e.delta *
                clear *
                ((strategy === 'academy' && e.key === 'finley') ||
                (strategy === 'military' && ['shalia', 'alinda'].includes(e.key))
                  ? 2
                  : 1)
              : 0),
      0
    );
  }
  let best = options[0],
    rank = -Infinity;
  for (const [i, c] of options.entries()) {
    const result = score(c.effects) - i * preferA + random() * noise;
    if (result > rank) {
      best = c;
      rank = result;
    }
  }
  return best;
}

const cachedJumps = new WeakMap<Story, Map<string, string>>();
function passiveJumps(story: Story) {
  const cached = cachedJumps.get(story);
  if (cached) return cached;
  const anchors = new Set(story.manifest.randomActs?.flatMap((event) => event.anchors));
  const simple = (scene: Scene) =>
    scene.kind !== 'end' &&
    scene.kind !== 'choice' &&
    scene.next &&
    story.scenes[scene.next].chapter === scene.chapter &&
    story.scenes[scene.next].kind !== 'end' &&
    scene.chapter !== 'EP11' &&
    !scene.nextWhen &&
    !scene.conditionalNext &&
    !scene.requirePositivePoliticalPoints &&
    !scene.completionEffects &&
    !scene.completionFlags &&
    !scene.settlements &&
    !scene.randomActId &&
    !scene.politicalEventId &&
    !anchors.has(scene.id);
  const jumps = new Map<string, string>();
  for (const source of Object.values(story.scenes)) {
    const visited = new Set<string>();
    let current = source;
    while (simple(current) && !visited.has(current.id)) {
      visited.add(current.id);
      current = story.scenes[current.next!];
    }
    if (current.id !== source.id) jumps.set(source.id, current.id);
  }
  cachedJumps.set(story, jumps);
  return jumps;
}

// The reader applies effects at scene boundaries. Intermediate prose history is
// discarded after each transition; the real graph, receipts and decision log are retained.
export function play(
  story: Story,
  route: Route,
  strategy: Strategy,
  seed: number,
  directives?: Map<string, string>,
  trace = false,
  lawfulNoRandom = false
): Run {
  const random = rng(seed),
    gameRng = Math.random;
  Math.random = lawfulNoRandom ? () => 0.999999 : rng(seed ^ 0xa65f7c19);
  let s = initialState(story);
  const jumps = trace ? new Map<string, string>() : passiveJumps(story);
  const chapters: Record<string, Row> = {};
  const repeatAnomalies = new Set<string>();
  const finish = (ending: string, error?: string): Run => ({
    route,
    strategy,
    seed,
    ending,
    position: s.currentSceneId,
    chapters,
    final: value(s),
    ...(trace ? { decisions: s.decisionLog, repeatAnomalies: [...repeatAnomalies] } : {}),
    ...(error ? { error } : {}),
  });
  try {
    for (let step = 0; step < 1600; step++) {
      if (gameOver(story, s)) return finish('GAME_OVER');
      s.history = [];
      s.readSegments = [];
      if (s.randomActs?.offered) {
        const accept =
          strategy !== 'noRandom' &&
          (strategy === 'perfect' ||
            strategy === 'character' ||
            strategy === 'academy' ||
            strategy === 'military' ||
            random() > (strategy === 'passive' || strategy === 'poor' ? 0.65 : 0.18));
        s = schedulePoliticalEvent(story, resolveRandomInvitation(story, s, accept));
        continue;
      }
      const jump = jumps.get(s.currentSceneId);
      if (jump) {
        s.currentSceneId = jump;
        s.currentSegmentIndex = 0;
      }
      const scene = story.scenes[s.currentSceneId];
      s.currentSegmentIndex = visibleSegments(story, s).length - 1;
      if (trace && (scene.completionEffects || scene.settlements || scene.randomActEnd)) {
        const first = markRead(story, s);
        const second = markRead(story, first);
        if (JSON.stringify(value(first)) !== JSON.stringify(value(second)))
          repeatAnomalies.add(scene.id);
      }
      const randomEvents = strategy !== 'noRandom' || lawfulNoRandom;
      if (scene.kind === 'choice') {
        const candidates = visibleChoices(story, s).filter((c) => !choiceUnavailableReason(s, c));
        if (!candidates.length) return finish('BLOCKED', 'No legal choice');
        s = choose(
          story,
          s,
          choosePolicy(s, scene, candidates, route, strategy, random, directives).id,
          randomEvents
        );
      } else if (scene.kind === 'end') {
        if (scene.specialEnding === 'RETURN_TO_TITLE') return finish('RETURN_TO_TITLE');
        s = markRead(story, s);
        if (gameOver(story, s)) return finish('GAME_OVER');
        if (s.currentSceneId !== scene.id) continue;
        if (scene.randomActEnd) {
          s = schedulePoliticalEvent(story, returnFromRandomAct(story, s));
          continue;
        }
        if (scene.politicalEventId) {
          s = returnFromPoliticalEvent(story, s);
          continue;
        }
        const ending = completedEndingV46(story, s);
        if (ending) return finish(ending);
        const target = completionTarget(story, s);
        if (scene.completion?.scope !== 'ACT') chapters[scene.chapter] = value(s);
        if (!target) return finish('BLOCKED', 'No chapter continuation');
        const expected = endingPerformanceV46(story, s)?.id;
        s = continueChapter(story, s, false, randomEvents);
        if (expected && story.scenes[s.currentSceneId].chapter !== 'EP12')
          throw Error('Resolved ending did not enter EP12');
      } else {
        const previous = s.currentSceneId;
        s = advance(story, s, randomEvents);
        if (s.currentSceneId === previous && !nextSceneId(story, s))
          return finish('BLOCKED', 'No scene continuation');
      }
    }
    return finish('BLOCKED', 'Transition limit');
  } catch (e) {
    return finish('BLOCKED', String(e));
  } finally {
    Math.random = gameRng;
  }
}
