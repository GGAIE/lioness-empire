import { POLITICAL_POINTS_MAX } from '../../../../packages/narrative-core/resource-limits';
import { openDB } from 'idb';
import { z } from 'zod';
import {
  StateSchema,
  type GameState,
  type Story,
} from '../../../../packages/narrative-core/schema';
import {
  initialState,
  chapterEntryAllowed,
  visibleSegments,
  evaluate,
  markRead,
  finalizePointSettlement,
} from '../../../../packages/narrative-core/engine';
import { createCampaign } from '../../../../packages/narrative-core/campaign';
import { validatePoliticalEventSave } from '../../../../packages/narrative-core/political-events';
import { validateRandomSave } from '../../../../packages/narrative-core/random-acts';
import { sceneInCampaignEdition } from '../../../../packages/narrative-core/directory';
import { reviewedHistoryText } from '../../../../packages/narrative-core/reader-text';
import { CoverIdSchema, CoverRouteSchema } from '../engine/covers';
import {
  endingPerformanceV46,
  GAME_OVER_SCENE,
  hasTowerOutcomeHistory,
  meetsStarCanonV46,
  RETIRED_RESOURCE_SCENE,
} from '../../../../packages/narrative-core/ending-v46';
export const SettingsSchema = z
  .object({
    speed: z.number().min(0).max(100),
    fontSize: z.number().min(16).max(32),
    bgm: z.number().min(0).max(1),
    sfx: z.number().min(0).max(1),
    autoDelay: z.number().min(500).max(10000),
    musicTrack: z.string().max(100).default('story'),
    storyUnlocked: z.boolean().default(false),
    cover: CoverIdSchema.default('palace'),
  })
  .strict();
export type Settings = z.infer<typeof SettingsSchema>;
export const defaults: Settings = {
  speed: 28,
  fontSize: 22,
  bgm: 0.3,
  sfx: 0.4,
  autoDelay: 1800,
  musicTrack: 'story',
  storyUnlocked: false,
  cover: 'palace',
};
export const MetaSchema = z
  .object({
    read: z.array(z.string()),
    cg: z.array(z.string()),
    endings: z.array(z.string()),
    chapters: z.array(z.string()),
    completedRoutes: z.array(CoverRouteSchema).optional(),
    specialEndings: z.array(z.literal('RETURN_TO_TITLE')).optional(),
  })
  .strict();
export type Meta = z.infer<typeof MetaSchema>;
export const emptyMeta: Meta = { read: [], cg: [], endings: [], chapters: [] };
export interface SaveRecord {
  slot: string;
  savedAt: string;
  title: string;
  thumbnail: string | null;
  state: unknown;
}
const SaveSchema = z
  .object({
    slot: z.string().max(100),
    savedAt: z.string().max(100),
    title: z.string().max(300),
    thumbnail: z
      .string()
      .max(500000)
      .regex(/^data:image\/(jpeg|png);base64,[A-Za-z0-9+/=]+$/)
      .nullable(),
    state: z.unknown(),
  })
  .strict();
const db = () =>
  openDB('lioness-empire-html5-v1', 1, {
    upgrade(d) {
      d.createObjectStore('saves', { keyPath: 'slot' });
      d.createObjectStore('preferences');
    },
  });
// Serializing writes prevents a slow autosave from overtaking a later state.
let queue: Promise<unknown> = Promise.resolve();
const write = <T>(fn: () => Promise<T>): Promise<T> => {
  const p = queue.then(fn, fn);
  queue = p.catch(() => undefined);
  return p;
};
export const saveGame = (record: SaveRecord) =>
  write(async () => {
    const d = await db();
    try {
      await d.put('saves', { ...record, state: StateSchema.parse(record.state) });
    } finally {
      d.close();
    }
  });
export const backupSave = (record: SaveRecord) =>
  write(async () => {
    const d = await db();
    try {
      await d.put('saves', {
        ...SaveSchema.parse(record),
        slot: `backup-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      });
    } finally {
      d.close();
    }
  });
export async function getSaves(): Promise<SaveRecord[]> {
  await queue;
  const d = await db();
  try {
    return await d.getAll('saves');
  } finally {
    d.close();
  }
}
export const putPreference = (key: string, value: unknown) =>
  write(async () => {
    const d = await db();
    try {
      await d.put('preferences', value, key);
    } finally {
      d.close();
    }
  });
export async function getPreference(key: string): Promise<unknown> {
  const d = await db();
  try {
    return await d.get('preferences', key);
  } finally {
    d.close();
  }
}
export function restoreSave(input: unknown, story: Story): { state: GameState; notices: string[] } {
  let raw = input;
  const notices: string[] = [];
  if (typeof raw !== 'object' || !raw || Array.isArray(raw)) throw Error('存檔格式無效');
  const obj = raw as Record<string, unknown>;
  // Explicit legacy adapter for this HTML5 format only. Existing v0.3/Unity saves are preserved separately.
  if (obj.schemaVersion === 1) {
    raw = {
      ...obj,
      schemaVersion: 2,
      readChapters: obj.readChapters ?? [],
      readSegments: obj.readSegments ?? [],
      history: obj.history ?? [],
    };
    notices.push('存檔格式已由 v1 遷移至 v2。');
  }
  // Older releases had no maximum. Migrate only a valid over-limit integer,
  // without mutating the supplied save or silently repairing invalid data.
  const candidate = raw as Record<string, unknown>;
  const campaign = candidate.campaign as Record<string, unknown> | undefined;
  const balance = campaign?.politicalPoints;
  if (
    campaign &&
    typeof balance === 'number' &&
    Number.isInteger(balance) &&
    balance > POLITICAL_POINTS_MAX
  ) {
    const snapshot = candidate.endingSnapshotV46 as Record<string, unknown> | undefined;
    raw = {
      ...candidate,
      campaign: { ...campaign, politicalPoints: POLITICAL_POINTS_MAX },
      // If a matching historical snapshot exists, keep both views of the same balance consistent.
      ...(snapshot && snapshot.PS === balance
        ? { endingSnapshotV46: { ...snapshot, PS: POLITICAL_POINTS_MAX } }
        : {}),
    };
    notices.push(
      `舊存檔政治點數 ${balance} 超過新版上限，已調整為 ${POLITICAL_POINTS_MAX}；原存檔不變。`
    );
  }
  let state = StateSchema.parse(raw);
  if (state.contentVersion !== story.manifest.version)
    notices.push(
      `劇情版本不同：${state.contentVersion} → ${story.manifest.version}。請確認後載入；原存檔不會被覆寫。`
    );
  if (!story.scenes[state.currentSceneId]) {
    const to = story.manifest.migrations[state.currentSceneId];
    if (to) {
      notices.push(`場景已遷移：${state.currentSceneId} → ${to}`);
      state.currentSceneId = to;
      state.currentSegmentIndex = 0;
    } else {
      notices.push(
        `找不到舊場景 ${state.currentSceneId}，將以新遊戲狀態回到安全起點，保留已讀與回顧。原存檔仍可匯出。`
      );
      state = {
        ...initialState(story),
        readSegments: state.readSegments,
        readChapters: state.readChapters,
        history: state.history,
      };
    }
  }
  for (const [k, v] of Object.entries(story.manifest.flags)) {
    if (state.flags[k] === undefined) {
      // The old gameplay default remains unchanged; the new read-only advisory must
      // distinguish an explicitly absent seal from an omitted legacy record.
      if (k === 'FINLEY_SECRETARY_SEAL')
        state.unverifiedHistoryFlags = [...new Set([...(state.unverifiedHistoryFlags ?? []), k])];
      state.flags[k] = v.initial;
      notices.push(`已加入新版旗標：${k}`);
    } else if (typeof state.flags[k] !== typeof v.initial) throw Error(`旗標型別不相容：${k}`);
  }
  // Old S=0 World saves must not silently rewrite an actual recorded deployment.
  const legacyWorld =
    state.politicalRoute === 'WORLD' &&
    state.clear.shalia === 0 &&
    state.flags.EP_INTERLUDE_EAST_ALARM_WORLD_VOLUNTEER_FORCE_DISPATCHED === true;
  if (
    legacyWorld &&
    (state.currentSceneId.includes('EAST_ALARM') || state.currentSceneId.startsWith('EP10_TOWER_'))
  )
    notices.push(
      '舊版記錄為第三團已出征，但新版高塔線要求莎莉雅進度為零時不出征；保留原紀錄，第二幕暫不可銜接。'
    );
  const noDeploy = 'EP_INTERLUDE_EAST_ALARM_ACT01_SC01_W_TOWER';
  if (
    state.contentVersion !== story.manifest.version &&
    !legacyWorld &&
    story.scenes[noDeploy] &&
    state.politicalRoute === 'WORLD' &&
    state.clear.shalia === 0 &&
    state.currentSceneId.startsWith('EP_INTERLUDE_EAST_ALARM_') &&
    state.currentSceneId.includes('_W') &&
    state.currentSceneId !== noDeploy &&
    state.flags.EP_INTERLUDE_EAST_ALARM_WORLD_VOLUNTEER_COMMAND_AUTHORIZED !== true
  ) {
    state.currentSceneId = noDeploy;
    state.currentSegmentIndex = 0;
    notices.push(
      '新版高塔世界線改為第三團未出征；尚未核准出征的幕間進度可接續短過場，原存檔與已讀歷史保留。'
    );
  }
  // Exact legacy VI terminal migration, never by old tarot card number.
  if (
    story.manifest.resourceExhaustionEnding?.ending === 'GAME_OVER' &&
    (state.currentSceneId === RETIRED_RESOURCE_SCENE ||
      state.currentSceneId === GAME_OVER_SCENE ||
      (state.campaign?.sealed && state.flags.POLITICAL_POINTS_EXHAUSTED === true))
  ) {
    if (!state.campaign) throw Error('舊耗盡存檔缺少玩家數值。原檔保持不變。');
    state.currentSceneId = GAME_OVER_SCENE;
    state.currentSegmentIndex = 0;
    state.campaign.politicalPoints = 0;
    state.campaign.sealed = true;
    state.flags.POLITICAL_POINTS_EXHAUSTED = true;
    if (state.endingSnapshotV46) delete state.endingSnapshotV46;
    state.contentVersion = story.manifest.version;
    if (!obj.currentSceneId || obj.currentSceneId !== GAME_OVER_SCENE)
      notices.push('舊政治點數耗盡結局已轉為不收藏的 Game Over；原存檔仍保留。');
    return { state, notices };
  }
  if (state.endingSnapshotV46) {
    const v = state.endingSnapshotV46,
      source = story.scenes[v.sourceSceneId];
    // Before S08 shipped, qualifying players could already start or finish S07.
    if (
      v.route === 'STAR' &&
      !v.legacyStarS07 &&
      /^(0\.50\.0-ep12-star)(?:\.reader-v1)?$/.test(state.contentVersion) &&
      /^EP12_STAR_S07_ACT01_SC0[1-4]$/.test(state.currentSceneId) &&
      state.campaign?.chapter === 'EP12' &&
      meetsStarCanonV46(v)
    ) {
      v.legacyStarS07 = true;
      notices.push('這份存檔已進入〈母獅的時代〉，將接續原尾聲。');
    }
    const atPerformance = endingPerformanceV46(story, state)?.scenes.has(state.currentSceneId);
    if (
      !source ||
      source.chapter !== 'EP11' ||
      source.kind !== 'end' ||
      source.completion?.nextChapterId !== 'EP12' ||
      !state.campaign?.sealed ||
      state.campaign.chapter !== (atPerformance ? 'EP12' : 'EP11') ||
      !state.readChapters.includes('EP11') ||
      (!atPerformance && (v.legacyStarS07 || state.currentSceneId !== v.sourceSceneId)) ||
      state.tarotRoute !== v.route ||
      state.politicalRoute !== v.origin ||
      state.campaign.politicalPoints !== v.PS ||
      state.campaign.unrest !== v.UNREST ||
      state.clear.alinda !== v.A ||
      state.clear.shalia !== v.S ||
      state.clear.tamara !== v.T ||
      state.clear.finley !== v.F ||
      (v.route === 'TOWER' &&
        (source.endingV46TowerOutcome !== v.towerOutcome ||
          !hasTowerOutcomeHistory(state, v.towerOutcome)))
    )
      throw Error('終局快照與已完成的 EP11 劇情不符；原存檔仍可匯出。');
  }
  const restoredScene = story.scenes[state.currentSceneId];
  if (
    restoredScene.chapter === 'EP12' &&
    !endingPerformanceV46(story, state)?.scenes.has(restoredScene.id)
  )
    throw Error('缺少相符的第十一章終局快照，請使用原路線存檔。');
  // Only the old, completed closed-door ending has been replaced by the rescue.
  // Collection metadata is independent of this migrated playthrough.
  if (
    state.contentVersion !== story.manifest.version &&
    restoredScene.id === 'EP10_TOWER_ACT02_C_SC03' &&
    restoredScene.completion?.nextSceneId === 'EP11_TOWER_D_ACT01_SC01' &&
    state.tarotRoute === 'TOWER' &&
    state.flags.EP10_TOWER_ACT02_BRANCH === 'C' &&
    state.flags.EP10_TOWER_ACT02_XIII_COMMITTED === true &&
    state.campaign?.sealed
  ) {
    state.campaign.sealed = false;
    state.flags.EP10_TOWER_ACT02_XIII_COMMITTED = false;
    state.flags.DEATH_END_REASON = 'UNSET';
    notices.push('關門後已新增艾莉救援，此存檔可從黑畫面繼續第十一章。');
  }
  validateRandomSave(story, state);
  validatePoliticalEventSave(story, state);
  if (
    restoredScene.towerAct02Branch &&
    (state.flags.EP10_TOWER_ACT02_BRANCH !== restoredScene.towerAct02Branch ||
      state.flags.EP10_TOWER_ACT02_S !== state.clear.shalia ||
      state.flags.EP10_TOWER_ACT02_F !== state.clear.finley)
  )
    throw Error('高塔線第二幕入幕快照與存檔不符。');
  if (restoredScene.entryTarot && state.tarotRoute !== restoredScene.entryTarot)
    throw Error('存檔塔羅路線與劇情不一致。');
  if (
    !chapterEntryAllowed(story, state, restoredScene.chapter) ||
    !sceneInCampaignEdition(story, state, restoredScene)
  )
    throw Error('存檔世界線與劇情不一致，請載入對應路線的進度。');
  const routeGate = restoredScene.availableWhen;
  if (
    routeGate &&
    'path' in routeGate &&
    routeGate.path === 'politicalRoute' &&
    routeGate.op === 'eq' &&
    state.politicalRoute !== routeGate.value
  )
    throw Error('存檔世界線與劇情不一致，請載入對應路線的進度。');
  if (restoredScene.availableWhen && !evaluate(state, restoredScene.availableWhen)) {
    if (/^EP10_(STAR|CHARIOT|TOWER)_ACT0[345]_|^EP11_TOWER_/.test(restoredScene.id))
      throw Error('存檔缺少本幕所需的歷史前情，請返回先前存檔。');
    if (!restoredScene.next || !story.scenes[restoredScene.next])
      throw Error('找不到可閱讀的接續位置。');
    state.currentSceneId = restoredScene.next;
    state.currentSegmentIndex = 0;
    notices.push('已移至目前進度可閱讀的位置。');
  }
  if (
    (state.tarotRoute === 'STAR' && state.politicalRoute !== 'SACRED') ||
    (state.tarotRoute === 'CHARIOT' && state.politicalRoute !== 'WORLD') ||
    (state.tarotRoute === 'TOWER' && state.politicalRoute === 'NONE')
  )
    throw Error('存檔路線互相矛盾');
  if (
    !state.campaign &&
    story.plan &&
    story.scenes[state.currentSceneId].chapter === 'PROLOGUE' &&
    story.scenes[state.currentSceneId].scoring === 'NONE'
  ) {
    state.campaign = { ...createCampaign(story.plan), mode: 'PLAYER', chapter: 'PROLOGUE' };
    notices.push(
      `已補入序幕初始狀態：政治點數 ${state.campaign.politicalPoints}、動盪 ${state.campaign.unrest}。此過場無計分。`
    );
  }
  if (restoredScene.requirePositivePoliticalPoints && state.campaign?.politicalPoints === 0) {
    const settled = finalizePointSettlement(story, state, true);
    if (settled.currentSceneId !== state.currentSceneId)
      notices.push('政治點數已耗盡，返回主畫面。');
    state = settled;
  }
  if (state.contentVersion.startsWith('0.38.0-ep10-act04')) {
    const oldPosition = state.currentSegmentIndex;
    if (state.currentSceneId === 'EP10_CHARIOT_ACT04_SC03') {
      const map = [0, 1, 2, 5, 6, 7, 8, 9, 10, 11, 12, 12];
      state.currentSegmentIndex = map[Math.min(oldPosition, map.length - 1)];
      notices.push('王都莊園的所有權正文已修正，依原圖位接續；既有選擇與扣點保留。');
    } else if (state.currentSceneId === 'EP10_CHARIOT_ACT04_SC07') {
      state.currentSegmentIndex = 1;
      notices.push('王都莊園的移交選項正文已修正，既有選擇與扣點保留。');
    }
  }
  state.contentVersion = story.manifest.version;
  // Imported mid-result saves must be able to honor their already chosen, deferred ledger.
  const max = visibleSegments(story, state).length - 1;
  if (story.scenes[state.currentSceneId].settlements?.length) {
    const preview = markRead(story, { ...state, currentSegmentIndex: max });
    if (
      state.campaign?.politicalPoints === 0 &&
      preview.currentSceneId !== state.currentSceneId &&
      preview.currentSceneId === story.manifest.resourceExhaustionEnding?.scene
    )
      throw Error('存檔的政治點數不足以結算。');
  }
  if (state.currentSegmentIndex > max) {
    state.currentSegmentIndex = Math.max(0, max);
    notices.push('段落已縮短，位置移至本場景最後一段。');
  }
  let refreshedSpeakers = 0,
    refreshedText = 0;
  state.history = state.history
    .filter((entry) => {
      const segment = story.scenes[entry.sceneId]?.segments.find((s) => s.id === entry.segmentId);
      return !segment || Boolean(segment.text.trim());
    })
    .map((entry) => {
      const segment = story.scenes[entry.sceneId]?.segments.find((s) => s.id === entry.segmentId);
      const text = reviewedHistoryText(entry.sceneId, entry.segmentId, entry.text);
      if (segment?.text === text && text !== entry.text) {
        refreshedText++;
        entry = { ...entry, text };
      }
      if (
        !segment ||
        segment.text !== entry.text ||
        (segment.speaker === entry.speaker && segment.speakerLabel === entry.speakerLabel)
      )
        return entry;
      refreshedSpeakers++;
      return { ...entry, speaker: segment.speaker, speakerLabel: segment.speakerLabel };
    });
  if (refreshedText) notices.push(`已潤飾 ${refreshedText} 段回顧的敘述，閱讀位置與選擇保留。`);
  if (refreshedSpeakers)
    notices.push(`已更新 ${refreshedSpeakers} 段回顧的說話者標記，正文與閱讀位置不變。`);
  return { state, notices };
}
export function parseImport(text: string, story: Story) {
  if (text.length > 5_000_000) throw Error('存檔超過 5 MB 限制');
  const parsed = JSON.parse(text) as Record<string, unknown>;
  if (parsed.format !== 'lioness-empire-save' || parsed.exportVersion !== 1)
    throw Error('不支援的匯出格式');
  const r = SaveSchema.parse(parsed.record);
  return { ...restoreSave(r.state, story), record: { ...r, state: r.state } };
}
export function exportSave(record: SaveRecord) {
  return JSON.stringify({ format: 'lioness-empire-save', exportVersion: 1, record }, null, 2);
}
export function mergeMeta(meta: Meta, state: GameState, cg?: string, ending?: string): Meta {
  const union = (a: string[], b: string[]) => [...new Set([...a, ...b])];
  return {
    ...meta,
    read: union(meta.read, state.readSegments),
    cg: union(meta.cg, cg ? [cg] : []),
    endings: union(meta.endings, ending ? [ending] : []),
    chapters: union(meta.chapters, state.readChapters),
  };
}
