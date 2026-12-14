import contract from '../../content/sources/endings/v4.6/ending_contract.json' with { type: 'json' };
import { EndingSnapshotV46Schema, type EndingSnapshotV46 } from './ending-schema-v46';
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
      : ending
  )
  .sort((a, b) => a.arcana.number - b.arcana.number);
export type EndingIdV46 =
  | `S0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`
  | `C0${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8}`
  | `T0${1 | 2 | 3 | 4 | 5}`;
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
    return v.branch === 'RESTORATION'
      ? 'T05'
      : v.branch === 'SOUTHERN_REGIME'
        ? 'T04'
        : 'NEEDS_HISTORY';
  }
  if (!v.route || v.PS === undefined || v.A === undefined || v.T === undefined || v.F === undefined)
    return 'NEEDS_HISTORY';
  const star = v.route === 'STAR';
  // The unrest precedence is explicitly a draft, exposed ONLY in the spec evaluator.
  if ((v.UNREST ?? 0) > 90) return star ? 'S09' : 'C08';
  const missing = [v.A === 0, v.T === 0, v.F === 0].filter(Boolean).length;
  if (missing > 1) return 'BAD_UNRESOLVED';
  if (v.A === 0) return star ? 'S02' : 'C02';
  if (v.T === 0) return star ? 'S04' : 'C03';
  if (v.F === 0) return star ? 'S03' : 'C04';
  if (v.PS < 45) return v.F > 7 ? (star ? 'S05' : 'C05') : star ? 'S01' : 'C01';
  if (star && v.request_canon_check) return 'CANON_GATE_TBD';
  return v.PS <= 100 ? (star ? 'S06' : 'C06') : star ? 'S07' : 'C07';
}

/** Candidate readiness is separate from classification. All EP12 scripts are pending;
 * a plausible result is never returned as an approved playable ending. */
export function assessFinalEndingV46(snapshot: EndingSnapshotV46 | undefined) {
  if (!snapshot)
    return { candidate: null, ready: false as const, pending: ['EP11_FINAL_SNAPSHOT'] };
  const result = previewEndingV46('EP12', {
    ...snapshot,
    ep11_completed: true,
    branch: snapshot.towerOutcome,
  });
  const pending: string[] = [];
  if (
    snapshot.route !== 'TOWER' &&
    [snapshot.A, snapshot.T, snapshot.F].filter((v) => v === 0).length > 1
  )
    pending.push('MULTI_ZERO_PRIORITY');
  if (snapshot.route !== 'TOWER') {
    if (snapshot.UNREST > 90) pending.push('UNREST_PRIORITY_APPROVAL');
    if ([snapshot.A, snapshot.T, snapshot.F].every((v) => v > 0) && snapshot.PS >= 45)
      pending.push('PS_BOUNDARY_CONFIRMATION');
    if (snapshot.route === 'STAR') pending.push('CANON_REQUIREMENTS_AND_PRIORITY');
  } else if (!snapshot.towerOutcome) pending.push('TOWER_EP11_OUTCOME');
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

/** Use the authored EP11 link and sealed outcome to identify the eventual performance. */
export function deathXiiiPerformance(story: Story, state: GameState) {
  const snapshot = state.endingSnapshotV46;
  if (
    snapshot?.towerOutcome !== 'DEATH_XIII' ||
    snapshot.route !== 'TOWER' ||
    !state.campaign?.sealed ||
    state.campaign.mode !== 'PLAYER' ||
    !state.readChapters.includes('EP11') ||
    isResourceGameOver(story, state) ||
    !hasDeathXiiiHistory(state) ||
    !story.manifest.chapters.some(
      (chapter) => chapter.id === 'EP12' &&
        (chapter.status === 'AVAILABLE' || chapter.status === 'DRAFT_AVAILABLE')
    )
  )
    return;
  const source = story.scenes[snapshot.sourceSceneId];
  const ending = story.scenes[source?.completion?.nextSceneId ?? ''];
  if (
    source?.chapter === 'EP11' &&
    source.endingV46TowerOutcome === 'DEATH_XIII' &&
    source.completion?.nextChapterId === 'EP12' &&
    ending?.chapter === 'EP12' &&
    ending.status !== 'DEMO_ONLY' &&
    ending.kind === 'end' &&
    ending.specialEnding === 'ARCANA_13' &&
    !ending.next &&
    !ending.completion &&
    !ending.segments.at(-1)?.when
  )
    return ending;
}

export function completedEndingV46(story: Story, state: GameState): EndingIdV46 | undefined {
  const ending = deathXiiiPerformance(story, state);
  if (ending?.id !== state.currentSceneId || state.campaign?.chapter !== 'EP12') return;
  const final = ending.segments.at(-1);
  if (final && state.readSegments.includes(ending.id + ':' + final.id)) return 'T01';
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

/** Read the existing ACT04 receipt rather than reopening the branch based on current T.
 * Current B/ACT05 script does not establish the v4.6 full political aftermath,
 * so this identifies a candidate, NOT an award or a new scene. */
export function towerExileCandidateV46(state: GameState): EndingIdV46 | undefined {
  if (
    state.tarotRoute !== 'TOWER' ||
    state.flags.TOWER_DELAY_SECURED !== true ||
    state.flags.EP10_TOWER_ACT02_XIII_COMMITTED === true ||
    state.flags.POLITICAL_POINTS_EXHAUSTED === true ||
    state.campaign?.sealed ||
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
 * No EP11 final scene exists in the current content. The optional tower outcome must
 * be authored on the actual completed EP11 finale (not a debug boolean). */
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
  if (state.tarotRoute === 'TOWER') {
    const outcome = scene.endingV46TowerOutcome;
    const flight = state.flags.EP10_TOWER_ACT04_T_SNAPSHOT;
    if (!outcome) return;
    if (outcome === 'DEATH_XIII') {
      if (!hasDeathXiiiHistory(state)) return;
    } else if (state.flags.EP10_TOWER_ACT04_BRANCH !== 'A' || typeof flight !== 'number' || flight <= 0) {
      return;
    }
  }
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
