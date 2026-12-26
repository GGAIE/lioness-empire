import { useCallback, useEffect, useRef, useState, type SetStateAction } from 'react';
import type { GameState, Story } from '../../../packages/narrative-core/schema';
import {
  advance,
  continueChapter,
  completionTarget,
  choose,
  choiceUnavailableReason,
  currentCg,
  initialState,
  markRead,
  nextSceneId,
  segmentKey,
  visibleChoices,
  visibleSegments,
} from '../../../packages/narrative-core/engine';
import { loadStory, assetUrl } from './engine/load';
import {
  completedEndingV46,
  endingPerformanceV46,
  epiloguePreviews,
  endingCard,
  isResourceGameOver,
} from '../../../packages/narrative-core/ending-v46';
import {
  returnFromPoliticalEvent,
  schedulePoliticalEvent,
  startPoliticalEventPreview,
} from '../../../packages/narrative-core/political-events';
import {
  resolveRandomInvitation,
  returnFromRandomAct,
  startRandomPreview,
  randomCompletionCounts,
} from '../../../packages/narrative-core/random-acts';
import {
  defaults,
  emptyMeta,
  getPreference,
  getSaves,
  mergeMeta,
  MetaSchema,
  SettingsSchema,
  putPreference,
  saveGame,
  backupSave,
  restoreSave,
  parseImport,
  exportSave,
  type Meta,
  type SaveRecord,
  type Settings,
} from './storage/saves';
import { useTypewriter } from './hooks/useTypewriter';
import { useAudio } from './hooks/useAudio';
import { Stage } from './components/Stage';
import { TitleCover } from './components/TitleCover';
import {
  covers,
  availableCover,
  coverAvailable,
  coverRoute,
  routeLabels,
  recordRouteCompletion,
} from './engine/covers';
import { Modal } from './components/Modal';
import { Library } from './screens/Library';
import { ChapterDirectory } from './screens/ChapterDirectory';
import { SecretAccess } from './screens/SecretAccess';
import {
  actName,
  actTitle,
  sceneScripture,
  sceneTarotRoute,
  continueCommittedChoice,
  openDirectorySection,
  matchesStoryPassword,
  initialReadingState,
  readingRouteLabel,
  readingRouteForTarot,
  sceneOnReadingRoute,
  sceneActTitle,
  isTowerScene,
  sceneInCampaignEdition,
  type ReadingRoute,
  type ReadingSession,
} from '../../../packages/narrative-core/directory';
import { SaveSlots } from './screens/SaveSlots';
import { ResourceHud } from './components/ResourceHud';
import { CharacterEvents } from './screens/CharacterEvents';
import { characterEventProgress } from '../../../packages/narrative-core/character-event-progress';
import { showsCharacterEventCue } from '../../../packages/narrative-core/character-event-cue';
import { TarotRouteBadge } from './components/TarotRouteBadge';
import { Music } from './screens/Music';
import { releaseLog, releaseVersion } from './release-log';
import {
  chapterEndNotice,
  chapterStartNotice,
  type SettlementNotice,
} from '../../../packages/narrative-core/settlement';
type Panel =
  | 'saves'
  | 'history'
  | 'events'
  | 'gallery'
  | 'endings'
  | 'chapters'
  | 'settings'
  | 'music'
  | 'restart'
  | 'access'
  | 'releases'
  | null;
function playerEndNotice(story: Story, state: GameState, unlocked = false): SettlementNotice {
  if (unlocked)
    return {
      phase: 'CHAPTER_END',
      title: '章末閱讀提醒',
      severity: 'INFO',
      lines: ['自由閱讀已開啟，可接續已提供的章節，切換章節不扣點。'],
    };
  const notice = chapterEndNotice(story.plan!, state.campaign!);
  const chapter = story.manifest.chapters.find(
    (c) => c.id === story.scenes[state.currentSceneId].chapter
  );
  if (chapter)
    notice.lines[0] = chapter.interludeAfter
      ? chapter.title
      : `本章：${chapter.id} ${chapter.title}${chapter.subtitle ? `〈${chapter.subtitle}〉` : ''}`;
  const next = story.manifest.chapters.find(
    (c) => c.id === story.scenes[state.currentSceneId].completion?.nextChapterId
  );
  if (next?.interludeAfter && next.interludeAfter === chapter?.id)
    notice.lines.splice(2, 0, `接續${next.title}時不扣除章初費。`);
  return notice;
}
export default function App() {
  const [loaded, setLoaded] = useState<{
      story: Story;
      meta: Meta;
      settings: Settings;
    } | null>(null),
    [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void (async () => {
      const story = await loadStory();
      let meta = emptyMeta,
        settings = defaults;
      try {
        const [m, s] = await Promise.all([getPreference('meta'), getPreference('settings')]);
        if (m) meta = MetaSchema.parse(m);
        if (s) settings = SettingsSchema.parse(s);
      } catch {
        if (active) setError('瀏覽器儲存暫不可用或設定損壞。仍可開始閱讀，存檔時會顯示結果。');
      }
      if (active) setLoaded({ story, meta, settings });
    })().catch((e) => {
      if (active) setError(String(e));
    });
    return () => {
      active = false;
    };
  }, []);
  if (!loaded)
    return (
      <main className="loading">
        <div className="crest">♜</div>
        <h1>母獅帝國</h1>
        <p>{error || '正在整理尚未寫下的歷史……'}</p>
        {error && <button onClick={() => location.reload()}>重新載入</button>}
      </main>
    );
  return <Game {...loaded} startupMessage={error} />;
}
function Game({
  story,
  meta: initialMeta,
  settings: initialSettings,
  startupMessage,
}: {
  story: Story;
  meta: Meta;
  settings: Settings;
  startupMessage: string;
}) {
  const [settlement, setSettlement] = useState<SettlementNotice | null>(null);
  const [directoryBusy, setDirectoryBusy] = useState(false);
  const [campaignState, setCampaignState] = useState(() => initialState(story));
  const [readingSession, setReadingSession] = useState<ReadingSession>();
  const readingRoute = readingSession === 'SHARED' ? undefined : readingSession;
  const [readingStates, setReadingStates] = useState(() => ({
    SACRED: initialReadingState(story, 'SACRED'),
    WORLD: initialReadingState(story, 'WORLD'),
    TOWER: initialReadingState(story, 'TOWER'),
    SHARED: initialState(story),
  }));
  const choiceCheckpoints = useRef<Record<ReadingSession, GameState[]>>({
    SACRED: [],
    WORLD: [],
    TOWER: [],
    SHARED: [],
  });
  const state = readingSession ? readingStates[readingSession] : campaignState;
  const setState = useCallback(
    (update: SetStateAction<GameState>) => {
      if (!readingSession) {
        setCampaignState(update);
        return;
      }
      setReadingStates((states) => ({
        ...states,
        [readingSession]: typeof update === 'function' ? update(states[readingSession]) : update,
      }));
    },
    [readingSession]
  );
  const [meta, setMeta] = useState(initialMeta),
    [settings, setSettings] = useState(initialSettings),
    [playing, setPlaying] = useState(false),
    [panel, setPanel] = useState<Panel>(null),
    [message, setMessage] = useState(startupMessage),
    [records, setRecords] = useState<SaveRecord[]>([]),
    [auto, setAuto] = useState(false),
    [skip, setSkip] = useState(false),
    [dialogueHidden, setDialogueHidden] = useState(false),
    [nonce, setNonce] = useState(0),
    [pending, setPending] = useState<{
      state: GameState;
      notices: string[];
      original?: SaveRecord;
    } | null>(null);
  const gameOver = isResourceGameOver(story, state);
  const started = (playing || !!readingSession) && !gameOver;
  const campaignReturnRef = useRef<GameState | null>(null);
  const readingReturnRef = useRef<GameState | null>(null);
  const specialReturnRef = readingSession ? readingReturnRef : campaignReturnRef;
  const skipKnown = useRef(new Set<string>()),
    metaRef = useRef(meta),
    stateRef = useRef(state),
    autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null),
    loadGeneration = useRef(0),
    autoSaveRevision = useRef(0);
  const frameRef = useRef<HTMLElement>(null),
    dialogueRef = useRef<HTMLDivElement>(null),
    continueRef = useRef<HTMLButtonElement>(null),
    hideDialogueRef = useRef<HTMLButtonElement>(null),
    restoreDialogueRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialogueHidden) restoreDialogueRef.current?.showModal();
  }, [dialogueHidden]);
  const selectedCover = availableCover(settings.cover, meta);
  useEffect(() => {
    if (settings.cover !== selectedCover)
      setSettings((s) => ({ ...s, cover: selectedCover as Settings['cover'] }));
  }, [settings.cover, selectedCover]);
  useEffect(() => {
    if (started) window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [started]);
  useEffect(() => {
    if (!started || !dialogueRef.current) return;
    const element = dialogueRef.current;
    let resizeFrame = 0,
      previousHeight = -1;
    const update = () => {
      const height = Math.ceil(element.getBoundingClientRect().height);
      if (height === previousHeight) return;
      previousHeight = height;
      frameRef.current?.style.setProperty('--dialogue-height', `${height}px`);
    };
    update();
    // Defer layout writes outside ResizeObserver delivery to avoid WebKit loops
    // when the mobile frame grows to fit a long paragraph or the final caption.
    const observer = new ResizeObserver(() => {
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        update();
      });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
    };
  }, [started]);
  stateRef.current = state;
  metaRef.current = meta;
  const scene = story.scenes[state.currentSceneId],
    segments = visibleSegments(story, state),
    segment = segments[state.currentSegmentIndex],
    key = `${nonce}:${segmentKey(story, state)}`,
    last = state.currentSegmentIndex === segments.length - 1;
  const politicalEvent = story.manifest.politicalEvents?.find(
    (event) => event.id === scene.politicalEventId
  );
  const politicalEnd = !!politicalEvent && scene.kind === 'end' && last;
  const actLabel = politicalEvent
    ? '政務事件'
    : scene.randomActId
      ? '角色事件'
      : scene.interlude
        ? '幕間'
        : actName(Number(scene.act.replace('ACT', '')));
  const characterEvent = showsCharacterEventCue(scene, segment);
  const performance =
    scene.chapter === 'EP12' && !readingSession ? endingPerformanceV46(story, state) : undefined;
  const terminalEnding = last && performance?.finale.id === scene.id ? performance.id : undefined;
  const previewEpilogueEnd =
    !!readingSession && scene.chapter === 'EP12' && last && scene.kind === 'end';
  const epilogue =
    scene.chapter === 'EP12'
      ? epiloguePreviews(story).find(({ id, route }) => scene.id.startsWith(`EP12_${route}_${id}_`))
      : undefined;
  const randomEnd = scene.randomActEnd === true && last;
  const invitation = started && !readingSession ? state.randomActs?.offered : undefined;
  const actScenes = Object.values(story.scenes).filter(
    (s) =>
      s.chapter === scene.chapter &&
      s.act === scene.act &&
      (readingRoute
        ? sceneOnReadingRoute(s, readingRoute)
        : sceneInCampaignEdition(story, state, s))
  );
  const currentActTitle =
    politicalEvent?.title ?? epilogue?.title ?? sceneActTitle(scene, state.politicalRoute);
  const currentTarotRoute = sceneTarotRoute(scene, state.tarotRoute);
  const scripture = sceneScripture(scene);
  const sceneNumber = scene.sceneNumber ?? actScenes.findIndex((s) => s.id === scene.id) + 1;
  const sceneCount = new Set(actScenes.map((s) => s.sceneNumber ?? s.id)).size;
  const continueLabel =
    scene.completion?.continueLabel ??
    (scene.completion?.nextChapterId === 'EP12' ? '進入尾聲' : '進入 EP01 第一幕');
  const checkpoints =
    settings.storyUnlocked && readingSession ? choiceCheckpoints.current[readingSession] : [];
  const choiceToReset = checkpoints.findIndex(
    (checkpoint) => checkpoint.currentSceneId === scene.id
  );
  const lastChoiceToReset = checkpoints.length - 1;
  const committedChoice = scene.choices.find((c) =>
    state.decisionLog.includes(`${scene.id}:${c.id}`)
  );
  const writer = useTypewriter(
    started && segment.text.trim() ? segment.text : '',
    settings.speed,
    key,
    dialogueHidden
  );
  const completion = scene.completion;
  const chapter = story.manifest.chapters.find((entry) => entry.id === scene.chapter);
  const chapterLabel = politicalEvent
    ? state.politicalEvents?.active?.preview
      ? '政治事件試閱'
      : state.campaign?.chapter
    : scene.randomActId
      ? state.randomActs?.active?.preview
        ? '角色委託試閱'
        : (state.randomActs?.active?.chapter ?? '') + ' · 角色委託'
      : chapter?.interludeAfter
        ? chapter.title
        : scene.chapter;
  const nextChapter = story.manifest.chapters.find(
    (entry) => entry.id === completion?.nextChapterId
  );
  const title =
    completion?.scope === 'CHAPTER'
      ? chapter?.interludeAfter
        ? undefined
        : chapter?.title
      : currentActTitle;
  const completionSubtitle = completion?.scope === 'CHAPTER' ? chapter?.subtitle : undefined;
  const completionTitle =
    completion && title && !scene.specialEnding && scene.chapter !== 'PROLOGUE'
      ? `${completion.title.split(' · ')[0]} · ${title}`
      : completion?.title;
  const target = completionTarget(story, state);
  const destination = target ? story.scenes[target] : undefined;
  const destinationAct =
    destination?.act ??
    (completion?.pendingLabel && completion.nextChapterId === scene.chapter
      ? `ACT${String(Number(scene.act.slice(3)) + 1).padStart(2, '0')}`
      : undefined);
  const nextActTitle = destination
    ? sceneActTitle(destination, state.politicalRoute)
    : nextChapter && destinationAct && !isTowerScene(scene)
      ? actTitle(nextChapter.id, destinationAct, state.politicalRoute)
      : undefined;
  // Keep the authored navigation wording and resolve its titles by destination.
  const chapterReference = /^(EP\d{2}|第[一二三四五六七八九十]+章)〈[^〉]+〉/;
  const actReference = /(ACT [IVX]+|第[一二三四五六七八九十0-9]+幕|幕間)(?:〈[^〉]+〉|(?=\s+·|$))/;
  const updateTitles = (label: string | undefined) => {
    if (!label) return undefined;
    const chapterLabel = nextChapter
      ? label.replace(chapterReference, (_, prefix) => `${prefix}〈${nextChapter.title}〉`)
      : label;
    if (!nextActTitle || (nextChapter?.interludeAfter && nextChapter.id !== scene.chapter))
      return chapterLabel;
    if (actReference.test(chapterLabel)) {
      return chapterLabel.replace(actReference, (_, prefix) => `${prefix}〈${nextActTitle}〉`);
    }
    return destination?.chapter === scene.chapter && destination.act !== scene.act
      ? nextActTitle
      : chapterLabel;
  };
  const nextLabel = updateTitles(completion?.nextLabel);
  const pendingLabel = updateTitles(completion?.pendingLabel)?.replace('劇本尚未提供', '敬請期待');
  const previewLabel = target
    ? (nextLabel ??
      (destination?.chapter === 'EP12'
        ? '第十二章 · 尾聲'
        : scene.chapter === 'PROLOGUE'
          ? `EP01〈${nextChapter?.title}〉· ACT I〈${nextActTitle}〉`
          : nextChapter?.title))
    : (pendingLabel ??
      (completion && `${nextChapter?.title ?? completion.nextChapterId} · 敬請期待`));
  const previewSubtitle =
    nextChapter && nextChapter.id !== scene.chapter ? nextChapter.subtitle : undefined;
  const chapterContinue = last && Boolean(target);
  const storyContinue =
    writer.complete &&
    ((scene.specialEnding === 'ARCANA_06' && last) ||
      terminalEnding ||
      previewEpilogueEnd ||
      randomEnd ||
      politicalEnd ||
      chapterContinue ||
      (!(last && (scene.kind === 'end' || scene.kind === 'choice')) &&
        (last
          ? Boolean(nextSceneId(story, state))
          : segment.kind === 'caption' || segment.visual === 'BLACK')));
  useEffect(() => {
    if (!started || !storyContinue || dialogueHidden || panel || pending || settlement) return;
    const frame = requestAnimationFrame(() =>
      continueRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    );
    return () => cancelAnimationFrame(frame);
  }, [started, storyContinue, dialogueHidden, key, panel, pending, settlement]);
  const settlementShown = useRef('');
  useEffect(() => {
    if (
      !started ||
      !last ||
      !writer.complete ||
      scene.completion?.scope !== 'CHAPTER' ||
      scene.chapter === 'PROLOGUE' ||
      !story.plan ||
      !state.campaign ||
      settlementShown.current === key
    )
      return;
    settlementShown.current = key;
    setSettlement(playerEndNotice(story, state, settings.storyUnlocked));
  }, [
    started,
    last,
    writer.complete,
    scene.completion,
    scene.chapter,
    key,
    story,
    state.campaign,
    settings.storyUnlocked,
  ]);
  const eventProgress = characterEventProgress(story, state);
  const hud = (
    <ResourceHud
      plan={story.plan}
      unlocked={settings.storyUnlocked}
      state={state.campaign ?? null}
    />
  );
  const notify = useCallback((m: string) => setMessage(m), []);
  const audio = useAudio(
    story,
    started ? scene.bgm : undefined,
    started ? segment.sfx : undefined,
    key,
    settings.bgm,
    settings.sfx,
    settings.musicTrack,
    notify,
    started &&
      (scene.transient === true || scene.specialEnding === 'ARCANA_06' || !!terminalEnding),
    scene.specialEnding === 'ARCANA_06'
  );
  const refreshSaves = useCallback(async () => {
    try {
      setRecords(await getSaves());
    } catch {
      notify('無法讀取瀏覽器存檔；請檢查儲存權限。');
    }
  }, [notify]);
  useEffect(() => {
    void refreshSaves();
  }, [refreshSaves]);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(''), 8000);
    return () => clearTimeout(t);
  }, [message]);
  useEffect(() => {
    void putPreference('settings', settings).catch(() => notify('設定未能保存。'));
  }, [settings, notify]);
  useEffect(() => {
    void putPreference('meta', meta).catch(() => notify('收藏與已讀紀錄未能保存。'));
  }, [meta, notify]);
  const collect = useCallback(
    (id: string) => {
      if (readingSession && (id.startsWith('EP12_') || /^RPE\d{2}_/.test(id))) return;
      if (story.assets.find((a) => a.id === id)?.status !== 'APPROVED') return;
      setMeta((m) => (m.cg.includes(id) ? m : { ...m, cg: [...m.cg, id] }));
    },
    [story.assets, readingSession]
  );
  useEffect(() => {
    if (!started || !writer.complete || invitation) return;
    const current = stateRef.current,
      marked = markRead(story, current, { captureEnding: !readingSession });
    if (
      !current.readSegments.includes(segmentKey(story, current)) ||
      JSON.stringify(current.flags) !== JSON.stringify(marked.flags) ||
      current.campaign?.politicalPoints !== marked.campaign?.politicalPoints ||
      current.readChapters.length !== marked.readChapters.length ||
      JSON.stringify(current.randomActs) !== JSON.stringify(marked.randomActs) ||
      JSON.stringify(current.clear) !== JSON.stringify(marked.clear) ||
      current.campaign?.sealed !== marked.campaign?.sealed ||
      current.endingSnapshotV46 !== marked.endingSnapshotV46
    )
      setState(marked);
    if (readingSession) return;
    setMeta((m) => {
      // A real terminal scene completion is the sole source of collection awards.
      // The old 30-slot resolver is never consulted by formal play.
      const ending = last ? completedEndingV46(story, marked) : undefined;
      const result = mergeMeta(m, marked, undefined, ending);
      const completed = recordRouteCompletion(result, marked, story);
      return JSON.stringify(m) === JSON.stringify(completed) ? m : completed;
    });
  }, [
    started,
    writer.complete,
    key,
    scene.kind,
    story,
    last,
    readingSession,
    setState,
    invitation,
  ]);
  async function thumbnail(snapshot: GameState): Promise<string | null> {
    const id = currentCg(story, snapshot),
      a = story.assets.find((a) => a.id === id);
    if (!a) return null;
    try {
      const img = new Image();
      img.src = assetUrl(a.src);
      await img.decode();
      const canvas = document.createElement('canvas');
      canvas.width = 320;
      canvas.height = 180;
      canvas.getContext('2d')?.drawImage(img, 0, 0, 320, 180);
      return canvas.toDataURL('image/jpeg', 0.65);
    } catch {
      return null;
    }
  }
  const store = useCallback(
    async (slot: string, snapshot: GameState, generation = loadGeneration.current) => {
      const revision = slot === 'auto' ? ++autoSaveRevision.current : 0;
      try {
        if (story.scenes[snapshot.currentSceneId].transient) {
          if (!campaignReturnRef.current) return;
          snapshot = campaignReturnRef.current;
        }
        const thumb = await thumbnail(snapshot);
        if (
          slot === 'auto' &&
          (generation !== loadGeneration.current || revision !== autoSaveRevision.current)
        )
          return;
        await saveGame({
          slot,
          savedAt: new Date().toISOString(),
          title: story.scenes[snapshot.currentSceneId].title,
          thumbnail: thumb,
          state: snapshot,
        });
        await refreshSaves();
        if (slot !== 'auto') notify('進度已儲存。');
      } catch (e) {
        notify('存檔失敗，進度仍在本頁。' + String(e));
      }
    },
    [story, refreshSaves, notify]
  );
  useEffect(() => {
    if (!playing || pending || story.scenes[campaignState.currentSceneId].transient) return;
    const generation = loadGeneration.current;
    autoSaveTimer.current = setTimeout(() => void store('auto', campaignState, generation), 350);
    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [campaignState, playing, pending, store, story]);
  useEffect(() => {
    if (
      !started ||
      scene.specialEnding !== 'RETURN_TO_TITLE' ||
      !last ||
      !writer.complete ||
      dialogueHidden ||
      panel
    )
      return;
    const timer = setTimeout(() => {
      const snapshot = specialReturnRef.current;
      if (readingSession) {
        if (snapshot) setState(snapshot);
        endRouteReading();
        return;
      }
      loadGeneration.current++;
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
      if (snapshot) {
        setState(snapshot);
        void store('auto', snapshot);
      }
      specialReturnRef.current = null;
      setMeta((m) => ({ ...m, specialEndings: ['RETURN_TO_TITLE'] }));
      setAuto(false);
      setSkip(false);
      setPlaying(false);
      setSettlement(null);
      notify('結局已達成〈回主畫面〉');
    }, 1800);
    return () => clearTimeout(timer);
  }, [
    started,
    scene.specialEnding,
    last,
    writer.complete,
    dialogueHidden,
    panel,
    store,
    notify,
    readingSession,
    setState,
    specialReturnRef,
  ]);
  useEffect(() => {
    if (started && scene.specialEnding === 'ARCANA_06') {
      specialReturnRef.current = null;
      setAuto(false);
      setSkip(false);
      setPanel(null);
      setPending(null);
      setSettlement(null);
      setDialogueHidden(false);
    }
  }, [started, scene.specialEnding, specialReturnRef]);
  // Resource exhaustion is not a collectible ending. Hide the stage immediately,
  // persist the sealed outcome, return to the ordinary title menu.
  useEffect(() => {
    if (!gameOver || (!playing && !readingSession)) return;
    setAuto(false);
    setSkip(false);
    setDialogueHidden(false);
    setPanel(null);
    setPending(null);
    setSettlement(null);
    const snapshot = stateRef.current;
    if (readingSession) {
      endRouteReading();
      notify('政治點數已耗盡，本次自由閱讀結束。');
      return;
    }
    void returnToTitle(snapshot).then(() =>
      notify('政治點數已耗盡。遊戲結束，請開始新遊戲或載入先前存檔。')
    );
  }, [gameOver, playing, readingSession]);
  function handleInvitation(accept: boolean) {
    try {
      setAuto(false);
      setSkip(false);
      const next = schedulePoliticalEvent(
        story,
        resolveRandomInvitation(story, stateRef.current, accept)
      );
      setState(next);
      notify('');
    } catch (e) {
      notify(String(e));
    }
  }
  const move = useCallback(() => {
    if (panel || pending || settlement || invitation || dialogueHidden || !started) return;
    if (!writer.complete) {
      writer.reveal();
      return;
    }
    if (previewEpilogueEnd) {
      endRouteReading();
      setPanel('chapters');
      return;
    }
    if (terminalEnding || (scene.specialEnding === 'ARCANA_06' && last)) {
      const settled = markRead(story, stateRef.current);
      setState(settled);
      void returnToTitle(readingSession ? undefined : settled);
      return;
    }
    if (randomEnd) {
      setAuto(false);
      setSkip(false);
      try {
        const current = markRead(story, stateRef.current);
        if (current.randomActs?.active?.preview) {
          endRouteReading();
          return;
        }
        const next = schedulePoliticalEvent(story, returnFromRandomAct(story, current));
        setState(next);
        if (next.politicalEvents?.active) void store('auto', next);
      } catch (e) {
        notify(String(e));
      }
      return;
    }
    if (politicalEnd) {
      setAuto(false);
      setSkip(false);
      if (readingSession) {
        endRouteReading();
        setPanel('chapters');
      } else {
        try {
          const next = returnFromPoliticalEvent(story, markRead(story, stateRef.current));
          setState(next);
          void store('auto', next);
        } catch (error) {
          notify(String(error));
        }
      }
      return;
    }
    if (chapterContinue) {
      setAuto(false);
      setSkip(false);
      try {
        const before = stateRef.current;
        const next = continueChapter(
          story,
          before,
          settings.storyUnlocked,
          !readingSession && !settings.storyUnlocked
        );
        setState(next);
        if (next.randomActs?.offered && !readingSession) void store('auto', next);
        if (
          before.campaign &&
          next.campaign &&
          !isResourceGameOver(story, next) &&
          story.scenes[next.currentSceneId].specialEnding !== 'ARCANA_06'
        ) {
          const notice = chapterStartNotice(before.campaign, next.campaign);
          if (notice) setSettlement(notice);
        }
      } catch (e) {
        notify(String(e));
      }
      return;
    }
    if ((scene.kind === 'end' || scene.kind === 'choice') && last) return;
    const before = stateRef.current;
    const next = advance(story, before, !readingSession && !settings.storyUnlocked);
    setState(next);
    if (
      !readingSession &&
      (next.randomActs?.offered ||
        next.politicalEvents?.active?.id !== before.politicalEvents?.active?.id ||
        Object.keys(next.politicalEvents?.regularDraws ?? {}).length !==
          Object.keys(before.politicalEvents?.regularDraws ?? {}).length)
    )
      void store('auto', next);
  }, [
    panel,
    pending,
    settlement,
    dialogueHidden,
    started,
    writer.complete,
    key,
    chapterContinue,
    invitation,
    terminalEnding,
    previewEpilogueEnd,
    randomEnd,
    politicalEnd,
    readingSession,
    store,
    scene.kind,
    last,
    story,
    settings.storyUnlocked,
    setState,
    notify,
  ]);
  const select = (id: string) => {
    try {
      const before = stateRef.current;
      const next = choose(story, before, id, !readingSession && !settings.storyUnlocked);
      const startedTransient = story.scenes[next.currentSceneId].transient && !scene.transient;
      if (settings.storyUnlocked) {
        // Game engine effects return a new state. Retain the complete pre-choice
        // state so rewinding also undoes any settlements along the abandoned branch.
        const session = readingSession ?? 'SHARED';
        if (!readingSession) {
          choiceCheckpoints.current.SHARED = [before];
          applyLoaded(next, session);
          if (startedTransient) {
            readingReturnRef.current = before;
            audio.musicRef.current?.pause();
          }
          notify('');
          return;
        }
        choiceCheckpoints.current[session].push(before);
      }
      if (startedTransient) {
        specialReturnRef.current = before;
        if (!readingSession) {
          loadGeneration.current++;
          if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
          void store('auto', before);
        }
        audio.musicRef.current?.pause();
        setAuto(false);
      } else if (!story.scenes[next.currentSceneId].transient) {
        specialReturnRef.current = null;
      }
      setState(next);
      if (
        !readingSession &&
        (scene.politicalEventId ||
          next.politicalEvents?.active ||
          Object.keys(next.politicalEvents?.regularDraws ?? {}).length !==
            Object.keys(before.politicalEvents?.regularDraws ?? {}).length)
      )
        void store('auto', next);
      setSkip(false);
    } catch (e) {
      notify(String(e));
    }
  };
  useEffect(() => {
    if (
      panel ||
      pending ||
      invitation ||
      !started ||
      scene.specialEnding === 'ARCANA_06' ||
      terminalEnding ||
      randomEnd ||
      (!auto && !skip)
    )
      return;
    if (skip && !skipKnown.current.has(segmentKey(story, state))) {
      setSkip(false);
      notify('已到達尚未閱讀的段落。');
      return;
    }
    if (last && (scene.kind === 'choice' || scene.kind === 'end')) {
      setSkip(false);
      return;
    }
    const t = setTimeout(
      () => {
        if (skip && !writer.complete) writer.reveal();
        else if (writer.complete) move();
      },
      skip ? 80 : settings.autoDelay
    );
    return () => clearTimeout(t);
  }, [
    auto,
    skip,
    started,
    panel,
    pending,
    key,
    writer.complete,
    last,
    scene.kind,
    settings.autoDelay,
    move,
    state,
    story,
  ]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLElement &&
        ['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A'].includes(e.target.tagName)
      )
        return;
      if (['Space', 'Enter'].includes(e.code)) {
        e.preventDefault();
        move();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [move]);
  function resetReader() {
    setAuto(false);
    setSkip(false);
    setDialogueHidden(false);
    setNonce((n) => n + 1);
    setPanel(null);
    setPending(null);
    setSettlement(null);
  }
  function applyLoaded(next: GameState, session?: ReadingSession) {
    if (session) {
      readingReturnRef.current = null;
      setReadingStates((states) => ({ ...states, [session]: next }));
    } else {
      campaignReturnRef.current = null;
      loadGeneration.current++;
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
      setCampaignState(next);
      setPlaying(true);
    }
    setReadingSession(session);
    resetReader();
    notify('已載入進度。');
  }
  function endRouteReading() {
    readingReturnRef.current = null;
    setReadingSession(undefined);
    resetReader();
    notify('');
  }
  function resetReadingChoice(index: number) {
    if (!settings.storyUnlocked || !readingSession || index < 0) return;
    const history = choiceCheckpoints.current[readingSession];
    const checkpoint = history[index];
    if (!checkpoint) return;
    choiceCheckpoints.current[readingSession] = history.slice(0, index);
    applyLoaded(checkpoint, readingSession);
    notify('已回到選擇前。');
  }
  function requestLoad(r: SaveRecord) {
    try {
      const restored = restoreSave(r.state, story);
      if (story.scenes[restored.state.currentSceneId]?.status === 'DEMO_ONLY')
        throw Error('此舊版內容已停止開放。原存檔仍可匯出備份。');
      if (restored.notices.length) setPending({ ...restored, original: r });
      else applyLoaded(restored.state);
    } catch (e) {
      notify('無法讀取此存檔：' + String(e));
    }
  }
  async function readSection(id: string, current: boolean, route?: ReadingRoute) {
    if (directoryBusy) return;
    const session = route ?? (readingSession === 'SHARED' ? readingSession : undefined);
    if (session && !settings.storyUnlocked) return;
    if (current) {
      applyLoaded(stateRef.current, session);
      notify('');
      return;
    }
    if (session) {
      try {
        applyLoaded(openDirectorySection(story, readingStates[session], id, true, route), session);
        notify('');
        window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
      } catch {
        notify('請先完成這條世界線前面的小節。');
      }
      return;
    }
    setDirectoryBusy(true);
    try {
      const snapshot = campaignReturnRef.current ?? campaignState;
      const next = openDirectorySection(
        story,
        playing ? snapshot : initialState(story),
        id,
        settings.storyUnlocked
      );
      if (playing) {
        loadGeneration.current++;
        if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
        await backupSave({
          slot: 'chapter-navigation',
          savedAt: new Date().toISOString(),
          title: `章節切換前 · ${story.scenes[snapshot.currentSceneId].title}`,
          thumbnail: await thumbnail(snapshot),
          state: snapshot,
        });
        await refreshSaves();
      } else {
        const previous = records.find((r) => r.slot === 'auto');
        if (previous) {
          await backupSave(previous);
          await refreshSaves();
        }
      }
      applyLoaded(next);
      if (snapshot.campaign && next.campaign) {
        const notice = chapterStartNotice(snapshot.campaign, next.campaign);
        if (notice) setSettlement(notice);
      }
      notify('');
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
    } catch {
      notify('尚未切換小節。請先完成前面的選擇，或確認目前進度能正常保存。');
    } finally {
      setDirectoryBusy(false);
    }
  }
  function download(r: SaveRecord) {
    const blob = new Blob([exportSave(r)], { type: 'application/json' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    a.href = url;
    a.download = `lioness-save-${r.slot}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(file: File) {
    try {
      if (file.size > 5_000_000) throw Error('檔案超過 5 MB');
      const imported = parseImport(await file.text(), story);
      if (story.scenes[imported.state.currentSceneId]?.status === 'DEMO_ONLY')
        throw Error('此舊版內容已停止開放。原始存檔不會變更。');
      setPending({
        state: imported.state,
        original: imported.record,
        notices: [
          '匯入將在確認後載入；原始資料會另存遷移備份，可在存讀檔視窗匯出。',
          ...imported.notices,
        ],
      });
    } catch (e) {
      notify('匯入失敗：' + String(e));
    }
  }
  const open = (p: Panel) => {
    setAuto(false);
    setSkip(false);
    setPanel(p);
  };
  async function startNewGame() {
    if (directoryBusy) return;
    setDirectoryBusy(true);
    try {
      const previous = records.find((r) => r.slot === 'auto');
      if (previous) await backupSave(previous);
      await refreshSaves();
      applyLoaded(initialState(story));
      notify('');
    } catch {
      notify('未能備份目前進度，尚未開始新的遊戲。');
    } finally {
      setDirectoryBusy(false);
    }
  }
  async function returnToTitle(finalState?: GameState) {
    if (directoryBusy) return;
    if (readingSession && !playing) {
      endRouteReading();
      return;
    }
    setDirectoryBusy(true);
    setAuto(false);
    setSkip(false);
    try {
      loadGeneration.current++;
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
      const snapshot = finalState ?? campaignReturnRef.current ?? campaignState;
      await saveGame({
        slot: 'auto',
        savedAt: new Date().toISOString(),
        title: story.scenes[snapshot.currentSceneId].title,
        thumbnail: await thumbnail(snapshot),
        state: snapshot,
      });
      await refreshSaves();
      if (readingSession) endRouteReading();
      setPanel(null);
      setPlaying(false);
      setSettlement(null);
      notify('');
      window.scrollTo({ top: 0, behavior: 'auto' });
    } catch {
      notify('進度未能保存，請稍後再返回標題。');
    } finally {
      setDirectoryBusy(false);
    }
  }
  const labels: Record<Exclude<Panel, null>, string> = {
    saves: '存讀進度',
    history: '對話回顧',
    events: '重要角色事件',
    gallery: 'CG 鑑賞室',
    endings: '命運圖鑑',
    chapters: '章節目錄',
    settings: '閱讀設定',
    music: '背景音樂',
    restart: '重新開始',
    access: '其他選項',
    releases: '更新日誌',
  };
  const controls = [
    ['saves', '存讀檔'],
    ['history', '回顧'],
    ['gallery', '鑑賞'],
    ['endings', '結局'],
    ['chapters', '章節'],
    ['music', '背景音樂'],
    ['settings', '設定'],
  ] as const;
  const autoRecord = records.find((r) => r.slot === 'auto');
  const canContinue = (() => {
    if (!autoRecord) return false;
    const parsed = autoRecord.state as Partial<GameState> | undefined;
    return (
      !!parsed &&
      parsed.currentSceneId !== 'ENDING-VI-TREATY' &&
      parsed.currentSceneId !== 'GAME_OVER_RESOURCE_EXHAUSTED' &&
      !(parsed.campaign?.sealed && parsed.flags?.POLITICAL_POINTS_EXHAUSTED === true)
    );
  })();
  return (
    <main
      className={`shell${started ? '' : ' shell--title'}${dialogueHidden ? ' shell--dialogue-hidden' : ''}${started && scene.specialEnding === 'ARCANA_06' ? ' shell--resource-ending' : ''}`}
    >
      <audio
        ref={audio.musicRef}
        data-testid="background-music"
        loop
        preload="none"
        onPause={audio.mediaPaused}
        onTimeUpdate={audio.mediaTimeUpdated}
        onError={audio.mediaError}
      />
      <header className="masthead">
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            if (started) void returnToTitle();
          }}
        >
          <span className="brand-mark">♜</span>
          <span>
            母獅帝國<small>LIONESS EMPIRE</small>
          </span>
        </a>
        <div className="edition">
          <i /> A POLITICAL FANTASY
        </div>
        <button className="sound" onClick={audio.toggle}>
          {audio.enabled ? '關閉聲音' : '開啟聲音'}
        </button>
      </header>
      {started ? (
        <ResourceHud
          plan={story.plan}
          unlocked={settings.storyUnlocked}
          state={state.campaign ?? null}
          eventTotal={eventProgress.total}
          onViewEvents={() => open('events')}
        />
      ) : (
        hud
      )}
      <div className="workspace">
        <aside className="side-label">
          <span>THE CHRONICLES OF A CROWN</span>
          <span>EST. MMXXVI</span>
        </aside>
        <section
          ref={frameRef}
          className={`game-frame${started && scene.specialEnding === 'RETURN_TO_TITLE' && last && writer.complete ? ' special-ending-fade' : ''}`}
          aria-label="視覺小說閱讀器"
          data-scene-id={scene.id}
          data-segment-id={segment.id}
        >
          {started && <Stage story={story} state={state} onLoaded={collect} active={started} />}
          {!started ? (
            <div className="title-screen">
              <TitleCover selected={selectedCover}>
                <nav className="title-actions" aria-label="主選單">
                  <button
                    className={canContinue ? 'primary' : undefined}
                    disabled={!canContinue || directoryBusy}
                    onClick={() => {
                      const r = records.find((r) => r.slot === 'auto');
                      if (r) requestLoad(r);
                    }}
                  >
                    繼續遊戲
                  </button>
                  <button
                    className={canContinue ? undefined : 'primary'}
                    disabled={directoryBusy}
                    onClick={() => {
                      if (records.some((r) => r.slot === 'auto')) open('restart');
                      else void startNewGame();
                    }}
                  >
                    開始遊戲
                  </button>
                  <button onClick={() => open('saves')}>存讀檔</button>
                  <button aria-label="章節目錄" onClick={() => open('chapters')}>
                    章節目錄
                  </button>
                  <button onClick={() => open('gallery')}>鑑賞</button>
                  <button onClick={() => open('endings')}>結局</button>
                  <button onClick={() => open('music')}>背景音樂</button>
                  <button onClick={() => open('settings')}>設定</button>
                </nav>
              </TitleCover>
            </div>
          ) : (
            <>
              <div className="scene-heading">
                <div>
                  <span>
                    {scene.status === 'DEMO_ONLY'
                      ? 'DEMO ONLY'
                      : `${scene.chapter === 'PROLOGUE' ? '序幕' : `${chapterLabel} · ${actLabel}`} · ${scene.playback === 'CUTSCENE' ? '無選項過場' : scene.kind === 'choice' ? (scene.choiceMode === 'DIALOGUE_FLAVOR' ? '對話回應' : '劇情抉擇') : '劇情進行中'}`}{' '}
                    /{' '}
                    {scene.kind === 'result'
                      ? 'RESULT · NO CHOICE'
                      : `${sceneNumber} / ${sceneCount}`}
                  </span>
                  {currentTarotRoute && <TarotRouteBadge route={currentTarotRoute} />}
                  {currentActTitle && <span className="scene-act-title"> · {currentActTitle}</span>}
                  <h2>{scripture?.text ?? scene.title}</h2>
                  {scripture && (
                    <span className="scene-scripture-reference">{scripture.reference}</span>
                  )}
                </div>
                <span className="scene-progress">
                  {String(state.currentSegmentIndex + 1).padStart(2, '0')} /{' '}
                  {String(segments.length).padStart(2, '0')}
                </span>
              </div>
              {scene.kind === 'choice' && last && writer.complete && (
                <div className="choices" aria-label="劇情選項">
                  {committedChoice ? (
                    <>
                      <p className="committed-choice">已選擇：{committedChoice.text}</p>
                      <button
                        onClick={() => {
                          applyLoaded(continueCommittedChoice(story, state), readingSession);
                          notify('');
                        }}
                      >
                        繼續已選擇的路線 <b>↗</b>
                      </button>
                      {choiceToReset >= 0 && (
                        <button onClick={() => resetReadingChoice(choiceToReset)}>重新選擇</button>
                      )}
                    </>
                  ) : (
                    visibleChoices(story, state).map((c, i) => (
                      <button
                        key={c.id}
                        disabled={!!choiceUnavailableReason(state, c)}
                        onClick={() => select(c.id)}
                      >
                        <span>{String(i + 1).padStart(2, '0')}</span>
                        {c.text}
                        {politicalEvent && (
                          <small>
                            {(['points', 'unrest'] as const)
                              .map((type) => {
                                const effect = c.effects.find((effect) => effect.type === type);
                                const value = effect && 'delta' in effect ? effect.delta : 0;
                                return (
                                  (type === 'points' ? '政治 ' : '動盪 ') +
                                  (value > 0 ? '+' : '') +
                                  value
                                );
                              })
                              .join(' · ')}
                          </small>
                        )}
                        {choiceUnavailableReason(state, c) && (
                          <small>{choiceUnavailableReason(state, c)}</small>
                        )}
                        <b>↗</b>
                      </button>
                    ))
                  )}
                </div>
              )}
              {terminalEnding && writer.complete && (
                <section className="chapter-complete" aria-label="結局">
                  <span>
                    {endingCard(terminalEnding).arcana.roman} ·{' '}
                    {endingCard(terminalEnding).arcana.name_zh}
                  </span>
                  <h3>{endingCard(terminalEnding).title_zh}</h3>
                </section>
              )}
              {randomEnd && writer.complete && state.randomActs?.records[scene.randomActId!] && (
                <section className="chapter-complete" aria-label="角色事件結算">
                  <span>角色事件</span>
                  <h3>
                    {state.randomActs?.records[scene.randomActId!]?.success
                      ? '委託完成'
                      : '委託尚未完成'}
                  </h3>
                  {state.randomActs?.records[scene.randomActId!] && (
                    <p>
                      CLEAR +{state.randomActs.records[scene.randomActId!].clearAward} · 已完成{' '}
                      {
                        randomCompletionCounts(story, state)[
                          story.manifest.randomActs!.find((e) => e.id === scene.randomActId)!
                            .character
                        ]
                      }{' '}
                      件角色委託
                    </p>
                  )}
                </section>
              )}
              {scene.completion && !scene.specialEnding && last && writer.complete && (
                <section
                  className={`chapter-complete${segment.kind === 'caption' ? ' with-caption' : ''}${chapterContinue ? ' can-continue' : ''}`}
                  aria-label="章節完成"
                >
                  <span>
                    {chapterLabel} /{' '}
                    {scene.completion.scope === 'ACT' ? `${scene.act} COMPLETE` : 'COMPLETE'}
                  </span>
                  <h3>{completionTitle}</h3>
                  {completionSubtitle && <p className="chapter-subtitle">{completionSubtitle}</p>}
                  <p>{previewLabel}</p>
                  {previewSubtitle && <p className="chapter-subtitle">{previewSubtitle}</p>}
                  <small>
                    政治點數 {state.campaign?.politicalPoints ?? '待設定'} · 動盪{' '}
                    {state.campaign?.unrest ?? '待設定'} ·{' '}
                    {settings.storyUnlocked
                      ? '自由閱讀已開啟；切換章節不扣點'
                      : scene.completion.scope === 'ACT'
                        ? '數值依已選劇情更新；整章尚未結算'
                        : scene.chapter === 'PROLOGUE'
                          ? '序幕不計分、不扣點'
                          : '數值依劇情選擇更新；章末僅預告，不提前扣章初費'}
                  </small>
                  {scene.completion.scope === 'CHAPTER' &&
                    scene.chapter !== 'PROLOGUE' &&
                    story.plan &&
                    state.campaign && (
                      <button
                        onClick={() =>
                          setSettlement(playerEndNotice(story, state, settings.storyUnlocked))
                        }
                      >
                        查看章末結算提醒
                      </button>
                    )}
                </section>
              )}
              <div
                ref={dialogueRef}
                className={`dialogue-wrap${segment.kind === 'caption' && !(last && scene.completion) ? ' caption-mode' : ''}`}
              >
                {segment.speaker && segment.speaker !== 'NARRATOR' && (
                  <div className="speaker-line">
                    <span>{segment.speakerLabel ?? story.characters[segment.speaker]}</span>
                    <small>{scene.kind === 'result' ? 'NO CHOICE' : 'LIONESS EMPIRE'}</small>
                  </div>
                )}
                <button
                  className="dialogue"
                  aria-label="推進對話"
                  aria-describedby={characterEvent ? 'dialogue-character-event' : undefined}
                  onClick={move}
                  style={{ fontSize: settings.fontSize + (segment.kind === 'caption' ? 6 : 0) }}
                >
                  <span data-testid="dialogue-text">{writer.text}</span>
                  {!storyContinue && !characterEvent && (
                    <span className="continue-mark">
                      {writer.complete
                        ? scene.kind === 'end' && last
                          ? '終'
                          : scene.kind === 'choice' && last
                            ? '◇'
                            : '▼'
                        : '·'}
                    </span>
                  )}
                </button>
                {politicalEvent && (
                  <div className="dialogue-character-event">
                    <span aria-hidden="true">◆</span>
                    <span>政務事件</span>
                  </div>
                )}
                {characterEvent && (
                  <div className="dialogue-character-event" id="dialogue-character-event">
                    <span aria-hidden="true">✦</span>
                    <span>角色事件</span>
                  </div>
                )}
                <div className={`dialogue-bottom${storyContinue ? ' has-story-continue' : ''}`}>
                  {storyContinue ? (
                    <button ref={continueRef} className="primary story-continue" onClick={move}>
                      {previewEpilogueEnd || (politicalEnd && readingSession)
                        ? '返回章節目錄'
                        : terminalEnding || (scene.specialEnding === 'ARCANA_06' && last)
                          ? '返回主畫面'
                          : randomEnd || politicalEnd
                            ? '返回主線'
                            : chapterContinue
                              ? continueLabel
                              : '繼續'}{' '}
                      →
                    </button>
                  ) : (
                    <span>
                      {!writer.complete
                        ? '點擊顯示全文'
                        : last && scene.nextWhen && !nextSceneId(story, state)
                          ? scene.nextBlockedLabel
                          : scene.kind === 'end' && last
                            ? scene.completion
                              ? (pendingLabel ?? '待續')
                              : '故事告一段落'
                            : scene.kind === 'choice' && last
                              ? '選擇下一步'
                              : '點擊繼續 / SPACE'}
                    </span>
                  )}
                  <div className="dialogue-controls">
                    {scene.specialEnding === 'ARCANA_06' && lastChoiceToReset >= 0 && (
                      <button
                        className="ending-reset"
                        onClick={() => resetReadingChoice(lastChoiceToReset)}
                      >
                        重置上一個選項
                      </button>
                    )}
                    <button
                      aria-pressed={auto}
                      onClick={() => {
                        setAuto((v) => !v);
                        setSkip(false);
                      }}
                    >
                      AUTO
                    </button>
                    <button
                      aria-pressed={skip}
                      onClick={() => {
                        skipKnown.current = new Set(metaRef.current.read);
                        setSkip((v) => !v);
                        setAuto(false);
                      }}
                    >
                      已讀跳過
                    </button>
                    <button
                      ref={hideDialogueRef}
                      className="hide-dialogue"
                      onClick={() => {
                        setAuto(false);
                        setSkip(false);
                        setDialogueHidden(true);
                      }}
                    >
                      隱藏對話框
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </section>
        <aside className="right-rail">
          <span>{scene.chapter.startsWith('EP') ? scene.chapter.slice(2) : '00'}</span>
          <div />
          <span>
            {['序', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'][
              Number(scene.chapter.replace('EP', ''))
            ] ?? '序'}
          </span>
        </aside>
      </div>
      {started && (
        <nav className="toolbar" aria-label="遊戲選單">
          <span className="session-label">
            {readingRoute
              ? `自由閱讀 · ${readingRouteLabel(readingRoute, scene.chapter)}`
              : readingSession
                ? '自由閱讀'
                : 'READING SESSION'}
          </span>
          <div>
            {controls.map(([p, label]) => (
              <button key={p} onClick={() => open(p)}>
                {label}
              </button>
            ))}
            {scene.specialEnding !== 'ARCANA_06' && lastChoiceToReset >= 0 && (
              <button
                disabled={directoryBusy}
                onClick={() => resetReadingChoice(lastChoiceToReset)}
              >
                重置上一個選項
              </button>
            )}
            <button disabled={directoryBusy} onClick={() => void returnToTitle()}>
              返回標題
            </button>
            <button
              onClick={() => {
                const action = document.fullscreenElement
                  ? document.exitFullscreen()
                  : document.documentElement.requestFullscreen?.();
                if (!action) notify('此瀏覽器不支援網頁全螢幕，可使用加入主畫面模式。');
                else void action.catch(() => notify('瀏覽器未允許全螢幕。'));
              }}
            >
              全螢幕
            </button>
          </div>
        </nav>
      )}
      <footer className="page-footer">
        <button className="release-log-trigger" onClick={() => open('releases')}>
          更新日誌 <span>{releaseVersion(releaseLog[0].date)}</span>
        </button>
        <button className="secret-trigger" aria-label="其他選項" onClick={() => open('access')}>
          ✧
        </button>
      </footer>
      {dialogueHidden && (
        <dialog
          ref={restoreDialogueRef}
          className="dialogue-restore"
          aria-label="對話框已隱藏"
          onClose={() => {
            setDialogueHidden(false);
            requestAnimationFrame(() => hideDialogueRef.current?.focus({ preventScroll: true }));
          }}
        >
          <button onClick={() => restoreDialogueRef.current?.close()}>
            <span>點任意處顯示對話框</span>
          </button>
        </dialog>
      )}
      {message && !panel && !pending && !(started && scene.specialEnding === 'ARCANA_06') && (
        <div
          className={`toast${message === '結局已達成〈回主畫面〉' ? ' special-ending-toast' : ''}`}
          role="status"
        >
          {message}
          <button aria-label="關閉通知" onClick={() => setMessage('')}>
            ✕
          </button>
        </div>
      )}
      {panel && (
        <Modal
          title={labels[panel]}
          statusBar={hud}
          close={() => {
            setPanel(null);
            setPending(null);
            if (!started && panel === 'settings') window.scrollTo({ top: 0, behavior: 'auto' });
          }}
        >
          {message && !pending && (
            <p className="panel-message" role="status">
              {message}
            </p>
          )}
          {panel === 'releases' &&
            releaseLog.map((release) => (
              <article className="release-entry" key={release.date}>
                <time dateTime={release.date}>{releaseVersion(release.date)}</time>
                <h3>{release.title}</h3>
                <ul>
                  {release.changes.map((change) => (
                    <li key={change}>{change}</li>
                  ))}
                </ul>
              </article>
            ))}
          {panel === 'saves' && (
            <SaveSlots
              records={records}
              onSave={
                readingSession
                  ? undefined
                  : async (id) => {
                      if (!started) {
                        notify('請先開始遊戲。');
                        return;
                      }
                      await store(id, stateRef.current);
                    }
              }
              onLoad={requestLoad}
              onExport={download}
              onImport={(file) => void importFile(file)}
            />
          )}
          {panel === 'events' && (
            <CharacterEvents progress={eventProgress} freeReading={!!readingSession} />
          )}
          {panel === 'history' && (
            <div className="history">
              {state.history.length ? (
                state.history.map((h, i) => (
                  <article key={i}>
                    {h.speaker && h.speaker !== 'NARRATOR' && (
                      <span>{h.speakerLabel ?? story.characters[h.speaker]}</span>
                    )}
                    <p>{h.text}</p>
                    <small>{story.scenes[h.sceneId]?.title ?? '往事'}</small>
                  </article>
                ))
              ) : (
                <p>閱讀過的完整段落會出現在這裡。</p>
              )}
            </div>
          )}
          {panel === 'chapters' && (
            <ChapterDirectory
              story={story}
              meta={meta}
              state={campaignState}
              started={started}
              busy={directoryBusy}
              unlocked={settings.storyUnlocked}
              readingSession={readingSession}
              readingStates={readingStates}
              onExitReading={endRouteReading}
              onRead={(id, current, route) => void readSection(id, current, route)}
              onEpiloguePreview={(id) => {
                if (!settings.storyUnlocked) return;
                const preview = epiloguePreviews(story).find((ending) => ending.id === id);
                if (!preview) return;
                const session = readingRouteForTarot(preview.route);
                const seed = initialReadingState(story, session);
                const origin = id === 'T03' || preview.route === 'CHARIOT' ? 'WORLD' : 'SACRED';
                seed.currentSceneId = preview.entry;
                seed.politicalRoute = seed.campaign!.politicalRoute = origin;
                seed.tarotRoute = seed.campaign!.tarotRoute = preview.route;
                Object.assign(seed.campaign!, { chapter: 'EP12', act: 1 });
                choiceCheckpoints.current[session] = [];
                applyLoaded(seed, session);
                notify('');
              }}
              onTowerPreview={(branch) => {
                if (!settings.storyUnlocked) return;
                const seed = initialReadingState(story, 'TOWER');
                seed.clear.shalia = branch === 'A' ? 1 : 0;
                seed.clear.finley = branch === 'C' ? 0 : 1;
                choiceCheckpoints.current.TOWER = [];
                applyLoaded(
                  openDirectorySection(
                    story,
                    seed,
                    'EP10_TOWER_ACT02_' + branch + '_SC01',
                    true,
                    'TOWER'
                  ),
                  'TOWER'
                );
                setPanel(null);
              }}
              onAct03Preview={(branch) => {
                if (!settings.storyUnlocked) return;
                const tower = branch.startsWith('TOWER_');
                const route = tower ? 'TOWER' : 'SACRED';
                const seed = initialReadingState(story, route);
                if (tower) {
                  seed.tarotRoute = 'TOWER';
                  seed.campaign!.tarotRoute = 'TOWER';
                  seed.clear.alinda = branch === 'TOWER_A' ? 5 : 4;
                  seed.flags.TOWER_DELAY_SECURED = true;
                  seed.flags.TOWER_DELAY_SOURCE = 'SHALIA';
                  seed.flags.SHALIA_SACRIFICE = true;
                  seed.flags.EP10_TOWER_ACT02_BRANCH = 'A';
                  seed.flags.EP10_TOWER_ACT02_S = seed.clear.shalia;
                  seed.flags.EP10_TOWER_ACT02_F = seed.clear.finley;
                } else {
                  seed.flags.FINLEY_SECRETARY_SEAL = branch === 'STAR_SEAL';
                }
                choiceCheckpoints.current[route] = [];
                applyLoaded(
                  openDirectorySection(
                    story,
                    seed,
                    tower ? 'EP10_TOWER_ACT03_SC01' : 'EP10_STAR_ACT03_SC01',
                    true,
                    route
                  ),
                  route
                );
                setPanel(null);
              }}
              onAct04Preview={(branch) => {
                if (!settings.storyUnlocked) return;
                const tower = branch.startsWith('TOWER_');
                const route = tower ? 'TOWER' : branch === 'CHARIOT' ? 'WORLD' : 'SACRED';
                const seed = initialReadingState(story, route);
                let sceneId = 'EP10_STAR_ACT04_SC01';
                if (tower) {
                  const fly = branch.startsWith('TOWER_A_');
                  const world = branch === 'TOWER_B_WORLD';
                  const high = branch === 'TOWER_A_HIGH';
                  seed.tarotRoute = seed.campaign!.tarotRoute = 'TOWER';
                  if (world) {
                    seed.politicalRoute = seed.campaign!.politicalRoute = 'WORLD';
                    seed.clear.shalia = 0;
                  }
                  seed.clear.tamara = fly ? 1 : 0;
                  seed.clear.alinda = high ? 5 : 4;
                  seed.flags.TOWER_DELAY_SECURED = true;
                  seed.flags.TOWER_DELAY_SOURCE = world ? 'FINLEY' : 'SHALIA';
                  seed.flags.EP10_TOWER_ACT02_BRANCH = world ? 'B' : 'A';
                  seed.flags.EP10_TOWER_ACT02_S = seed.clear.shalia;
                  seed.flags.EP10_TOWER_ACT02_F = seed.clear.finley;
                  seed.flags.SHALIA_SACRIFICE = !world;
                  seed.flags.EP10_TOWER_ACT03_A_SNAPSHOT = seed.clear.alinda;
                  seed.flags.TOWER_RECEPTION = high ? 'ALINDA' : 'KAZIMIR_LETTER';
                  seed.flags.TOWER_PLANNED_DEST = high ? 'KABAGANDE' : 'KALADIN_DROG';
                  seed.flags.EP10_TOWER_ACT03_AIRSHIP_EXPECTED = 'NEXT_MORNING';
                  sceneId = 'EP10_TOWER_ACT04_' + (fly ? 'A' : 'B') + '_SC01';
                } else if (branch === 'CHARIOT') {
                  seed.campaign!.politicalPoints = 120;
                  sceneId = 'EP10_CHARIOT_ACT04_SC01';
                } else {
                  const auto = branch === 'STAR_AUTO';
                  seed.flags.FINLEY_SECRETARY_SEAL = auto;
                  seed.flags.STAR_EP10_FINLEY_RESOLUTION = auto
                    ? 'AUTO_EXISTING_SEAL'
                    : 'JOINT_SUCCESS';
                  seed.flags.STAR_EP10_FINLEY_CLEAR = true;
                  seed.flags.STAR_MAGIC_SEATS_RESOLVED = true;
                  seed.clear.finley = 6;
                }
                choiceCheckpoints.current[route] = [];
                applyLoaded(openDirectorySection(story, seed, sceneId, true, route), route);
                setPanel(null);
              }}
              onAct05Preview={(branch) => {
                if (!settings.storyUnlocked) return;
                const route = branch.startsWith('TOWER_')
                  ? 'TOWER'
                  : branch === 'CHARIOT'
                    ? 'WORLD'
                    : 'SACRED';
                const seed = initialReadingState(story, route);
                let id = 'EP10_STAR_ACT05_SC01';
                if (route === 'WORLD') {
                  seed.campaign!.politicalPoints = 100;
                  seed.flags.HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED = true;
                  seed.flags.HEBE_SC09_OUTCOME = 'GOOD';
                  for (const i of ['01', '02', '03'])
                    seed.flags['EP10_CHARIOT_M04_' + i + '_PICK'] = 'A';
                  id = 'EP10_CHARIOT_ACT05_SC01';
                } else if (route === 'SACRED') {
                  seed.flags.ELVIR_ABDICATION_INTENT = true;
                  seed.flags.EP10_STAR_ACT04_FAMILY_COMMITTED = true;
                  seed.flags.EP09_S4_NILS_INTERMEDIARY =
                    branch === 'STAR_SHALIA' ? 'SHALIA' : 'TAMARA';
                  seed.flags.STAR_EP10_FINLEY_RESOLUTION = 'JOINT_SUCCESS';
                  seed.flags.STAR_EP10_FINLEY_CLEAR = true;
                  seed.flags.STAR_MAGIC_SEATS_RESOLVED = true;
                  seed.clear.alinda = branch === 'STAR_SHALIA' ? 3 : 5;
                } else {
                  const fly = branch.startsWith('TOWER_A_'),
                    high = branch === 'TOWER_A_HIGH',
                    world = branch === 'TOWER_B_WORLD';
                  seed.tarotRoute = seed.campaign!.tarotRoute = 'TOWER';
                  if (world) {
                    seed.politicalRoute = seed.campaign!.politicalRoute = 'WORLD';
                    seed.clear.shalia = 0;
                  }
                  seed.clear.tamara = fly ? 1 : 0;
                  seed.clear.alinda = high ? 5 : 4;
                  seed.flags.TOWER_DELAY_SECURED = true;
                  seed.flags.TOWER_DELAY_SOURCE = world ? 'FINLEY' : 'SHALIA';
                  seed.flags.TOWER_RECEPTION = high ? 'ALINDA' : 'KAZIMIR_LETTER';
                  seed.flags.TOWER_PLANNED_DEST = high ? 'KABAGANDE' : 'KALADIN_DROG';
                  seed.flags.EP10_TOWER_ACT04_BRANCH = fly ? 'A' : 'B';
                  seed.flags.EP10_TOWER_ACT04_T_SNAPSHOT = seed.clear.tamara;
                  seed.flags.EP10_TOWER_ACT04_AIRSHIP_STATUS = fly ? 'DEPARTED' : 'BLOCKED';
                  seed.flags.EP10_TOWER_ACT04_ESCAPE_METHOD = fly ? 'AIRSHIP' : 'TELEPORT';
                  seed.flags.EP10_TOWER_ACT04_ESCAPE_DEST = fly
                    ? high
                      ? 'KABAGANDE'
                      : 'KALADIN_DROG'
                    : 'OTTEDAN';
                  seed.flags.EP10_TOWER_ACT04_OTTEDAN_ARRIVED = !fly;
                  seed.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER = fly
                    ? 'UNSET'
                    : world
                      ? 'ELLA'
                      : 'ALYSSIA';
                  id = 'EP10_TOWER_ACT05_' + (fly ? 'A' : 'B') + '_SC01';
                }
                choiceCheckpoints.current[route] = [];
                applyLoaded(openDirectorySection(story, seed, id, true, route), route);
                setPanel(null);
              }}
              onEp11ChariotPreview={(tone) => {
                if (!settings.storyUnlocked) return;
                const seed = initialReadingState(story, 'WORLD');
                seed.tarotRoute = seed.campaign!.tarotRoute = 'CHARIOT';
                seed.flags.EP11_CHARIOT_ACT03_PREVIEW_TONE = tone;
                choiceCheckpoints.current.WORLD = [];
                applyLoaded(
                  openDirectorySection(story, seed, 'EP11_CHARIOT_ACT03_SC01', true, 'WORLD'),
                  'WORLD'
                );
                setPanel(null);
              }}
              onEp11TowerPreview={(branch, origin, shaliaIntercepted = true) => {
                if (!settings.storyUnlocked) return;
                const seed = initialReadingState(story, 'TOWER');
                seed.tarotRoute = seed.campaign!.tarotRoute = 'TOWER';
                seed.politicalRoute = seed.campaign!.politicalRoute = origin;
                seed.flags.TOWER_SUBROUTE = {
                  A: 'OTTERDAM',
                  B: 'KABAGANGDE',
                  C: 'KALADIN_DROG',
                  D: 'FEIERSTONE',
                }[branch];
                if (branch === 'B') {
                  seed.flags.EP10_TOWER_ACT02_BRANCH = shaliaIntercepted ? 'A' : 'B';
                  seed.flags.TOWER_DELAY_SOURCE = shaliaIntercepted ? 'SHALIA' : 'FINLEY';
                  seed.flags.SHALIA_SACRIFICE = shaliaIntercepted;
                } else if (branch === 'D') {
                  seed.flags.EP10_TOWER_ACT02_BRANCH = 'C';
                  seed.clear.shalia = seed.clear.finley = 0;
                }
                const id = 'EP11_TOWER_' + branch + '_ACT01_SC01';
                choiceCheckpoints.current.TOWER = [];
                applyLoaded(openDirectorySection(story, seed, id, true, 'TOWER'), 'TOWER');
                setPanel(null);
              }}
              onPoliticalPreview={(id) => {
                if (!settings.storyUnlocked) return;
                choiceCheckpoints.current.SHARED = [];
                applyLoaded(startPoliticalEventPreview(story, initialState(story), id), 'SHARED');
                setPanel(null);
              }}
              onRandomPreview={(id) => {
                if (!settings.storyUnlocked) return;
                choiceCheckpoints.current.SHARED = [];
                applyLoaded(startRandomPreview(story, initialState(story), id), 'SHARED');
                setPanel(null);
              }}
            />
          )}
          {panel === 'access' && (
            <SecretAccess
              unlocked={settings.storyUnlocked}
              onUnlock={(password) => {
                if (!matchesStoryPassword(password)) return false;
                setSettings((s) => ({ ...s, storyUnlocked: true }));
                return true;
              }}
              onLock={() => {
                if (readingSession) endRouteReading();
                setSettings((s) => ({ ...s, storyUnlocked: false }));
              }}
            />
          )}
          {(panel === 'gallery' || panel === 'endings') && (
            <Library story={story} meta={meta} mode={panel} />
          )}
          {panel === 'music' && (
            <Music
              selected={settings.musicTrack}
              volume={settings.bgm}
              onSelect={(id) => {
                audio.select(id);
                setSettings((s) => ({ ...s, musicTrack: id }));
              }}
              onVolume={(bgm) => setSettings((s) => ({ ...s, bgm }))}
              audio={audio}
              storyTitle={
                started
                  ? story.assets.find((a) => a.type === 'bgm' && a.id === scene.bgm)?.label
                  : undefined
              }
            />
          )}
          {panel === 'settings' && (
            <div className="settings">
              <label htmlFor="title-cover-selection">首頁封面</label>
              <select
                id="title-cover-selection"
                value={selectedCover}
                onChange={(event) =>
                  coverAvailable(event.target.value, meta) &&
                  setSettings((s) => ({ ...s, cover: event.target.value as Settings['cover'] }))
                }
              >
                {covers.map((cover) => (
                  <option
                    key={cover.id}
                    value={cover.id}
                    disabled={!coverAvailable(cover.id, meta)}
                  >
                    {cover.label}
                    {coverAvailable(cover.id, meta)
                      ? ''
                      : `（完成${routeLabels[coverRoute(cover.id)!]}路線後解鎖）`}
                  </option>
                ))}
              </select>
              <p className="muted">
                完成星星、高塔或戰車路線的結局後，可解鎖該路線的兩款封面。僅更換首頁外觀，不影響劇情選擇。
              </p>
              {(
                [
                  ['speed', '逐字間隔（0 為立即顯示）', 0, 100, 1, 'ms'],
                  ['fontSize', '字型大小', 16, 32, 1, 'px'],
                  ['bgm', '配樂音量', 0, 1, 0.05, ''],
                  ['sfx', '音效音量', 0, 1, 0.05, ''],
                  ['autoDelay', '自動閱讀等待', 500, 10000, 100, 'ms'],
                ] as const
              ).map(([k, label, min, max, step, unit]) => (
                <label key={k}>
                  {label}
                  <output>
                    {settings[k].toFixed(k === 'bgm' || k === 'sfx' ? 2 : 0)}
                    {unit}
                  </output>
                  <input
                    aria-label={label}
                    type="range"
                    min={min}
                    max={max}
                    step={step}
                    value={settings[k]}
                    onChange={(e) => setSettings((s) => ({ ...s, [k]: Number(e.target.value) }))}
                  />
                </label>
              ))}
              <p>聲音須先按「開啟聲音」。自動播放在選項前停下；已讀跳過遇到新段落會停止。</p>
              <button onClick={() => setSettings(defaults)}>恢復預設設定</button>
            </div>
          )}
          {panel === 'restart' && (
            <>
              <p>開始新的遊戲？目前的自動存檔會先備份，手動存檔與收藏會保留。</p>
              <button
                className="primary"
                disabled={directoryBusy}
                onClick={() => void startNewGame()}
              >
                確認開始
              </button>
            </>
          )}
        </Modal>
      )}
      {pending && (
        <Modal
          title="確認存檔遷移"
          role="alertdialog"
          close={() => setPending(null)}
          statusBar={hud}
        >
          <div className="migration-notices">
            {message && (
              <p className="panel-message" role="status">
                {message}
              </p>
            )}
            {pending.notices.map((n, i) => (
              <p key={i}>{n}</p>
            ))}
            <button
              className="primary"
              onClick={() => {
                void (async () => {
                  if (pending.original) await backupSave(pending.original);
                  applyLoaded(pending.state);
                  await refreshSaves();
                })().catch(() => notify('未能保存原始備份，尚未替換目前進度。可取消後重試。'));
              }}
            >
              確認並載入
            </button>
            <button onClick={() => setPending(null)}>取消</button>
          </div>
        </Modal>
      )}
      {invitation && !panel && !pending && !settlement && (
        <Modal title="角色邀請" close={() => handleInvitation(false)} statusBar={hud}>
          <p>{story.manifest.randomActs?.find((e) => e.id === invitation.id)?.title}</p>
          <p>有一件額外的委託等著你。接受後將在本章內完成，再返回目前的主線。</p>
          <div className="dialog-actions">
            <button className="primary" onClick={() => handleInvitation(true)}>
              接受邀請
            </button>
            <button onClick={() => handleInvitation(false)}>稍後再說</button>
          </div>
        </Modal>
      )}
      {settlement && (
        <Modal
          title={settlement.title}
          role="alertdialog"
          close={() => setSettlement(null)}
          statusBar={hud}
        >
          <div className={`settlement-notice settlement-${settlement.severity.toLowerCase()}`}>
            <span className="settlement-label">
              {settlement.phase === 'CHAPTER_END' ? '章末狀態與下章預告' : '實際章初扣點'}
            </span>
            {settlement.lines.map((line, i) => (
              <p key={i}>{line}</p>
            ))}
            <button className="primary" onClick={() => setSettlement(null)}>
              確認結算資訊
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
