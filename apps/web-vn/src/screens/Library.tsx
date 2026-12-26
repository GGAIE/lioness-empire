import { useMemo, useState } from 'react';
import { galleryEntries, galleryActTitle, type GalleryRoute } from '../engine/gallery';
import type { Story } from '../../../../packages/narrative-core/schema';
import type { Meta } from '../storage/saves';
import { assetUrl } from '../engine/load';
import {
  readingRouteLabel,
  tarotRouteForReading,
  usesTarotRouteNames,
} from '../../../../packages/narrative-core/directory';
import { TarotRouteBadge } from '../components/TarotRouteBadge';
import {
  endingCatalogV46,
  collectedEndingIdsV46,
  isEndingIdV46,
} from '../../../../packages/narrative-core/ending-v46';
export function Library({
  story,
  meta,
  mode,
}: {
  story: Story;
  meta: Meta;
  mode: 'gallery' | 'endings';
}) {
  const [chapter, setChapter] = useState('ALL');
  const [act, setAct] = useState('ALL');
  const [route, setRoute] = useState<GalleryRoute | 'ALL'>('ALL');
  const [collection, setCollection] = useState('ALL');
  const [page, setPage] = useState(0);
  const entries = useMemo(() => galleryEntries(story), [story]);
  const unlocked = new Set(meta.cg);
  const chapters = story.manifest.chapters.filter((ch) =>
    entries.some((e) => e.locations.some((l) => l.chapter === ch.id))
  );
  const acts = [
    ...new Set(
      entries.flatMap((e) => e.locations.filter((l) => l.chapter === chapter).map((l) => l.act))
    ),
  ].sort();
  const filtered = entries.filter(
    (e) =>
      e.locations.some(
        (l) =>
          (chapter === 'ALL' || l.chapter === chapter) &&
          (act === 'ALL' || l.act === act) &&
          (route === 'ALL' || l.route === route)
      ) &&
      (collection === 'ALL' || unlocked.has(e.asset.id) === (collection === 'UNLOCKED'))
  );
  const pageCount = Math.max(1, Math.ceil(filtered.length / 24));
  const currentPage = Math.min(page, pageCount - 1);
  const reset = () => {
    setChapter('ALL');
    setAct('ALL');
    setRoute('ALL');
    setCollection('ALL');
    setPage(0);
  };
  if (mode === 'endings') {
    const collected = new Set<string>(collectedEndingIdsV46(meta.endings));
    const historic = meta.endings.filter(
      (id) => !isEndingIdV46(id) && id !== 'ARCANA_13' && id !== 'ARCANA_06'
    );
    const quality: Record<string, string> = {
      EARLY_BAD: '提前壞結局',
      BAD: '壞結局',
      SPECIAL_NORMAL: '特殊普通結局',
      NORMAL: '普通結局',
      GOOD: '好結局',
      TRUE: '正史',
    };
    const routeName: Record<string, string> = {
      STAR: '星星線',
      CHARIOT: '戰車線',
      TOWER: '高塔線',
    };
    return (
      <div className="arcana-library">
        <div className="arcana-library-intro">
          <div>
            <span className="arcana-eyebrow">MAJOR ARCANA · 0–XXI</span>
            <h3>命運的二十二張牌</h3>
            <p>每一張正位牌，記錄一種真正抵達的歷史。結局須完成正式劇情後解鎖。</p>
          </div>
          <div className="arcana-count" role="status">
            <strong>{collected.size}</strong>
            <span> / 22 已收藏</span>
            <progress value={collected.size} max={22} aria-label="結局收藏進度" />
          </div>
        </div>
        <div className="ending-grid arcana-grid" aria-label="大阿爾克納結局圖鑑">
          {endingCatalogV46.map((e) => {
            const unlocked = collected.has(e.id);
            return (
              <article
                className={`ending arcana-card ${unlocked ? 'arcana-unlocked' : 'locked'}`}
                key={e.id}
                data-ending-id={e.id}
                data-arcana-number={e.arcana.number}
                data-unlocked={unlocked}
              >
                <div className="arcana-face">
                  <span className="arcana-roman">{e.arcana.roman}</span>
                  <div className="arcana-emblem" aria-hidden="true">
                    {unlocked ? '✦' : '◇'}
                  </div>
                  <span className="arcana-card-no">{String(e.arcana.number).padStart(2, '0')}</span>
                </div>
                <h4>{e.arcana.name_zh}</h4>
                <p className="arcana-en">{e.arcana.name_en}</p>
                <div className="arcana-outcome">
                  {unlocked ? (
                    <>
                      <h3>{e.title_zh}</h3>
                      <small>
                        {routeName[e.route]} · {quality[e.quality]}
                      </small>
                    </>
                  ) : (
                    <>
                      <h3>尚未解鎖</h3>
                      <small>正位 · 未收藏</small>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
        <p className="muted arcana-note">
          圖鑑框架已建立；正式獨立卡面及未完成的結局演出將隨後續劇情開放。政治點數耗盡不計入收藏。
        </p>
        {(historic.length > 0 ||
          meta.specialEndings?.includes('RETURN_TO_TITLE') ||
          meta.endings.includes('ARCANA_06')) && (
          <details className="arcana-archives">
            <summary>舊版本紀錄（不計入 22 張收藏）</summary>
            {historic.map((id) => (
              <p key={id}>{story.endings.find((r) => r.id === id)?.title ?? id}</p>
            ))}
            {meta.specialEndings?.includes('RETURN_TO_TITLE') && <p>回主畫面 · 歷史特殊紀錄</p>}
            {meta.endings.includes('ARCANA_06') && <p>被寫回條約 · 舊版政治點數耗盡紀錄</p>}
          </details>
        )}
      </div>
    );
  }
  return (
    <>
      <p className="muted">
        閱讀中欣賞過的插圖會收錄於此。收藏會隨你的旅程累積，並保留在不同存檔之間。
      </p>
      <div className="gallery-filters" role="group" aria-label="CG 分類選單">
        <label>
          章節
          <select
            aria-label="章節"
            value={chapter}
            onChange={(e) => {
              setChapter(e.target.value);
              setAct('ALL');
              setPage(0);
            }}
          >
            <option value="ALL">全部章節</option>
            {chapters.map((ch) => (
              <option key={ch.id} value={ch.id}>
                {ch.interludeAfter || ch.id === 'PROLOGUE' || ch.id === 'POLITICAL_EVENTS'
                  ? ch.title
                  : `${ch.id} · ${ch.title}${ch.subtitle ? ` · ${ch.subtitle}` : ''}`}
              </option>
            ))}
          </select>
        </label>
        <label>
          幕
          <select
            aria-label="幕"
            value={act}
            disabled={chapter === 'ALL'}
            onChange={(e) => {
              setAct(e.target.value);
              setPage(0);
            }}
          >
            <option value="ALL">全部幕</option>
            {acts.map((id) => (
              <option key={id} value={id}>
                {chapter === 'POLITICAL_EVENTS'
                  ? (story.manifest.politicalEvents?.find((event) => event.id === id)?.title ?? id)
                  : galleryActTitle(
                      chapter,
                      id,
                      route,
                      Object.values(story.scenes).some(
                        (s) => s.chapter === chapter && s.act === id && s.interlude
                      )
                    )}
              </option>
            ))}
          </select>
        </label>
        <label>
          路線
          <select
            aria-label="路線"
            value={route}
            onChange={(e) => {
              setRoute(e.target.value as GalleryRoute | 'ALL');
              setPage(0);
            }}
          >
            <option value="ALL">全部路線</option>
            <option value="COMMON">共同篇章</option>
            <option value="SACRED">
              {readingRouteLabel('SACRED', chapter === 'ALL' ? undefined : chapter)}
            </option>
            <option value="WORLD">
              {readingRouteLabel('WORLD', chapter === 'ALL' ? undefined : chapter)}
            </option>
            <option value="TOWER">
              {readingRouteLabel('TOWER', chapter === 'ALL' ? undefined : chapter)}
            </option>
          </select>
        </label>
        <label>
          收藏狀態
          <select
            aria-label="收藏狀態"
            value={collection}
            onChange={(e) => {
              setCollection(e.target.value);
              setPage(0);
            }}
          >
            <option value="ALL">全部圖片</option>
            <option value="UNLOCKED">已解鎖</option>
            <option value="LOCKED">未解鎖</option>
          </select>
        </label>
        <button onClick={reset}>重設分類</button>
      </div>
      <p className="muted" role="status">
        共 {filtered.length} 張 · 已解鎖 {filtered.filter((e) => unlocked.has(e.asset.id)).length}{' '}
        張
      </p>
      {filtered.length === 0 && <p className="gallery-empty">此分類目前沒有符合條件的 CG。</p>}
      <div className="gallery-grid">
        {filtered.slice(currentPage * 24, (currentPage + 1) * 24).map(({ asset: a, locations }) => (
          <article key={a.id}>
            {unlocked.has(a.id) ? (
              <a href={assetUrl(a.src)} target="_blank" rel="noreferrer">
                <img src={assetUrl(a.src)} alt={a.label} loading="lazy" />
              </a>
            ) : (
              <div className="locked-image">
                ◇<span>尚未解鎖</span>
              </div>
            )}
            <h3>{unlocked.has(a.id) ? a.label : '未知的場景'}</h3>
            {Array.from(
              new Set(
                locations
                  .filter(
                    (l) =>
                      usesTarotRouteNames(l.chapter) &&
                      l.route !== 'COMMON' &&
                      (chapter === 'ALL' || l.chapter === chapter) &&
                      (act === 'ALL' || l.act === act) &&
                      (route === 'ALL' || l.route === route)
                  )
                  .map((l) => (l.route === 'COMMON' ? undefined : tarotRouteForReading(l.route)))
              )
            ).map((tarot) => tarot && <TarotRouteBadge key={tarot} route={tarot} />)}
          </article>
        ))}
      </div>
      {pageCount > 1 && (
        <nav className="gallery-pagination" aria-label="CG 分頁">
          <button disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}>
            上一頁
          </button>
          <span aria-live="polite">
            第 {currentPage + 1} / {pageCount} 頁
          </span>
          <button disabled={currentPage === pageCount - 1} onClick={() => setPage(currentPage + 1)}>
            下一頁
          </button>
        </nav>
      )}
    </>
  );
}
