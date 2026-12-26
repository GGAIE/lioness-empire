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

test('resumes an old Tower ACT04 save and collects only the matching formal epilogue', async ({
  page,
}) => {
  const story = await loadReaderContent();
  await showFullLines(page);
  const state = initialState(story);
  state.contentVersion = '0.47.0-ep11-court-act05.reader-v1';
  state.politicalRoute = state.campaign!.politicalRoute = 'WORLD';
  state.tarotRoute = state.campaign!.tarotRoute = 'TOWER';
  Object.assign(state.campaign!, { chapter: 'EP11', act: 4, politicalPoints: 180, unrest: 92 });
  Object.assign(state.flags, {
    TOWER_SUBROUTE: 'OTTERDAM',
    TOWER_DELAY_SECURED: true,
    EP10_TOWER_ACT04_T_SNAPSHOT: 0,
    EP10_TOWER_ACT04_BRANCH: 'B',
    EP10_TOWER_ACT04_ESCAPE_METHOD: 'TELEPORT',
    EP10_TOWER_ACT04_OTTEDAN_ARRIVED: true,
    EP10_TOWER_ACT04_OTTEDAN_RECEIVER: 'ELLA',
    EP11_TOWER_A_PLAN: 'RESTORATION_COALITION',
  });
  state.currentSceneId = 'EP11_TOWER_A_ACT04_SC05';
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  await importPlayerState(page, state);
  await page.getByRole('button', { name: '進入第五幕 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP11_TOWER_A_ACT05_SC01');
  await expect(cg).toHaveAttribute('src', /EP11_TOWER_A_ACT05_SC01_CG01\.webp$/);
  await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);

  await page.goto('/');
  const fifth = continueChapter(story, state);
  fifth.currentSceneId = 'EP11_TOWER_A_ACT05_SC05';
  fifth.currentSegmentIndex = visibleSegments(story, fifth).length - 1;
  await importPlayerState(page, fifth);
  await page.getByRole('button', { name: '確認結算資訊', exact: true }).click();
  await page.getByRole('button', { name: '進入尾聲 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP12_TOWER_T03_ACT01_SC01');
  await expect(cg).toHaveAttribute('src', /EP12_TOWER_OTTERDAM_SHARED_CG01\.webp$/);
  await expect(page.getByRole('region', { name: '結局', exact: true })).toHaveCount(0);

  await page.goto('/');
  const epilogue = continueChapter(story, markRead(story, fifth));
  epilogue.currentSceneId = 'EP12_TOWER_T03_ACT01_SC04';
  epilogue.currentSegmentIndex = visibleSegments(story, epilogue).length - 2;
  await importPlayerState(page, epilogue);
  await expect(cg).toHaveAttribute('src', /EP12_TOWER_OTTERDAM_SHARED_CG10\.webp$/);
  await expect(page.getByRole('region', { name: '結局', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(page.getByRole('region', { name: '結局', exact: true })).toContainText('VI · 戀人');
  await page.getByRole('button', { name: '返回主畫面 →', exact: true }).click();
  await page
    .getByRole('navigation', { name: '主選單' })
    .getByRole('button', { name: '結局', exact: true })
    .click();
  await expect(page.locator('[data-ending-id="T03"]')).toHaveAttribute('data-unlocked', 'true');
  await expect(page.locator('[data-ending-id="T02"]')).toHaveAttribute('data-unlocked', 'false');
});

test('opens five epilogues only in free reading without adding any ending cards', async ({
  page,
}) => {
  test.setTimeout(75_000);
  const story = await loadReaderContent();
  await showFullLines(page);
  const menu = page.getByRole('button', { name: '章節目錄', exact: true });
  const preview = page.getByText('第十二章 · 高塔線尾聲試閱', { exact: true });
  await menu.click();
  await expect(preview).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await menu.click();
  await preview.click();
  for (const title of [
    '王國的最後一天',
    '奧特丹的異鄉人',
    '政治家的第二人生',
    '南方的王冠',
    '母獅歸來',
  ])
    await expect(page.getByRole('button', { name: title, exact: true })).toBeVisible();
  await page.getByRole('button', { name: '母獅歸來', exact: true }).click();
  const total = Object.values(story.scenes)
    .filter((scene) => scene.id.startsWith('EP12_TOWER_T05_ACT01_'))
    .reduce((sum, scene) => sum + scene.segments.length, 0);
  const cg = page.getByTestId('scene-cg');
  await expect(cg).toHaveAttribute('src', /EP12_TOWER_T05_CG01\.webp$/);
  for (let i = 1; i < total; i++)
    await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(cg).toHaveAttribute('src', /EP12_TOWER_T05_CG10\.webp$/);
  await expect(page.getByRole('region', { name: '結局', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '返回章節目錄 →', exact: true }).click();
  await expect(preview).toBeVisible();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.locator('[data-ending-id="T05"]')).toHaveAttribute('data-unlocked', 'false');
});
