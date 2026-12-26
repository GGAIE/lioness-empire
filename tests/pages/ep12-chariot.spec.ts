import { expect, test } from '@playwright/test';
import {
  continueChapter,
  initialState,
  markRead,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import { loadReaderContent } from '../../scripts/load-content';
import { importPlayerState } from '../helpers/import-player-state';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
});

test('an older Chariot save opens its illustrated ending and grants only the matching card', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const story = await loadReaderContent();
  const state = initialState(story);
  state.contentVersion = '0.51.0-ep12-star.reader-v1';
  state.tarotRoute = state.campaign!.tarotRoute = 'CHARIOT';
  state.politicalRoute = state.campaign!.politicalRoute = 'WORLD';
  state.currentSceneId = 'EP11_CHARIOT_ACT05_SC06';
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  Object.assign(state.campaign!, { chapter: 'EP11', act: 5, politicalPoints: 55, unrest: 90 });
  Object.assign(state.clear, { alinda: 1, finley: 1, shalia: 1, tamara: 0 });
  await importPlayerState(page, state);
  await page.getByRole('button', { name: '確認結算資訊', exact: true }).click();
  await page.getByRole('button', { name: '進入尾聲 →', exact: true }).click();

  const cg = page.getByTestId('scene-cg');
  const advance = page.getByRole('button', { name: '推進對話', exact: true });
  const ending = page.getByRole('region', { name: '結局', exact: true });
  const reader = page.getByRole('region', { name: '視覺小說閱讀器' });
  for (let number = 1; number <= 4; number++) {
    const id = 'EP12_CHARIOT_C03_ACT01_SC0' + number;
    const scene = story.scenes[id];
    await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', id);
    for (const [index, segment] of scene.segments.entries()) {
      await expect(page.getByTestId('dialogue-text')).toHaveText(segment.text);
      if (segment.cg) {
        await expect(cg).toHaveAttribute('src', new RegExp(segment.cg + String.raw`\.webp$`));
        await expect
          .poll(() => cg.evaluate((image: HTMLImageElement) => image.naturalWidth))
          .toBe(1920);
      }
      if (segment.speaker === 'EP12_CHARIOT_CLERK')
        await expect(reader.getByText('文官', { exact: true })).toBeVisible();
      if (scene.kind === 'end' && index === scene.segments.length - 1) break;
      await expect(ending).toHaveCount(0);
      await advance.click();
    }
  }
  await expect(ending).toContainText('XII · 吊人');
  await page.getByRole('button', { name: '返回主畫面 →', exact: true }).click();
  await page
    .getByRole('navigation', { name: '主選單' })
    .getByRole('button', { name: '結局', exact: true })
    .click();
  await expect(page.locator('[data-ending-id="C03"]')).toHaveAttribute('data-unlocked', 'true');
  await expect(page.locator('[data-ending-id="C02"]')).toHaveAttribute('data-unlocked', 'false');
  await expect(page.locator('[data-ending-id="S04"]')).toHaveAttribute('data-unlocked', 'false');
});

test('free reading lists all eight Chariot endings and shows restored illustrations', async ({
  page,
}) => {
  const story = await loadReaderContent();
  const preview = page.getByText('第十二章 · 戰車線尾聲試閱', { exact: true });
  const directory = page.getByRole('button', { name: '章節目錄', exact: true });
  await directory.click();
  await expect(preview).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await directory.click();
  await preview.click();
  await expect(page.locator('details').filter({ has: preview }).getByRole('button')).toHaveCount(8);
  await page.getByRole('button', { name: '地脈之恩', exact: true }).click();
  const entry = story.scenes.EP12_CHARIOT_C05_ACT01_SC01;
  await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', entry.id);
  await expect(page.getByTestId('dialogue-text')).toHaveText(entry.segments[0].text);
  const cg = page.getByTestId('scene-cg');
  const advance = page.getByRole('button', { name: '推進對話', exact: true });
  const reader = page.getByRole('region', { name: '視覺小說閱讀器' });
  await expect(cg).toHaveAttribute('src', /EP12_CHARIOT_C05_CG01\.webp$/);
  await advance.click();
  await expect(reader.getByText('文官', { exact: true })).toBeVisible();
  for (let index = 1; index < entry.segments.length; index++) await advance.click();
  await expect(page.locator('.game-frame')).toHaveAttribute(
    'data-scene-id',
    'EP12_CHARIOT_C05_ACT01_SC02'
  );
  await expect(cg).toHaveAttribute('src', /EP12_CHARIOT_C05_CG03\.webp$/);
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.locator('[data-ending-id="C05"]')).toHaveAttribute('data-unlocked', 'false');
});

test('a sealed Chariot save prioritizes unrest and collects C08 only after CG10', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const story = await loadReaderContent();
  const prior = initialState(story);
  prior.tarotRoute = prior.campaign!.tarotRoute = 'CHARIOT';
  prior.politicalRoute = prior.campaign!.politicalRoute = 'WORLD';
  prior.currentSceneId = 'EP11_CHARIOT_ACT05_SC06';
  prior.currentSegmentIndex = visibleSegments(story, prior).length - 1;
  Object.assign(prior.campaign!, { chapter: 'EP11', act: 5, politicalPoints: 44, unrest: 91 });
  Object.assign(prior.clear, { alinda: 0, finley: 0, shalia: 1, tamara: 0 });
  const sealed = { ...markRead(story, prior), contentVersion: '0.52.0-ep12-chariot.reader-v1' };
  await importPlayerState(page, sealed);
  await page.getByRole('button', { name: '確認結算資訊', exact: true }).click();
  await page.getByRole('button', { name: '進入尾聲 →', exact: true }).click();
  const cg = page.getByTestId('scene-cg');
  const ending = page.getByRole('region', { name: '結局', exact: true });
  await expect(page.locator('.game-frame')).toHaveAttribute(
    'data-scene-id',
    'EP12_CHARIOT_C08_ACT01_SC01'
  );
  await expect(cg).toHaveAttribute('src', /EP12_CHARIOT_C08_CG01\.webp$/);
  await expect(ending).toHaveCount(0);

  await page.goto('/');
  const last = continueChapter(story, sealed);
  last.contentVersion = story.manifest.version;
  last.currentSceneId = 'EP12_CHARIOT_C08_ACT01_SC04';
  const segments = visibleSegments(story, last);
  last.currentSegmentIndex = segments.length - 2;
  await importPlayerState(page, last);
  await expect(cg).toHaveAttribute('src', /EP12_CHARIOT_C08_CG10\.webp$/);
  await expect.poll(() => cg.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1920);
  await expect(ending).toHaveCount(0);
  await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(page.getByTestId('dialogue-text')).toHaveText(segments.at(-1)!.text);
  await expect(ending).toContainText('X · 命運之輪');
  await page.getByRole('button', { name: '返回主畫面 →', exact: true }).click();
  await page
    .getByRole('navigation', { name: '主選單' })
    .getByRole('button', { name: '結局', exact: true })
    .click();
  await expect(page.locator('[data-ending-id="C08"]')).toHaveAttribute('data-unlocked', 'true');
  await expect(page.locator('[data-ending-id="C04"]')).toHaveAttribute('data-unlocked', 'false');
});
