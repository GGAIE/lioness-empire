import type { Condition, GameState, Scene, Story } from './schema';
import actTitleAllusions from './act-title-allusions.json';
import importedActTitles from './act-titles.json';
import sceneScriptures from './scene-scriptures.json';
import {
  chapterEntryAllowed,
  completionTarget,
  positionAtScene,
  clone,
  initialState,
  markRead,
  visibleSegments,
  enterPlayerChapter,
  evaluate,
  nextSceneId,
} from './engine';

type ScriptureTitle = { text: string; reference: string };
type ScriptureTitles = Readonly<Record<string, ScriptureTitle | undefined>>;

type ActTitles = Readonly<Partial<Record<string, string>>>;

const actTitles: ActTitles = actTitleAllusions;
const characterEventTitles: ActTitles = importedActTitles;
const sceneVerses: Readonly<Record<string, ScriptureTitles | undefined>> = sceneScriptures.sections;

export const actName = (number: number) =>
  ['第一幕', '第二幕', '第三幕', '第四幕', '第五幕'][number - 1] ?? `第${number}幕`;
export function actTitle(chapter: string, act: string, route?: string) {
  const key = `${chapter}_${act}`;
  // Story imports still record film references; the player-facing titles are curated separately.
  const titles = chapter === 'RANDOM_ACTS' ? characterEventTitles : actTitles;
  return (route ? titles[`${key}_${route}`] : undefined) ?? titles[key];
}

export function sceneScripture(scene: Scene) {
  const number = scene.sceneNumber ?? Number(scene.id.match(/(?:_|-)SC(\d+)/)?.[1]);
  const key = `${scene.chapter}_${scene.act}_SC${String(number).padStart(2, '0')}`;
  // Choice responses share their scene heading. Alternate worldlines and
  // side scenes with the same number retain their own authored title.
  return sceneVerses[key]?.[scene.title];
}

// Tower's common narrative has an independent free-reading session, not a new political route.
export const readingRoutes = { SACRED: '神聖線', WORLD: '世界線', TOWER: '高塔線' } as const;
export const tarotRouteLabels = { TOWER: '高塔線', CHARIOT: '戰車線', STAR: '星星線' } as const;
export type StoryTarotRoute = keyof typeof tarotRouteLabels;

// The labels change at EP10, not the underlying political allegiance or save values.
export function usesTarotRouteNames(chapter: string): boolean {
  const number = /^EP(\d+)$/.exec(chapter)?.[1];
  return number !== undefined && Number(number) >= 10;
}
export function tarotRouteForReading(route: keyof typeof readingRoutes): StoryTarotRoute {
  return route === 'TOWER' ? 'TOWER' : route === 'WORLD' ? 'CHARIOT' : 'STAR';
}
export function readingRouteForTarot(route: StoryTarotRoute): keyof typeof readingRoutes {
  return route === 'TOWER' ? 'TOWER' : route === 'CHARIOT' ? 'WORLD' : 'SACRED';
}
export function sceneTarotRoute(
  scene: Scene,
  lockedRoute?: GameState['tarotRoute']
): StoryTarotRoute | undefined {
  if (!usesTarotRouteNames(scene.chapter)) return undefined;
  const authored = /^EP\d+_(TOWER|CHARIOT|STAR)(?:_|$)/.exec(scene.id)?.[1] as
    StoryTarotRoute | undefined;
  return (
    authored ??
    scene.entryTarot ??
    (lockedRoute && lockedRoute !== 'NONE' ? lockedRoute : undefined)
  );
}
export function readingRouteLabel(route: keyof typeof readingRoutes, chapter?: string): string {
  if (chapter === undefined && route !== 'TOWER')
    return (
      readingRoutes[route] + '／' + tarotRouteLabels[tarotRouteForReading(route)] + '（第十章起）'
    );
  return chapter && usesTarotRouteNames(chapter)
    ? tarotRouteLabels[tarotRouteForReading(route)]
    : readingRoutes[route];
}
export const isTowerScene = (scene: Scene) => sceneTarotRoute(scene) === 'TOWER';
export function sceneActTitle(scene: Scene, politicalRoute: string) {
  const tarot = sceneTarotRoute(scene);
  return actTitle(scene.chapter, scene.act, tarot ? readingRouteForTarot(tarot) : politicalRoute);
}
export function sceneInCampaignEdition(story: Story, state: GameState, scene: Scene): boolean {
  if (scene.chapter === 'EP11') {
    const authored = sceneTarotRoute(scene);
    if (state.tarotRoute !== 'NONE') return !authored || authored === state.tarotRoute;
    return !authored || state.politicalRoute === readingRouteForTarot(authored);
  }
  if (scene.chapter !== 'EP10') return true;
  const tower = story.scenes.EP10_TOWER_ACT01_COMMON_SC01;
  const isTower = !!tower?.availableWhen && evaluate(state, tower.availableWhen);
  return isTowerScene(scene) === isTower;
}
export type ReadingRoute = keyof typeof readingRoutes;
export type ReadingSession = ReadingRoute | 'SHARED';

export function initialReadingState(story: Story, route: ReadingRoute): GameState {
  const state = initialState(story);
  const politicalRoute = route === 'TOWER' ? 'SACRED' : route;
  state.politicalRoute = politicalRoute;
  if (state.campaign) state.campaign.politicalRoute = politicalRoute;
  if (route === 'TOWER') state.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'HELD';
  return state;
}

function hasReadingRoute(condition: Condition, route: ReadingRoute): boolean {
  if ('all' in condition) return condition.all.some((part) => hasReadingRoute(part, route));
  if ('any' in condition) return condition.any.some((part) => hasReadingRoute(part, route));
  return (
    'path' in condition &&
    condition.path === 'politicalRoute' &&
    condition.op === 'eq' &&
    condition.value === route
  );
}

export function sceneOnReadingRoute(scene: Scene, route: ReadingRoute): boolean {
  if (route === 'TOWER') return isTowerScene(scene);
  if (isTowerScene(scene)) return false;
  return !!scene.availableWhen && hasReadingRoute(scene.availableWhen, route);
}

export interface DirectorySection {
  id: string;
  number: number;
  title: string;
  scriptureReference?: string;
  sceneIds: string[];
  read: boolean;
}
export interface DirectoryAct {
  id: string;
  number: number;
  label: string;
  title: string;
  sections: DirectorySection[];
}
export interface DirectoryChapter {
  id: string;
  number: string;
  title: string;
  subtitle?: string;
  acts: DirectoryAct[];
}
export function chapterDirectory(
  story: Story,
  readKeys: string[] = [],
  state?: GameState,
  route?: ReadingRoute
): DirectoryChapter[] {
  const read = new Set(readKeys);
  return story.manifest.chapters
    .filter((ch) => ch.status !== 'DEMO_ONLY' && !ch.libraryOnly)
    .map((ch, i) => {
      const plan = story.plan?.chapters.find((p) => p.id === ch.id);
      const scenes = Object.values(story.scenes).filter(
        (s) =>
          !ch.branchOnly &&
          s.chapter === ch.id &&
          (route
            ? sceneOnReadingRoute(s, route)
            : !state || sceneInCampaignEdition(story, state, s)) &&
          (!state ||
            !s.availableWhen ||
            evaluate(state, s.availableWhen) ||
            s.directoryVisibleWhenLocked)
      );
      const actIds = [
        ...new Set([
          ...(plan?.acts.map((a) => `ACT${String(a.number).padStart(2, '0')}`) ?? []),
          ...scenes.map((s) => s.act),
        ]),
      ];
      const acts = actIds.map((id): DirectoryAct => {
        const number = Number(id.replace('ACT', ''));
        const authored = scenes.filter((s) => s.act === id);
        const titleRoute = route ?? (authored.some(isTowerScene) ? 'TOWER' : state?.politicalRoute);
        const title = actTitle(ch.id, id, titleRoute) ?? '未命名篇章';
        const groups = new Map<number, Scene[]>();
        for (const [index, scene] of authored.entries()) {
          const n = scene.sceneNumber ?? index + 1;
          groups.set(n, [...(groups.get(n) ?? []), scene]);
        }
        return {
          id,
          number,
          label: authored.some((s) => s.interlude) ? '幕間' : actName(number),
          title,
          sections: [...groups.entries()].map(([number, group]) => {
            const eligible = state
              ? group.filter((s) => !s.availableWhen || evaluate(state, s.availableWhen))
              : group;
            const entry = eligible[0] ?? group[0];
            const readable = eligible.length ? eligible : group;
            const branchIds = new Set(readable.flatMap((s) => s.choices.map((c) => c.next)));
            const complete = (s: Scene) =>
              (state
                ? visibleSegments(story, { ...state, currentSceneId: s.id })
                : s.segments
              ).every((p) => read.has(`${s.id}:${p.id}`));
            const ordinary = readable.filter((s) => !branchIds.has(s.id));
            const decisions = readable.filter((s) => s.kind === 'choice');
            const selectedPathRead = () => {
              const visited = new Set<string>();
              let current: Scene | undefined = entry;
              while (current && !visited.has(current.id)) {
                visited.add(current.id);
                if (!complete(current)) return false;
                let target: string | undefined;
                if (current.kind === 'choice') {
                  const currentId: string = current.id;
                  const choice: Scene['choices'][number] | undefined = current.choices.find((c) =>
                    state!.decisionLog.includes(`${currentId}:${c.id}`)
                  );
                  if (!choice) return false;
                  target = choice.next;
                } else target = nextSceneId(story, { ...state!, currentSceneId: current.id });
                current = readable.find((s) => s.id === target);
              }
              return true;
            };
            const scripture = sceneScripture(entry);
            return {
              id: entry.id,
              number,
              title: scripture?.text ?? entry.title,
              scriptureReference: scripture?.reference,
              sceneIds: group.map((s) => s.id),
              read:
                eligible.length > 0 &&
                (state
                  ? selectedPathRead()
                  : ordinary.every(complete) &&
                    decisions.every((s) =>
                      s.choices.some((c) => complete(group.find((b) => b.id === c.next)!))
                    )),
            };
          }),
        };
      });
      return {
        id: ch.id,
        number: ch.interludeAfter
          ? '幕'
          : ch.id === 'PROLOGUE'
            ? '序'
            : (ch.id.match(/^EP(\d{2})$/)?.[1] ?? String(i).padStart(2, '0')),
        title: ch.title,
        subtitle: ch.subtitle,
        acts,
      };
    })
    .filter((chapter) => !route || chapter.acts.some((act) => act.sections.length));
}
// Unread prose can be opened directly, but an unresolved decision is a gate.
// Only the committed branch is traversed; other branch responses stay out of the menu.
export const matchesStoryPassword = (password: string) => password.trim() === 'best';
export function navigableScenes(
  story: Story,
  state: GameState,
  unlocked = false,
  route?: ReadingRoute
): Set<string> {
  if (unlocked)
    return new Set(
      chapterDirectory(story, [], state, route).flatMap((c) =>
        c.acts.flatMap((a) =>
          a.sections
            .filter(
              (s) =>
                c.id !== 'EP12' &&
                chapterEntryAllowed(story, state, c.id, true) &&
                (!story.scenes[s.id].availableWhen ||
                  evaluate(state, story.scenes[s.id].availableWhen!))
            )
            .map((s) => s.id)
        )
      )
    );
  const reached = new Set<string>();
  const visit = (id: string) => {
    const scene = story.scenes[id];
    if (
      !scene ||
      scene.status === 'DEMO_ONLY' ||
      scene.chapter === 'EP12' ||
      reached.has(id) ||
      !sceneInCampaignEdition(story, state, scene) ||
      (scene.availableWhen && !evaluate(state, scene.availableWhen))
    )
      return;
    reached.add(id);
    if (scene.kind === 'choice') {
      const chosen = scene.choices.find((c) => state.decisionLog.includes(`${id}:${c.id}`));
      if (chosen) visit(chosen.next);
    } else {
      const next = nextSceneId(story, { ...state, currentSceneId: scene.id });
      if (next) visit(next);
      const continuation = completionTarget(story, { ...state, currentSceneId: scene.id });
      if (
        continuation &&
        (story.scenes[continuation]?.chapter === scene.chapter ||
          state.readChapters.includes(scene.chapter))
      )
        visit(continuation);
    }
  };
  story.manifest.chapters
    .filter((c) => c.status !== 'DEMO_ONLY')
    .forEach((c) => {
      if (!c.entry || !chapterEntryAllowed(story, state, c.id)) return;
      const planned = story.plan?.chapters.find((p) => p.id === c.id);
      const previous = story.plan?.chapters.find((p) => p.order === (planned?.order ?? 0) - 1);
      if (
        c.interludeAfter
          ? state.readChapters.includes(c.interludeAfter)
          : !planned ||
            planned.order <= 1 ||
            state.campaign?.chapter === c.id ||
            state.campaign?.upkeep.some((r) => r.chapter === c.id) ||
            (previous && state.readChapters.includes(c.entryAfter ?? previous.id))
      ) {
        const entry = story.scenes[c.entry];
        // Chapters whose opening differs by worldline have two authored roots.
        // Use the matching opening rather than exposing another route's text.
        const matching =
          entry &&
          (!sceneInCampaignEdition(story, state, entry) ||
            (entry.availableWhen && !evaluate(state, entry.availableWhen)))
            ? Object.values(story.scenes).find(
                (s) =>
                  s.chapter === c.id &&
                  s.act === entry.act &&
                  s.sceneNumber === entry.sceneNumber &&
                  sceneInCampaignEdition(story, state, s) &&
                  s.availableWhen &&
                  evaluate(state, s.availableWhen)
              )
            : entry;
        if (matching) visit(matching.id);
      }
    });
  return reached;
}
export function openDirectorySection(
  story: Story,
  state: GameState,
  id: string,
  unlocked = false,
  route?: ReadingRoute
): GameState {
  if (state.randomActs?.active || state.randomActs?.offered)
    throw Error('請先完成或延後角色事件。');
  if (state.politicalEvents?.active && !state.politicalEvents.active.preview)
    throw Error('請先完成政務事件。');
  if (state.flags.EP10_TOWER_ACT02_XIII_COMMITTED === true) throw Error('這段歷史已經結束。');
  if (
    story.manifest.resourceExhaustionEnding &&
    state.flags[story.manifest.resourceExhaustionEnding.flag] === true
  )
    throw Error('這段歷史已經結束，請開始新遊戲或讀取先前存檔。');
  if (
    route &&
    (!unlocked ||
      (route === 'TOWER'
        ? !isTowerScene(story.scenes[id]) || state.politicalRoute === 'NONE'
        : state.politicalRoute !== route))
  )
    throw Error('請先開啟對應世界線的自由閱讀。');
  if (!navigableScenes(story, state, unlocked, route).has(id))
    throw Error('請先完成前一小節的選擇。');
  let n =
    story.scenes[state.currentSceneId].status === 'DEMO_ONLY' ? initialState(story) : clone(state);
  if (!unlocked) n = enterPlayerChapter(story, n, story.scenes[id].chapter);
  if (
    story.manifest.resourceExhaustionEnding &&
    n.currentSceneId === story.manifest.resourceExhaustionEnding.scene
  )
    return n;
  return positionAtScene(story, n, id);
}
export function continueCommittedChoice(story: Story, state: GameState): GameState {
  const scene = story.scenes[state.currentSceneId];
  const chosen = scene.choices.find((c) => state.decisionLog.includes(`${scene.id}:${c.id}`));
  if (
    scene.kind !== 'choice' ||
    !chosen ||
    state.currentSegmentIndex !== visibleSegments(story, state).length - 1
  )
    throw Error('尚未讀完已選路線的小節。');
  const n = markRead(story, state);
  if (n.currentSceneId !== state.currentSceneId) return n;
  n.currentSceneId = chosen.next;
  n.currentSegmentIndex = 0;
  return n;
}
