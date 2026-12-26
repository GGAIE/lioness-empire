import { useState } from 'react';
import type { GameState, Story } from '../../../../packages/narrative-core/schema';
import {
  chapterDirectory,
  navigableScenes,
  readingRouteLabel,
  usesTarotRouteNames,
  tarotRouteForReading,
  tarotRouteLabels,
  sceneTarotRoute,
  type ReadingRoute,
  type ReadingSession,
} from '../../../../packages/narrative-core/directory';
import { epiloguePreviews } from '../../../../packages/narrative-core/ending-v46';
import type { Meta } from '../storage/saves';
import { TarotRouteBadge } from '../components/TarotRouteBadge';

const ep11ChariotTones = {
  GOOD: '好方向',
  NORMAL: '普通方向',
  BAD: '壞方向',
  UNREST: '動亂方向',
} as const;

export function ChapterDirectory({
  story,
  meta,
  state,
  started,
  busy,
  unlocked,
  readingSession,
  readingStates,
  onExitReading,
  onRead,
  onRandomPreview,
  onPoliticalPreview,
  onTowerPreview,
  onAct03Preview,
  onAct04Preview,
  onAct05Preview,
  onEp11TowerPreview,
  onEp11ChariotPreview,
  onEpiloguePreview,
}: {
  story: Story;
  meta: Meta;
  state: GameState;
  started: boolean;
  busy: boolean;
  unlocked: boolean;
  readingSession?: ReadingSession;
  readingStates: Record<ReadingSession, GameState>;
  onExitReading: () => void;
  onRead: (id: string, current: boolean, route?: ReadingRoute) => void;
  onRandomPreview?: (id: string) => void;
  onPoliticalPreview?: (id: string) => void;
  onEp11TowerPreview?: (
    branch: 'A' | 'B' | 'C' | 'D',
    origin: 'SACRED' | 'WORLD',
    shaliaIntercepted?: boolean
  ) => void;
  onEp11ChariotPreview?: (tone: keyof typeof ep11ChariotTones) => void;
  onEpiloguePreview?: (id: string) => void;
  onTowerPreview?: (branch: 'A' | 'B' | 'C') => void;
  onAct03Preview?: (branch: 'STAR_SEAL' | 'STAR_NO_SEAL' | 'TOWER_A' | 'TOWER_B') => void;
  onAct04Preview?: (
    branch:
      | 'CHARIOT'
      | 'STAR_AUTO'
      | 'STAR_JOINT'
      | 'TOWER_A_HIGH'
      | 'TOWER_A_LOW'
      | 'TOWER_B_SACRED'
      | 'TOWER_B_WORLD'
  ) => void;
  onAct05Preview?: (
    branch:
      | 'CHARIOT'
      | 'STAR_SHALIA'
      | 'STAR_TAMARA'
      | 'TOWER_A_HIGH'
      | 'TOWER_A_LOW'
      | 'TOWER_B_SACRED'
      | 'TOWER_B_WORLD'
  ) => void;
}) {
  const [filter, setFilter] = useState<ReadingRoute | 'CURRENT'>();
  const route = unlocked && filter !== 'CURRENT' ? filter : undefined;
  const showAllRoutes = unlocked && !filter;
  const readingRoute = readingSession === 'SHARED' ? undefined : readingSession;
  const currentState = readingSession ? readingStates[readingSession] : state;
  const current = started ? story.scenes[currentState.currentSceneId] : undefined;
  const view = route ? readingStates[route] : readingSession === 'SHARED' ? currentState : state;
  const chapters = chapterDirectory(story, [...meta.read, ...view.readSegments], view, route);
  const available = navigableScenes(story, view, unlocked, route);
  const epilogues = unlocked ? epiloguePreviews(story) : [];
  const routeViews = showAllRoutes
    ? (['SACRED', 'WORLD', 'TOWER'] as const).map((worldline) => {
        const saved = readingStates[worldline];
        return {
          route: worldline,
          chapters: chapterDirectory(
            story,
            [...meta.read, ...saved.readSegments],
            saved,
            worldline
          ),
          available: navigableScenes(story, saved, true, worldline),
        };
      })
    : [];
  const [expanded, setExpanded] = useState(
    () => new Set(current ? [current.chapter, `${current.chapter}:${current.act}`] : [])
  );
  const toggle = (id: string, open: boolean) =>
    setExpanded((s) => {
      if (s.has(id) === open) return s;
      const n = new Set(s);
      if (open) n.add(id);
      else n.delete(id);
      return n;
    });
  return (
    <div className="chapter-directory">
      <div className="directory-intro">
        <div>
          <span>STORY CONTENTS</span>
          <p>
            {unlocked
              ? '直接點選要讀的小節。各路線獨立保留本次閱讀進度。'
              : '依章節、幕與小節閱讀。切換前會保存目前進度，已選路線保持不變。'}
          </p>
        </div>
        <div className="directory-tools">
          <button
            onClick={() =>
              setExpanded(
                new Set(chapters.flatMap((c) => [c.id, ...c.acts.map((a) => `${c.id}:${a.id}`)]))
              )
            }
          >
            展開全部
          </button>
          <button onClick={() => setExpanded(new Set())}>收合全部</button>
        </div>
      </div>
      {unlocked && (
        <div className="directory-worldline">
          <label>
            自由閱讀路線
            <select
              disabled={busy}
              value={filter ?? ''}
              onChange={(event) => {
                const value = event.target.value;
                setFilter(
                  value === 'SACRED' ||
                    value === 'WORLD' ||
                    value === 'TOWER' ||
                    value === 'CURRENT'
                    ? value
                    : undefined
                );
              }}
            >
              <option value="">所有路線</option>
              {!readingSession && <option value="CURRENT">目前進度</option>}
              <option value="SACRED">{readingRouteLabel('SACRED')}</option>
              <option value="WORLD">{readingRouteLabel('WORLD')}</option>
              <option value="TOWER">{readingRouteLabel('TOWER')}</option>
            </select>
          </label>
          {readingSession && (
            <button disabled={busy} onClick={onExitReading}>
              回到原進度
            </button>
          )}
        </div>
      )}
      {unlocked && story.scenes.EP10_TOWER_ACT02_A_SC01 && (
        <details className="directory-chapter">
          <summary>高塔線第二幕 · 分歧試閱</summary>
          <p className="muted">獨立試閱三種歷史條件，不修改正式存檔。</p>
          <button onClick={() => onTowerPreview?.('A')}>莎莉雅前情</button>
          <button onClick={() => onTowerPreview?.('B')}>芬利前情</button>
          <button onClick={() => onTowerPreview?.('C')}>無攔截者</button>
        </details>
      )}
      {unlocked && story.scenes.EP10_STAR_ACT03_SC01 && (
        <details className="directory-chapter">
          <summary>第十章第三幕 · 分歧試閱</summary>
          <p className="muted">以獨立歷史條件從第三幕開頭試閱，不影響正式存檔。</p>
          <button onClick={() => onAct03Preview?.('STAR_SEAL')}>星星線 · 已持秘書印</button>
          <button onClick={() => onAct03Preview?.('STAR_NO_SEAL')}>星星線 · 尚無秘書印</button>
          <button onClick={() => onAct03Preview?.('TOWER_A')}>高塔線 · 艾琳達 CLEAR 5</button>
          <button onClick={() => onAct03Preview?.('TOWER_B')}>高塔線 · 艾琳達 CLEAR 4</button>
        </details>
      )}
      {unlocked && story.scenes.EP10_TOWER_ACT04_A_SC01 && (
        <details className="directory-chapter">
          <summary>第十章第四幕 · 分歧試閱</summary>
          <p className="muted">獨立試閱，不改正式存檔；戰車試閱備有 120 點政治資源。</p>
          <button onClick={() => onAct04Preview?.('CHARIOT')}>戰車線 · 三項談判</button>
          <button onClick={() => onAct04Preview?.('STAR_AUTO')}>星星線 · 已持秘書印</button>
          <button onClick={() => onAct04Preview?.('STAR_JOINT')}>星星線 · 共同協調成功</button>
          <button onClick={() => onAct04Preview?.('TOWER_A_HIGH')}>
            高塔線 · 飛船前往卡巴剛得
          </button>
          <button onClick={() => onAct04Preview?.('TOWER_A_LOW')}>
            高塔線 · 飛船前往卡拉丁・德羅格
          </button>
          <button onClick={() => onAct04Preview?.('TOWER_B_SACRED')}>
            高塔線 · 奧特丹／艾莉西亞
          </button>
          <button onClick={() => onAct04Preview?.('TOWER_B_WORLD')}>高塔線 · 奧特丹／艾拉</button>
        </details>
      )}
      {unlocked && story.scenes.EP10_CHARIOT_ACT05_SC01 && (
        <details className="directory-chapter">
          <summary>第十章第五幕 · 分歧試閱</summary>
          <p className="muted">獨立歷史條件試閱，不變更正式存檔與結算。</p>
          <button onClick={() => onAct05Preview?.('CHARIOT')}>戰車線 · 公開支持</button>
          <button onClick={() => onAct05Preview?.('STAR_SHALIA')}>星星線 · 莎莉雅聯絡</button>
          <button onClick={() => onAct05Preview?.('STAR_TAMARA')}>星星線 · 塔瑪拉聯絡</button>
          <button onClick={() => onAct05Preview?.('TOWER_A_HIGH')}>高塔線 · 飛船／卡巴剛得</button>
          <button onClick={() => onAct05Preview?.('TOWER_A_LOW')}>
            高塔線 · 飛船／卡拉丁・德羅格
          </button>
          <button onClick={() => onAct05Preview?.('TOWER_B_SACRED')}>
            高塔線 · 藏身處／艾莉西亞
          </button>
          <button onClick={() => onAct05Preview?.('TOWER_B_WORLD')}>高塔線 · 藏身處／艾拉</button>
        </details>
      )}
      {unlocked && story.scenes.EP11_CHARIOT_ACT03_SC01 && (
        <details className="directory-chapter">
          <summary>第十一章第三幕 · 戰車線加冕試閱</summary>
          {Object.entries(ep11ChariotTones).map(([tone, label]) => (
            <button
              key={tone}
              onClick={() => onEp11ChariotPreview?.(tone as keyof typeof ep11ChariotTones)}
            >
              {label}
            </button>
          ))}
        </details>
      )}
      {unlocked && story.scenes.EP11_TOWER_A_ACT01_SC01 && (
        <details className="directory-chapter">
          <summary>第十一章第一幕 · 高塔線試閱</summary>
          <button onClick={() => onEp11TowerPreview?.('A', 'SACRED')}>奧特丹／艾莉西亞</button>
          <button onClick={() => onEp11TowerPreview?.('A', 'WORLD')}>奧特丹／艾拉</button>
          <button onClick={() => onEp11TowerPreview?.('B', 'SACRED')}>卡巴剛得</button>
          {story.scenes.EP11_TOWER_B_ACT02_SC01 && (
            <button onClick={() => onEp11TowerPreview?.('B', 'SACRED', false)}>
              卡巴剛得／莎莉雅未攔截
            </button>
          )}
          <button onClick={() => onEp11TowerPreview?.('C', 'SACRED')}>卡拉丁・德羅格</button>
          <button onClick={() => onEp11TowerPreview?.('D', 'SACRED')}>啡爾斯敦</button>
        </details>
      )}
      {(['TOWER', 'STAR', 'CHARIOT'] as const).map((route) => {
        const endings = epilogues.filter((ending) => ending.route === route);
        if (!endings.length) return null;
        return (
          <details className="directory-chapter" key={route}>
            <summary>第十二章 · {tarotRouteLabels[route]}尾聲試閱</summary>
            <p className="muted">結局收藏由正式流程解鎖。</p>
            {endings.map((ending) => (
              <button key={ending.id} onClick={() => onEpiloguePreview?.(ending.id)}>
                {ending.title}
                {route === 'CHARIOT' && !story.scenes[ending.entry].cg ? ' · 文字試閱' : ''}
              </button>
            ))}
          </details>
        );
      })}
      {unlocked && !!story.manifest.politicalEvents?.length && (
        <details className="directory-chapter">
          <summary>隨機政治事件 · 試閱</summary>
          {(['COMMON', 'WORLD', 'SACRED'] as const).map((route) => (
            <details key={route}>
              <summary>{{ COMMON: '共通', WORLD: '世界線', SACRED: '神聖線' }[route]}</summary>
              {story.manifest
                .politicalEvents!.filter((event) => event.route === route)
                .map((event) => (
                  <button key={event.id} onClick={() => onPoliticalPreview?.(event.id)}>
                    {event.title}
                  </button>
                ))}
            </details>
          ))}
        </details>
      )}
      {unlocked && story.manifest.randomActs?.length ? (
        <details className="directory-chapter">
          <summary>角色隨機事件 · 試閱</summary>
          <p className="muted">只在獨立試閱進度中播放，不增加正式存檔的 CLEAR。</p>
          {story.manifest.randomActs.map((event) => (
            <button key={event.id} onClick={() => onRandomPreview?.(event.id)}>
              {event.title}
            </button>
          ))}
        </details>
      ) : null}
      {chapters.map((chapter) => {
        const tarotChapter = usesTarotRouteNames(chapter.id);
        const chapterTarot =
          !tarotChapter || showAllRoutes
            ? undefined
            : route
              ? tarotRouteForReading(route)
              : view.tarotRoute !== 'NONE'
                ? view.tarotRoute
                : current?.chapter === chapter.id
                  ? sceneTarotRoute(current)
                  : undefined;
        const acts = chapter.acts.map((act) => {
          const variants = routeViews.flatMap((item) => {
            const alternate = item.chapters
              .find((c) => c.id === chapter.id)
              ?.acts.find((a) => a.id === act.id);
            return alternate?.sections.length
              ? [{ act: alternate, route: item.route, available: item.available }]
              : [];
          });
          return { ...act, groups: variants.length ? variants : [{ act, route, available }] };
        });
        const listedTarotRoutes =
          tarotChapter && showAllRoutes
            ? (['TOWER', 'WORLD', 'SACRED'] as const)
                .filter((r) =>
                  acts.some((act) =>
                    act.groups.some((group) => group.route === r && group.act.sections.length)
                  )
                )
                .map(tarotRouteForReading)
            : [];
        const sections = acts.flatMap((act) => act.groups.flatMap((group) => group.act.sections));
        const authored = acts.filter((act) =>
          act.groups.some((group) => group.act.sections.length)
        ).length;
        const count = sections.filter((s) => s.read).length;
        return (
          <article className="directory-chapter" key={chapter.id} data-chapter-id={chapter.id}>
            <details
              open={expanded.has(chapter.id)}
              onToggle={(e) => toggle(chapter.id, e.currentTarget.open)}
            >
              <summary>
                <span className="directory-number">{chapter.number}</span>
                <div>
                  <h3>{chapter.title}</h3>
                  {chapterTarot && <TarotRouteBadge route={chapterTarot} />}
                  {listedTarotRoutes.length > 0 && (
                    <div className="directory-tarot-routes">
                      {listedTarotRoutes.map((tarot) => (
                        <TarotRouteBadge key={tarot} route={tarot} />
                      ))}
                    </div>
                  )}
                  {chapter.subtitle && <p className="chapter-subtitle">{chapter.subtitle}</p>}
                  <p>
                    {sections.length
                      ? `已提供 ${authored} / ${chapter.acts.length} 幕 · 已讀 ${count} / ${sections.length} 節${authored < chapter.acts.length ? ' · 後續待續' : ''}`
                      : '尚未開放'}
                  </p>
                </div>
                {current?.chapter === chapter.id && (
                  <span className="directory-tag current">閱讀中</span>
                )}
                <span className="directory-chevron" aria-hidden="true">
                  ⌄
                </span>
              </summary>
              <div className="directory-acts">
                {acts.map((act) => {
                  const grouped = showAllRoutes && act.groups.some((group) => group.route);
                  const entries = act.groups.flatMap((group) => group.act.sections);
                  const actKey = `${chapter.id}:${act.id}`;
                  return (
                    <details
                      className="directory-act"
                      key={act.id}
                      open={expanded.has(actKey)}
                      onToggle={(e) => {
                        e.stopPropagation();
                        toggle(actKey, e.currentTarget.open);
                      }}
                    >
                      <summary>
                        <div>
                          <h4>{grouped ? act.label : act.label + ' · ' + act.title}</h4>
                          {!grouped && chapterTarot && <TarotRouteBadge route={chapterTarot} />}
                          <p>
                            {entries.length
                              ? `${entries.length} 節 · 已讀 ${entries.filter((s) => s.read).length} 節`
                              : '尚未開放'}
                          </p>
                        </div>
                        <span className="directory-chevron" aria-hidden="true">
                          ⌄
                        </span>
                      </summary>
                      {entries.length ? (
                        act.groups.map((group) => (
                          <div
                            key={group.route ?? 'current'}
                            className={grouped ? 'directory-route-group' : undefined}
                          >
                            {grouped && group.route && (
                              <div className="directory-route-heading">
                                <h5>
                                  {tarotChapter ? (
                                    <TarotRouteBadge route={tarotRouteForReading(group.route)} />
                                  ) : (
                                    readingRouteLabel(group.route, chapter.id)
                                  )}{' '}
                                  · {group.act.title}
                                </h5>
                              </div>
                            )}
                            <ol className="directory-sections">
                              {group.act.sections.map((section) => {
                                const isCurrent =
                                  !!current &&
                                  group.route === readingRoute &&
                                  section.sceneIds.includes(current.id);
                                const unlocked = group.available.has(section.id);
                                return (
                                  <li key={section.id}>
                                    <button
                                      className={isCurrent ? 'is-current' : ''}
                                      disabled={busy || !unlocked}
                                      onClick={() => onRead(section.id, isCurrent, group.route)}
                                    >
                                      <span className="directory-section-number">
                                        {String(section.number).padStart(2, '0')}
                                      </span>
                                      <span className="directory-section-title">
                                        {section.title}
                                        {section.scriptureReference && (
                                          <small className="scripture-reference">
                                            {section.scriptureReference}
                                          </small>
                                        )}
                                        <small>
                                          {isCurrent
                                            ? '閱讀中'
                                            : section.read
                                              ? '已讀'
                                              : unlocked
                                                ? '尚未閱讀'
                                                : '請先完成前面的選擇'}
                                        </small>
                                      </span>
                                      <span className="directory-read-action">
                                        {isCurrent ? '繼續本節' : section.read ? '重讀' : '閱讀'}{' '}
                                        <span aria-hidden="true">→</span>
                                      </span>
                                    </button>
                                  </li>
                                );
                              })}
                            </ol>
                          </div>
                        ))
                      ) : (
                        <p className="directory-pending">後續故事，敬請期待。</p>
                      )}
                    </details>
                  );
                })}
              </div>
            </details>
          </article>
        );
      })}
    </div>
  );
}
