import type { GameState, Story } from './schema';

const window = (chapter: string) => /^EP0[4-9]$/.test(chapter);
const empty = () => ({ deferred: {}, seenAnchors: [], records: {} });
export function randomCompletionCounts(story: Story, state: GameState) {
  const counts = { alinda: 0, finley: 0, tamara: 0, shalia: 0 };
  for (const event of story.manifest.randomActs ?? [])
    if (state.randomActs?.records[event.id]?.success) counts[event.character]++;
  return counts;
}
export function offerRandomAtTransition(
  story: Story,
  state: GameState,
  anchor: string,
  rng = Math.random
): GameState {
  const from = story.scenes[anchor],
    to = story.scenes[state.currentSceneId];
  const data = state.randomActs;
  if (
    !from ||
    !to ||
    !window(from.chapter) ||
    to.chapter !== from.chapter ||
    state.campaign?.mode !== 'PLAYER' ||
    state.campaign.chapter !== from.chapter ||
    state.campaign.sealed ||
    state.readChapters.includes(from.chapter) ||
    data?.active ||
    data?.offered ||
    data?.expired ||
    data?.seenAnchors.includes(anchor) ||
    Object.values(data?.records ?? {}).some((r) => r.chapter === from.chapter)
  )
    return state;
  const matching = (story.manifest.randomActs ?? []).filter(
    (e) => e.anchors.includes(anchor) && !data?.records[e.id]
  );
  if (!matching.length) return state;
  const deferred = matching.filter((e) => data?.deferred[e.id] && data.deferred[e.id] !== anchor);
  const pool = deferred.length ? deferred : matching.filter((e) => !data?.deferred[e.id]);
  if (!pool.length) return state;
  // Favor characters not featured in the preceding two chapter windows.
  const now = Number(from.chapter.slice(2));
  const counts = { alinda: 0, finley: 0, tamara: 0, shalia: 0 };
  for (const e of story.manifest.randomActs ?? []) {
    const r = data?.records[e.id];
    if (r && Number(r.chapter.slice(2)) >= now - 2) counts[e.character]++;
  }
  const weights = pool.map((e) => 1 / (1 + counts[e.character]));
  let pick = Math.min(0.999999, Math.max(0, rng())) * weights.reduce((a, b) => a + b, 0);
  let index = 0;
  while (index < pool.length - 1 && pick >= weights[index]) pick -= weights[index++];
  const n = structuredClone(state);
  n.randomActs ??= empty();
  n.randomActs.seenAnchors.push(anchor);
  n.randomActs.offered = { id: pool[index].id, chapter: from.chapter, anchor, resume: to.id };
  return n;
}
export function resolveRandomInvitation(
  story: Story,
  state: GameState,
  accept: boolean
): GameState {
  const offer = state.randomActs?.offered;
  if (
    !offer ||
    !window(offer.chapter) ||
    state.currentSceneId !== offer.resume ||
    state.campaign?.chapter !== offer.chapter ||
    state.randomActs?.expired ||
    state.randomActs?.records[offer.id] ||
    Object.values(state.randomActs?.records ?? {}).some((r) => r.chapter === offer.chapter)
  )
    throw Error('這份邀請已失效。');
  const event = story.manifest.randomActs?.find((e) => e.id === offer.id);
  if (!event || !event.anchors.includes(offer.anchor)) throw Error('找不到角色事件。');
  const n = structuredClone(state),
    data = n.randomActs!;
  delete data.offered;
  if (!accept) {
    data.deferred[offer.id] = offer.anchor;
    return n;
  }
  delete data.deferred[offer.id];
  data.active = offer;
  n.currentSceneId = event.entry;
  n.currentSegmentIndex = 0;
  return n;
}
export function startRandomPreview(story: Story, state: GameState, id: string): GameState {
  const e = story.manifest.randomActs?.find((e) => e.id === id);
  if (!e) throw Error('找不到角色事件。');
  const n = structuredClone(state);
  n.randomActs = {
    ...empty(),
    active: { id, chapter: 'EP04', anchor: 'PREVIEW', resume: state.currentSceneId, preview: true },
  };
  n.currentSceneId = e.entry;
  n.currentSegmentIndex = 0;
  return n;
}
export function settleRandomAct(story: Story, state: GameState): GameState {
  const active = state.randomActs?.active;
  const e = story.manifest.randomActs?.find((x) => x.id === active?.id);
  if (!active || !e || e.end !== state.currentSceneId || state.randomActs!.records[e.id])
    return state;
  const [first, second] = e.choices.map((k) => state.flags[k]);
  const result = e.outcomes.find((r) => r.first === first && r.second === second);
  if (!result) throw Error('角色事件的選擇尚未完成。');
  const n = structuredClone(state),
    key = e.character;
  const cap = story.plan?.rules.clearCaps[key];
  if (cap === undefined) throw Error('角色進度上限未設定。');
  const before = n.clear[key],
    award = result.success ? Math.min(1, Math.max(0, cap - before)) : 0;
  n.clear[key] += award;
  n.randomActs!.records[e.id] = {
    chapter: active.chapter,
    ending: result.ending,
    success: result.success,
    first: result.first,
    second: result.second,
    clearAward: award,
  };
  return n;
}
export function returnFromRandomAct(story: Story, state: GameState): GameState {
  const active = state.randomActs?.active;
  if (
    !active ||
    !state.randomActs!.records[active.id] ||
    story.manifest.randomActs?.find((e) => e.id === active.id)?.end !== state.currentSceneId
  )
    throw Error('請先讀完角色事件。');
  const destination = story.scenes[active.resume];
  if (!destination || (!active.preview && destination.chapter !== active.chapter))
    throw Error('主線接續位置無效。');
  const n = structuredClone(state);
  delete n.randomActs!.active;
  n.currentSceneId = active.resume;
  n.currentSegmentIndex = 0;
  return n;
}
export function expireRandomInvitations(state: GameState, targetChapter: string): GameState {
  if (!state.randomActs || !/^EP(1[0-2]|_INTERLUDE_)/.test(targetChapter)) return state;
  const n = structuredClone(state);
  if (n.randomActs!.active) throw Error('請先完成角色事件。');
  n.randomActs!.expired = true;
  delete n.randomActs!.offered;
  n.randomActs!.deferred = {};
  return n;
}
export function validateRandomSave(story: Story, state: GameState) {
  const data = state.randomActs,
    scene = story.scenes[state.currentSceneId];
  const active = data?.active;
  if (scene.randomActId && active?.id !== scene.randomActId)
    throw Error('角色事件存檔缺少有效的接續位置。');
  if (!data) return;
  if (active) {
    const event = story.manifest.randomActs?.find((e) => e.id === active.id);
    if (
      active.preview ||
      !event ||
      scene.randomActId !== event.id ||
      !event.anchors.includes(active.anchor) ||
      story.scenes[active.resume]?.chapter !== active.chapter ||
      state.campaign?.chapter !== active.chapter
    )
      throw Error('角色事件存檔與主線不一致。');
  }
  if (data.offered) {
    const offer = data.offered,
      e = story.manifest.randomActs?.find((e) => e.id === offer.id);
    if (
      !e ||
      !e.anchors.includes(offer.anchor) ||
      offer.resume !== state.currentSceneId ||
      scene.chapter !== offer.chapter ||
      state.campaign?.chapter !== offer.chapter ||
      active ||
      data.expired
    )
      throw Error('角色邀請存檔與主線不一致。');
  }
  const chapters = new Set<string>();
  for (const [id, r] of Object.entries(data.records)) {
    const e = story.manifest.randomActs?.find((e) => e.id === id);
    if (
      !e?.outcomes.some(
        (o) =>
          o.first === r.first &&
          o.second === r.second &&
          o.ending === r.ending &&
          o.success === r.success
      ) ||
      chapters.has(r.chapter) ||
      (!r.success && r.clearAward !== 0)
    )
      throw Error('角色事件結算紀錄無效。');
    chapters.add(r.chapter);
  }
}
