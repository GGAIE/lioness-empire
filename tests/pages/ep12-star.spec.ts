import { expect, test, type Page } from '@playwright/test';
import {
  continueChapter,
  initialState,
  markRead,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import { loadReaderContent } from '../../scripts/load-content';
import { importPlayerState } from '../helpers/import-player-state';

async function showFullLines(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
}

test('a prior Star save enters S03 at the F/A/T tie and awards II after the final fade', async ({
  page,
}) => {
  const story = await loadReaderContent();
  await showFullLines(page);
  const prior = initialState(story);
  prior.contentVersion = '0.48.0-ep12-tower.reader-v1';
  prior.tarotRoute = prior.campaign!.tarotRoute = 'STAR';
  prior.politicalRoute = prior.campaign!.politicalRoute = 'SACRED';
  Object.assign(prior.clear, { finley: 0, alinda: 0, tamara: 0 });
  Object.assign(prior.campaign!, { chapter: 'EP11', act: 5, politicalPoints: 45, unrest: 90 });
  prior.currentSceneId = 'EP11_STAR_ACT05_SC05';
  prior.currentSegmentIndex = visibleSegments(story, prior).length - 1;

  const cg = page.getByTestId('scene-cg');
  const frame = page.locator('.game-frame');
  const ending = page.getByRole('region', { name: '結局', exact: true });
  await importPlayerState(page, prior);
  await page.getByRole('button', { name: '確認結算資訊', exact: true }).click();
  await page.getByRole('button', { name: '進入尾聲 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP12_STAR_S03_ACT01_SC01');
  await expect(cg).toHaveAttribute('src', /EP12_STAR_S03_CG01\.webp$/);
  await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
  await expect(ending).toHaveCount(0);

  await page.goto('/');
  const saved = continueChapter(story, prior);
  saved.contentVersion = story.manifest.version;
  saved.currentSceneId = 'EP12_STAR_S03_ACT01_SC04';
  saved.currentSegmentIndex = visibleSegments(story, saved).length - 2;
  await importPlayerState(page, saved);
  await expect(cg).toHaveAttribute('src', /EP12_STAR_S03_CG10\.webp$/);
  await expect(ending).toHaveCount(0);
  await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(cg).toHaveCount(0);
  await expect(ending).toContainText('II · 女祭司');
  await page.getByRole('button', { name: '返回主畫面 →', exact: true }).click();
  await page
    .getByRole('navigation', { name: '主選單' })
    .getByRole('button', { name: '結局', exact: true })
    .click();
  await expect(page.locator('[data-ending-id="S03"]')).toHaveAttribute('data-unlocked', 'true');
  await expect(page.locator('[data-ending-id="S02"]')).toHaveAttribute('data-unlocked', 'false');
  await expect(page.locator('[data-ending-id="S04"]')).toHaveAttribute('data-unlocked', 'false');
});

test('free reading lists nine Star epilogues and shows Eli on his own route', async ({ page }) => {
  const story = await loadReaderContent();
  await showFullLines(page);
  const directory = page.getByRole('button', { name: '章節目錄', exact: true });
  const preview = page.getByText('第十二章 · 星星線尾聲試閱', { exact: true });
  await directory.click();
  await expect(preview).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await directory.click();
  await preview.click();
  for (const title of [
    '被供奉的人',
    '諸侯之王',
    '最後的聖母',
    '遺落的王冠',
    '必要之惡',
    '安度因女王',
    '母獅的時代',
    '獅王編年史',
    '神所遺棄之人',
  ])
    await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible();
  await page.getByRole('button', { name: '遺落的王冠', exact: true }).click();
  const scene = story.scenes.EP12_STAR_S04_ACT01_SC01;
  await expect(page.getByTestId('scene-cg')).toHaveAttribute('src', /EP12_STAR_S04_CG01\.webp$/);
  const speaker = scene.segments.findIndex((line) => line.speaker === 'ELI_SCHAT_IMMANUEL');
  expect(speaker).toBeGreaterThanOrEqual(0);
  for (let i = 0; i < speaker; i++)
    await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(
    page.getByRole('region', { name: '視覺小說閱讀器' }).getByText('艾利', { exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.locator('[data-ending-id="S04"]')).toHaveAttribute('data-unlocked', 'false');
});

test('prior Star chapter-end saves open S05 through S09 with the matching cards and CGs', async ({
  page,
}) => {
  test.setTimeout(90_000);
  const story = await loadReaderContent();
  await showFullLines(page);
  const cg = page.getByTestId('scene-cg');
  const frame = page.locator('.game-frame');
  const ending = page.getByRole('region', { name: '結局', exact: true });
  const cases = [
    {
      id: 'S05',
      ps: 44,
      clear: { finley: 8, shalia: 1, alinda: 1, tamara: 1 },
      card: 'XVII · 星星',
    },
    { id: 'S06', ps: 46, clear: { finley: 3, shalia: 3, alinda: 1, tamara: 3 }, card: 'IV · 皇帝' },
    {
      id: 'S07',
      ps: 46,
      clear: { finley: 3, shalia: 3, alinda: 2, tamara: 3 },
      card: 'XIX · 太陽',
    },
    {
      id: 'S08',
      ps: 100,
      unrest: 50,
      clear: { finley: 10, shalia: 3, alinda: 7, tamara: 3 },
      card: 'XI · 正義',
    },
    {
      id: 'S09',
      ps: 44,
      unrest: 91,
      clear: { finley: 8, shalia: 3, alinda: 0, tamara: 0 },
      card: 'IX · 隱者',
    },
  ];

  for (const entry of cases) {
    await page.goto('/');
    const state = initialState(story);
    state.tarotRoute = state.campaign!.tarotRoute = 'STAR';
    state.politicalRoute = state.campaign!.politicalRoute = 'SACRED';
    state.clear = entry.clear;
    Object.assign(state.campaign!, {
      chapter: 'EP11',
      act: 5,
      politicalPoints: entry.ps,
      unrest: entry.unrest ?? 90,
    });
    state.currentSceneId = 'EP11_STAR_ACT05_SC05';
    state.currentSegmentIndex = visibleSegments(story, state).length - 1;
    const old = { ...markRead(story, state), contentVersion: '0.50.0-ep12-star.reader-v1' };
    await importPlayerState(page, old);
    await page.getByRole('button', { name: '確認結算資訊', exact: true }).click();
    await page.getByRole('button', { name: '進入尾聲 →', exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', 'EP12_STAR_' + entry.id + '_ACT01_SC01');
    await expect(cg).toHaveAttribute('src', new RegExp('EP12_STAR_' + entry.id + '_CG01\\.webp$'));
    await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
    await expect(ending).toHaveCount(0);

    await page.goto('/');
    const mid = continueChapter(story, old);
    mid.contentVersion = story.manifest.version;
    mid.currentSceneId = 'EP12_STAR_' + entry.id + '_ACT01_SC04';
    mid.currentSegmentIndex = visibleSegments(story, mid).length - 2;
    await importPlayerState(page, mid);
    await expect(cg).toHaveAttribute('src', new RegExp('EP12_STAR_' + entry.id + '_CG10\\.webp$'));
    await expect(ending).toHaveCount(0);
    await page.getByRole('button', { name: '推進對話', exact: true }).click();
    await expect(cg).toHaveCount(0);
    await expect(ending).toContainText(entry.card);
    await page.getByRole('button', { name: '返回主畫面 →', exact: true }).click();
    await expect(page.getByRole('navigation', { name: '主選單' })).toBeVisible();
  }

  await page
    .getByRole('navigation', { name: '主選單' })
    .getByRole('button', { name: '結局', exact: true })
    .click();
  for (const { id } of cases)
    await expect(page.locator('[data-ending-id="' + id + '"]')).toHaveAttribute(
      'data-unlocked',
      'true'
    );
  await expect(page.locator('[data-ending-id="T01"]')).toHaveAttribute('data-unlocked', 'false');
});
