import type { GameState, PoliticalEvent, Scene, Story } from './schema';

function isAgendaSlot(scene: Scene | undefined) {
  return (
    scene?.status !== 'DEMO_ONLY' &&
    scene?.act === 'ACT05' &&
    scene.kind === 'end' &&
    scene.completion?.scope === 'CHAPTER' &&
    /^EP(?:0[4-9]|1[01])$/.test(scene.chapter)
  );
}

function inWindow(event: PoliticalEvent, chapter: string) {
  const number = Number(chapter.slice(2));
  return number >= event.firstChapter && number <= event.lastChapter;
}

function onRoute(event: PoliticalEvent, state: GameState) {
  if (state.tarotRoute === 'TOWER') return false;
  if (event.route === 'COMMON') return true;
  const tarot = event.route === 'WORLD' ? 'CHARIOT' : 'STAR';
  return (
    state.politicalRoute === event.route &&
    (state.tarotRoute === 'NONE' || state.tarotRoute === tarot)
  );
}

function meetsThreshold(event: PoliticalEvent, state: GameState) {
  if (!event.threshold) return true;
  const { resource, comparison, value } = event.threshold;
  const actual = state.campaign?.[resource];
  return actual != null && (comparison === 'MINIMUM' ? actual >= value : actual <= value);
}

function outcome(story: Story, state: GameState, event: PoliticalEvent) {
  return story.scenes[event.decision].choices.find((choice) =>
    state.decisionLog.includes(event.decision + ':' + choice.id)
  );
}

function enterEvent(state: GameState, event: PoliticalEvent, preview?: true): GameState {
  const next = structuredClone(state);
  next.politicalEvents ??= { regularDraws: {} };
  next.politicalEvents.active = {
    id: event.id,
    resume: next.currentSceneId,
    ...(preview ? { preview } : {}),
  };
  next.currentSceneId = event.entry;
  next.currentSegmentIndex = 0;
  return next;
}

/** At the entrance to the Act V finale, after any character commission has resolved. */
export function schedulePoliticalEvent(
  story: Story,
  state: GameState,
  rng = Math.random
): GameState {
  const slot = story.scenes[state.currentSceneId];
  const campaign = state.campaign;
  if (
    !story.manifest.politicalEvents?.length ||
    !isAgendaSlot(slot) ||
    state.currentSegmentIndex !== 0 ||
    campaign?.mode !== 'PLAYER' ||
    campaign.chapter !== slot.chapter ||
    campaign.sealed ||
    !campaign.politicalPoints ||
    campaign.unrest == null ||
    state.tarotRoute === 'TOWER' ||
    (Number(slot.chapter.slice(2)) >= 10 && state.tarotRoute === 'NONE') ||
    state.readChapters.includes(slot.chapter) ||
    state.randomActs?.offered ||
    state.randomActs?.active ||
    state.politicalEvents?.active
  )
    return state;

  const candidates = story.manifest.politicalEvents.filter(
    (event) =>
      inWindow(event, slot.chapter) &&
      onRoute(event, state) &&
      meetsThreshold(event, state) &&
      !outcome(story, state, event)
  );
  const crisis = candidates.find((event) => event.crisis);
  if (crisis) return enterEvent(state, crisis);

  const draws = state.politicalEvents?.regularDraws ?? {};
  if (Object.hasOwn(draws, slot.chapter)) return state;
  const pool = candidates.filter((event) => !event.crisis);
  const chance = campaign.unrest >= 60 ? 0.7 : 0.4;
  const selected =
    pool.length && rng() < chance
      ? pool[Math.min(pool.length - 1, Math.floor(rng() * pool.length))]
      : undefined;
  const drawn = structuredClone(state);
  drawn.politicalEvents ??= { regularDraws: {} };
  drawn.politicalEvents.regularDraws[slot.chapter] = selected?.id ?? null;
  return selected ? enterEvent(drawn, selected) : drawn;
}

export function startPoliticalEventPreview(story: Story, state: GameState, id: string): GameState {
  const event = story.manifest.politicalEvents?.find((item) => item.id === id);
  if (!event) throw Error('找不到政務事件。');
  const preview = enterEvent(state, event, true);
  if (event.route !== 'COMMON') {
    preview.politicalRoute = event.route;
    if (preview.campaign) preview.campaign.politicalRoute = event.route;
  }
  return preview;
}

export function returnFromPoliticalEvent(
  story: Story,
  state: GameState,
  rng = Math.random
): GameState {
  const active = state.politicalEvents?.active;
  const event = story.manifest.politicalEvents?.find((item) => item.id === active?.id);
  if (
    !active ||
    !event ||
    !isAgendaSlot(story.scenes[active.resume]) ||
    outcome(story, state, event)?.next !== state.currentSceneId
  )
    throw Error('政務事件缺少有效的主線接續位置。');
  const scene = story.scenes[state.currentSceneId];
  const final = scene.segments.at(-1);
  if (!final || !state.readSegments.includes(scene.id + ':' + final.id))
    throw Error('請先讀完政務事件結果。');
  const next = structuredClone(state);
  delete next.politicalEvents!.active;
  next.currentSceneId = active.resume;
  next.currentSegmentIndex = 0;
  return event.crisis ? schedulePoliticalEvent(story, next, rng) : next;
}

export function validatePoliticalEventSave(story: Story, state: GameState): void {
  const scene = story.scenes[state.currentSceneId];
  const active = state.politicalEvents?.active;
  if (active?.id !== scene.politicalEventId) throw Error('政務事件存檔缺少有效的主線接續位置。');
  for (const [chapter, id] of Object.entries(state.politicalEvents?.regularDraws ?? {})) {
    if (!id) continue;
    const event = story.manifest.politicalEvents?.find((item) => item.id === id);
    if (!event || event.crisis || !inWindow(event, chapter)) throw Error('政務事件抽選紀錄無效。');
  }
  if (!active) return;
  const event = story.manifest.politicalEvents?.find((item) => item.id === active.id);
  const slot = story.scenes[active.resume];
  if (
    active.preview ||
    !event ||
    !isAgendaSlot(slot) ||
    !inWindow(event, slot.chapter) ||
    !onRoute(event, state) ||
    state.campaign?.mode !== 'PLAYER' ||
    state.campaign.chapter !== slot.chapter ||
    state.campaign.sealed ||
    state.readChapters.includes(slot.chapter) ||
    state.randomActs?.active ||
    state.randomActs?.offered ||
    (!event.crisis && state.politicalEvents!.regularDraws[slot.chapter] !== event.id)
  )
    throw Error('政務事件存檔與章末進度不一致。');

  const committed = outcome(story, state, event);
  if (scene.id !== (committed?.next ?? event.entry) && (committed || scene.id !== event.decision))
    throw Error('政務事件選項與存檔位置不一致。');
}
