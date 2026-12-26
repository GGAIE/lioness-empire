import contract from '../../content/sources/endings/v4.6/ending_contract.json' with { type: 'json' };
import {
  endingClearCapsV46,
  EndingSnapshotV46Schema,
  type EndingSnapshotV46,
} from './ending-schema-v46';
import type { GameState, Story } from './schema';

export const GAME_OVER_SCENE = 'GAME_OVER_RESOURCE_EXHAUSTED';
export const RETIRED_RESOURCE_SCENE = 'ENDING-VI-TREATY';
export const endingCatalogV46 = contract.endings
  .map((ending) =>
    ending.id === 'T01'
      ? {
          ...ending,
          quality: 'BAD',
          stage: 'EP12',
          condition_summary: '高塔線啡爾斯敦分支完成第十一章，並讀完第十二章的結局演出。',
          story_summary: '關門之後由艾莉救援。死神結局於第十二章結算。',
        }
      : ending.id === 'T02' || ending.id === 'T03'
        ? {
            ...ending,
            quality: 'BAD',
            stage: 'EP12',
            condition_summary:
              ending.id === 'T02'
                ? '完成奧特丹分支，原世界線為神聖線。'
                : '完成奧特丹分支，原世界線為世界線。',
          }
        : ending
  )
  .sort((a, b) => a.arcana.number - b.arcana.number);
export type EndingIdV46 =
  | `S0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`
  | `C0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`
  | `T0${1 | 2 | 3 | 4 | 5}`;
export function epiloguePreviews(story: Story) {
  return endingCatalogV46
    .map((ending) => ({
      id: ending.id,
      route: ending.route as LockedRoute,
      title: ending.title_zh,
      entry: `EP12_${ending.route}_${ending.id}_ACT01_SC01`,
    }))
    .filter(({ entry }) => story.scenes[entry]?.chapter === 'EP12');
}

export type PoliticalOrigin = 'SACRED' | 'WORLD';
export type LockedRoute = 'STAR' | 'CHARIOT' | 'TOWER';
export const isEndingIdV46 = (id: string): id is EndingIdV46 =>
  endingCatalogV46.some((e) => e.id === id);
export const endingCard = (id: EndingIdV46) => endingCatalogV46.find((e) => e.id === id)!;

/** Pure spec/QA evaluator. Never a routing target or a collection award. */
export type EndingPreviewInput = {
  route?: LockedRoute;
  origin?: PoliticalOrigin;
  PS?: number;
  UNREST?: number;
  A?: number;
  S?: number;
  T?: number;
  F?: number;
  send?: boolean;
  act02_passed?: boolean;
  act04_passed?: boolean;
  ALINDA_MEETS?: boolean;
  ep11_completed?: boolean;
  branch?: EndingSnapshotV46['towerOutcome'];
  terminal?: string;
  request_canon_check?: boolean;
  PS_before?: number;
  delta?: number;
  PS_after?: number;
  PS_sequence?: number[];
};
export type EndingPreviewStage =
  'INTERLUDE' | 'PS_CHANGE' | 'EP10_END' | 'EP10_ACT02' | 'EP10_ACT04' | 'BEFORE_EP11' | 'EP12';
export type PreviewResult =
  | EndingIdV46
  | LockedRoute
  | 'CONTINUE'
  | 'MAIN_MENU'
  | 'BAD_UNRESOLVED'
  | 'CANON_GATE_TBD'
  | 'BLOCK_EP12'
  | 'SKIP_ALREADY_TERMINATED'
  | 'RESTORATION'
  | 'SOUTHERN_REGIME'
  | 'NEEDS_HISTORY';

export function interludeRoute(
  origin: PoliticalOrigin,
  shalia: number,
  send: boolean
): LockedRoute {
  return shalia === 0 || !send ? 'TOWER' : origin === 'SACRED' ? 'STAR' : 'CHARIOT';
}
export function previewEndingV46(stage: EndingPreviewStage, v: EndingPreviewInput): PreviewResult {
  if (v.terminal) return 'SKIP_ALREADY_TERMINATED';
  if (
    (v.PS !== undefined && v.PS <= 0) ||
    v.PS_sequence?.some((p) => p <= 0) ||
    (stage === 'EP10_END' &&
      v.PS_before !== undefined &&
      (v.PS_before <= 0 || (v.PS_after !== undefined && v.PS_after <= 0)))
  )
    return 'MAIN_MENU';
  switch (stage) {
    case 'INTERLUDE':
      return v.origin !== undefined && v.S !== undefined && v.send !== undefined
        ? interludeRoute(v.origin, v.S, v.send)
        : 'NEEDS_HISTORY';
    case 'PS_CHANGE':
    case 'EP10_END':
      return 'CONTINUE';
    case 'EP10_ACT02':
      return v.S === undefined || v.F === undefined ? 'NEEDS_HISTORY' : 'CONTINUE';
    case 'EP10_ACT04':
      return v.act02_passed !== true || v.T === undefined || !v.origin
        ? 'NEEDS_HISTORY'
        : v.T === 0
          ? v.origin === 'SACRED'
            ? 'T02'
            : 'T03'
          : 'CONTINUE';
    case 'BEFORE_EP11':
      return !v.act02_passed || !v.act04_passed || v.ALINDA_MEETS === undefined
        ? 'NEEDS_HISTORY'
        : v.ALINDA_MEETS
          ? 'RESTORATION'
          : 'SOUTHERN_REGIME';
    case 'EP12':
      break;
  }
  if (v.route === 'TOWER' || (!v.route && v.branch)) {
    if (v.ep11_completed !== true) return 'BLOCK_EP12';
    if (v.branch === 'DEATH_XIII') return 'T01';
    if (v.branch === 'OTTERDAM_EXILE')
      return v.origin === 'SACRED' ? 'T02' : v.origin === 'WORLD' ? 'T03' : 'NEEDS_HISTORY';
    return v.branch === 'RESTORATION'
      ? 'T05'
      : v.branch === 'SOUTHERN_REGIME'
        ? 'T04'
        : 'NEEDS_HISTORY';
  }
  if (!v.route || v.PS == null || v.A == null || v.T == null || v.F == null) return 'NEEDS_HISTORY';
  if (v.route === 'STAR') {
    return starEndingV46({
      PS: v.PS,
      A: v.A,
      F: v.F,
      S: v.S,
      T: v.T,
      UNREST: v.UNREST,
    });
  }
  return chariotEndingV46({ PS: v.PS, A: v.A, T: v.T, F: v.F, S: v.S, UNREST: v.UNREST });
}

function chariotEndingV46(v: {
  PS: number;
  A: number;
  T: number;
  F: number;
  S?: number;
  UNREST?: number;
}): PreviewResult {
  if (v.UNREST == null) return 'NEEDS_HISTORY';
  if (v.UNREST > 90) return 'C08';
  if (v.F === 0) return 'C04';
  if (v.A === 0) return 'C02';
  if (v.T === 0) return 'C03';
  if (v.PS < 45) return v.F > 7 ? 'C05' : 'C01';
  if (v.PS === 45) return 'C06';
  if (v.S == null) return 'NEEDS_HISTORY';
  return v.A + v.S + v.T + v.F > 10 ? 'C07' : 'C06';
}

function starBadEndingV46(v: { PS: number; UNREST?: number; F: number; A: number; T: number }) {
  // Political-point exhaustion is handled by the global terminal rule before this function.
  if ((v.UNREST ?? 0) > 90) return 'S09';
  if (v.PS < 45) return v.F > 7 ? 'S05' : 'S01';
  if (v.F === 0) return 'S03';
  if (v.A === 0) return 'S02';
  if (v.T === 0) return 'S04';
  return undefined;
}

type StarEndingInput = Parameters<typeof starBadEndingV46>[0] & { S?: number };

export function meetsStarCanonV46(v: StarEndingInput): boolean {
  return (
    v.PS >= 100 &&
    v.UNREST != null &&
    v.UNREST <= 50 &&
    v.A === endingClearCapsV46.A &&
    v.F === endingClearCapsV46.F &&
    v.T >= 3 &&
    v.S != null &&
    v.S >= 3
  );
}

function starEndingV46(v: StarEndingInput): PreviewResult {
  const earlier = starBadEndingV46(v);
  if (earlier) return earlier;
  if (v.PS === 45) return 'S06';
  if (v.S == null) return 'NEEDS_HISTORY';
  if (
    v.PS >= 100 &&
    v.A === endingClearCapsV46.A &&
    v.F === endingClearCapsV46.F &&
    v.T >= 3 &&
    v.S >= 3 &&
    v.UNREST == null
  )
    return 'NEEDS_HISTORY';
  if (meetsStarCanonV46(v)) return 'S08';
  return v.A + v.S + v.T + v.F > 10 ? 'S07' : 'S06';
}

/** Diagnostic classification is independent of the runtime scene bindings. */
export function assessFinalEndingV46(snapshot: EndingSnapshotV46 | undefined) {
  if (!snapshot)
    return { candidate: null, ready: false as const, pending: ['EP11_FINAL_SNAPSHOT'] };
  const result = previewEndingV46('EP12', {
    ...snapshot,
    ep11_completed: true,
    branch: snapshot.towerOutcome,
  });
  const pending: string[] = [];
  if (snapshot.route === 'TOWER' && !snapshot.towerOutcome) pending.push('TOWER_EP11_OUTCOME');
  if (isEndingIdV46(result)) pending.push('APPROVED_ENDING_SCRIPT_AND_CG');
  else if (!pending.length) pending.push('UNRESOLVED');
  return { candidate: isEndingIdV46(result) ? result : null, ready: false as const, pending };
}

export function isResourceGameOver(story: Story, state: GameState): boolean {
  return (
    story.manifest.resourceExhaustionEnding?.ending === 'GAME_OVER' &&
    (state.currentSceneId === GAME_OVER_SCENE ||
      (state.flags.POLITICAL_POINTS_EXHAUSTED === true && state.campaign?.sealed === true))
  );
}
export function hasDeathXiiiHistory(state: GameState) {
  return (
    state.tarotRoute === 'TOWER' &&
    state.flags.TOWER_SUBROUTE === 'FEIERSTONE' &&
    state.flags.EP10_TOWER_ACT02_BRANCH === 'C' &&
    state.flags.EP10_TOWER_ACT02_S === 0 &&
    state.flags.EP10_TOWER_ACT02_F === 0 &&
    state.flags.EP11_TOWER_ELIA_SAFEHOUSE_ESTABLISHED === true &&
    state.flags.EP10_TOWER_ACT02_XIII_COMMITTED !== true
  );
}

export function hasTowerOutcomeHistory(
  state: GameState,
  outcome: EndingSnapshotV46['towerOutcome']
) {
  if (
    !outcome ||
    state.tarotRoute !== 'TOWER' ||
    state.flags.EP10_TOWER_ACT02_XIII_COMMITTED === true
  )
    return false;
  if (outcome === 'DEATH_XIII') return hasDeathXiiiHistory(state);
  if (outcome === 'OTTERDAM_EXILE')
    return state.flags.TOWER_SUBROUTE === 'OTTERDAM' && !!towerExileHistory(state);
  const destination = outcome === 'RESTORATION' ? 'KABAGANGDE' : 'KALADIN_DROG';
  const flight = state.flags.EP10_TOWER_ACT04_T_SNAPSHOT;
  return (
    state.flags.TOWER_SUBROUTE === destination &&
    state.flags.EP10_TOWER_ACT04_BRANCH === 'A' &&
    typeof flight === 'number' &&
    flight > 0
  );
}

/** Only a completed EP11 branch with a supported, authored scene chain can enter EP12. */
export function endingPerformanceV46(story: Story, state: GameState) {
  const snapshot = state.endingSnapshotV46;
  if (
    !snapshot ||
    snapshot.route !== state.tarotRoute ||
    !state.campaign?.politicalPoints ||
    state.campaign.politicalPoints !== snapshot.PS ||
    !state.campaign?.sealed ||
    state.campaign.mode !== 'PLAYER' ||
    !state.readChapters.includes('EP11') ||
    isResourceGameOver(story, state) ||
    snapshot.origin !== state.politicalRoute ||
    !story.manifest.chapters.some(
      (chapter) =>
        chapter.id === 'EP12' &&
        (chapter.status === 'AVAILABLE' || chapter.status === 'DRAFT_AVAILABLE')
    )
  )
    return;
  const source = story.scenes[snapshot.sourceSceneId];
  if (
    source?.chapter !== 'EP11' ||
    source.kind !== 'end' ||
    source.completion?.nextChapterId !== 'EP12' ||
    (snapshot.route === 'TOWER'
      ? source.endingV46TowerOutcome !== snapshot.towerOutcome ||
        !hasTowerOutcomeHistory(state, snapshot.towerOutcome)
      : source.entryTarot !== snapshot.route ||
        snapshot.origin !== (snapshot.route === 'STAR' ? 'SACRED' : 'WORLD'))
  )
    return;

  let id = previewEndingV46('EP12', {
    ...snapshot,
    ep11_completed: true,
    branch: snapshot.towerOutcome,
  });
  if (snapshot.legacyStarS07) {
    if (id !== 'S08' || state.campaign.chapter !== 'EP12') return;
    id = 'S07';
  }
  if (!id || !isEndingIdV46(id)) return;
  const prefix = `EP12_${snapshot.route}_${id}_ACT01_SC`;
  const target =
    snapshot.route !== 'TOWER'
      ? prefix + '01'
      : snapshot.origin === 'WORLD' && id === 'T03'
        ? source.completion.nextVariants?.find((variant) => variant.next === prefix + '01')?.next
        : source.completion.nextSceneId;
  const entry = story.scenes[target ?? ''];
  // Older single-scene Death performances use the existing ARCANA_13 marker.
  const legacy = id === 'T01' && entry?.specialEnding === 'ARCANA_13';
  if (!entry || (!legacy && entry.id !== prefix + '01')) return;

  const scenes = new Set<string>();
  const chariotCgIds = new Set<string>();
  let current = entry;
  while (current) {
    if (
      current.chapter !== 'EP12' ||
      current.status === 'DEMO_ONLY' ||
      (!legacy && !current.id.startsWith(prefix)) ||
      scenes.has(current.id) ||
      current.choices.length ||
      current.completion ||
      current.conditionalNext ||
      current.nextWhen
    )
      return;
    scenes.add(current.id);
    if (snapshot.route === 'CHARIOT') {
      // An incomplete production can be read in the directory but cannot award a card.
      if (!current.cg || current.segments.some((segment) => segment.visual === 'BLANK')) return;
      chariotCgIds.add(current.cg);
      for (const segment of current.segments) if (segment.cg) chariotCgIds.add(segment.cg);
    }
    if (current.kind === 'end') {
      if (
        snapshot.route === 'CHARIOT' &&
        (scenes.size !== 4 ||
          chariotCgIds.size !== 10 ||
          story.assets.filter((asset) => chariotCgIds.has(asset.id) && asset.status === 'APPROVED')
            .length !== chariotCgIds.size)
      )
        return;
      if (!current.next && current.segments.length && !current.segments.at(-1)?.when)
        return { id, entry, finale: current, scenes };
      return;
    }
    current = story.scenes[current.next ?? ''];
  }
}

export function completedEndingV46(story: Story, state: GameState): EndingIdV46 | undefined {
  if (state.campaign?.chapter !== 'EP12') return;
  const performance = endingPerformanceV46(story, state);
  if (!performance || performance.finale.id !== state.currentSceneId) return;
  const final = performance.finale.segments.at(-1);
  if (final && state.readSegments.includes(performance.finale.id + ':' + final.id))
    return performance.id;
}

/** Retain historically awarded cards already saved in collection metadata. */
export function collectedEndingIdsV46(ids: readonly string[]): EndingIdV46[] {
  const result = new Set<EndingIdV46>();
  for (const id of ids) {
    if (id === 'ARCANA_13') result.add('T01');
    else if (isEndingIdV46(id)) result.add(id);
  }
  return [...result].sort((a, b) => endingCard(a).arcana.number - endingCard(b).arcana.number);
}

/** Read the existing ACT04 receipts, never the current CLEAR total. */
function towerExileHistory(state: GameState): EndingIdV46 | undefined {
  if (
    state.tarotRoute !== 'TOWER' ||
    state.flags.TOWER_DELAY_SECURED !== true ||
    state.flags.EP10_TOWER_ACT02_XIII_COMMITTED === true ||
    state.flags.POLITICAL_POINTS_EXHAUSTED === true ||
    state.flags.EP10_TOWER_ACT04_T_SNAPSHOT !== 0 ||
    state.flags.EP10_TOWER_ACT04_BRANCH !== 'B' ||
    state.flags.EP10_TOWER_ACT04_ESCAPE_METHOD !== 'TELEPORT' ||
    state.flags.EP10_TOWER_ACT04_OTTEDAN_ARRIVED !== true
  )
    return;
  if (
    state.politicalRoute === 'SACRED' &&
    state.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER === 'ALYSSIA'
  )
    return 'T02';
  if (state.politicalRoute === 'WORLD' && state.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER === 'ELLA')
    return 'T03';
}

export function towerExileCandidateV46(state: GameState): EndingIdV46 | undefined {
  return state.campaign?.sealed ? undefined : towerExileHistory(state);
}

/** The planned character-event ledger and completed random events are distinct
 * evidence sources; current live mainline uses CLEAR and flags, not the plan ledger.
 * Do not manufacture a total or set a threshold from either source. */
export function alindaEventEvidence(story: Story, state: GameState) {
  const completedPlanned = (story.plan?.events ?? [])
    .filter(
      (e) =>
        e.character === 'alinda' &&
        e.parts.every((p) => state.campaign?.eventParts[p.id] === 'SUCCEEDED')
    )
    .map((e) => e.id);
  const completedRandom = (story.manifest.randomActs ?? [])
    .filter((e) => e.character === 'alinda' && state.randomActs?.records[e.id]?.success === true)
    .map((e) => e.id);
  return { completedPlanned, completedRandom, authoritativeCount: null, approvedThreshold: null };
}

/** Invoked after all effective EP11 completion changes, not at a guessed chapter boundary.
 * The Tower outcome comes from the completed EP11 finale and verified historical receipts. */
export function captureEp11EndingSnapshot(
  story: Story,
  state: GameState,
  lastVisibleSegmentId: string
): EndingSnapshotV46 | undefined {
  if (state.endingSnapshotV46) return state.endingSnapshotV46;
  const scene = story.scenes[state.currentSceneId],
    campaign = state.campaign;
  if (
    !scene ||
    !state.readChapters.includes('EP11') ||
    !state.readSegments.includes(scene.id + ':' + lastVisibleSegmentId) ||
    scene.chapter !== 'EP11' ||
    scene.status === 'DEMO_ONLY' ||
    scene.kind !== 'end' ||
    scene.completion?.scope === 'ACT' ||
    scene.completion?.nextChapterId !== 'EP12' ||
    campaign?.mode !== 'PLAYER' ||
    campaign.chapter !== 'EP11' ||
    campaign.sealed ||
    state.flags.POLITICAL_POINTS_EXHAUSTED === true ||
    state.flags.EP10_TOWER_ACT02_XIII_COMMITTED === true ||
    state.randomActs?.active ||
    state.randomActs?.offered ||
    state.politicalEvents?.active ||
    !campaign.politicalPoints ||
    campaign.unrest === null ||
    state.tarotRoute === 'NONE' ||
    state.politicalRoute === 'NONE' ||
    state.tarotRoute !== campaign.tarotRoute ||
    state.politicalRoute !== campaign.politicalRoute ||
    (state.tarotRoute === 'STAR' && state.politicalRoute !== 'SACRED') ||
    (state.tarotRoute === 'CHARIOT' && state.politicalRoute !== 'WORLD')
  )
    return;
  if (state.tarotRoute === 'TOWER' && !hasTowerOutcomeHistory(state, scene.endingV46TowerOutcome))
    return;
  return EndingSnapshotV46Schema.parse({
    version: '4.6',
    sourceSceneId: scene.id,
    origin: state.politicalRoute,
    route: state.tarotRoute,
    PS: campaign.politicalPoints,
    UNREST: campaign.unrest,
    A: state.clear.alinda,
    S: state.clear.shalia,
    T: state.clear.tamara,
    F: state.clear.finley,
    ...(state.tarotRoute === 'TOWER' ? { towerOutcome: scene.endingV46TowerOutcome } : {}),
  });
}
