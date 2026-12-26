import { expect, test } from '@playwright/test';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { loadReaderContent } from '../../scripts/load-content';
import { importPlayerState } from '../helpers/import-player-state';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
});

test('an old EP11 save plays the priority crisis, settles one result, and returns before the finale', async ({
  page,
}) => {
  const story = await loadReaderContent();
  // Keep the normal draw empty so the test can follow the same authored finale on every device.
  await page.evaluate(() => {
    Math.random = () => 0.99;
  });
  const prior = initialState(story);
  prior.contentVersion = '0.53.0-ep12-chariot.reader-v1';
  prior.tarotRoute = prior.campaign!.tarotRoute = 'CHARIOT';
  prior.politicalRoute = prior.campaign!.politicalRoute = 'WORLD';
  prior.currentSceneId = 'EP11_CHARIOT_ACT05_SC05';
  prior.currentSegmentIndex = visibleSegments(story, prior).length - 1;
  Object.assign(prior.campaign!, { chapter: 'EP11', act: 5, politicalPoints: 70, unrest: 80 });
  await importPlayerState(page, prior);

  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  const advance = page.getByRole('button', { name: '推進對話', exact: true });
  await advance.click();
  await expect(frame).toHaveAttribute('data-scene-id', 'RPE10_SC01');
  await expect(page.getByText('政務事件', { exact: true }).last()).toBeVisible();
  await expect(cg).toHaveAttribute('src', /RPE10_CG01\.webp$/);
  await expect.poll(() => cg.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1920);

  for (let index = 0; index < 5; index++) await advance.click();
  const option = page.getByRole('button', { name: /緊急召集協商並作出讓步/ });
  await expect(option).toContainText('政治 -20 · 動盪 -20');
  await option.click();
  await expect(frame).toHaveAttribute('data-scene-id', 'RPE10_SC03_A');
  await expect(cg).toHaveAttribute('src', /RPE10_CG07\.webp$/);
  const hud = page.getByRole('region', { name: '政治點數與動盪值' });
  await expect(hud).toContainText('50 / 1000');
  await expect(hud).toContainText('60 / 100');
  await page.getByRole('button', { name: '返回主線 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP11_CHARIOT_ACT05_SC06');
  await expect(hud).toContainText('50 / 1000');
  await expect(hud).toContainText('60 / 100');
});

test('free reading offers route-specific political events and preserves the formal progress', async ({
  page,
}) => {
  const directory = page.getByRole('button', { name: '章節目錄', exact: true });
  const preview = page.getByText('隨機政治事件 · 試閱', { exact: true });
  await directory.click();
  await expect(preview).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await directory.click();
  await preview.click();
  const group = page.locator('details').filter({ has: preview });
  await group.getByText('神聖線', { exact: true }).click();
  await group.getByRole('button', { name: '鳳凰事件', exact: true }).click();
  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  const advance = page.getByRole('button', { name: '推進對話', exact: true });
  await expect(frame).toHaveAttribute('data-scene-id', 'RPE14_SC01');
  await expect(cg).toHaveAttribute('src', /RPE14_CG01\.webp$/);
  for (let index = 0; index < 5; index++) await advance.click();
  await page.getByRole('button', { name: /公開否定神蹟/ }).click();
  await expect(cg).toHaveAttribute('src', /RPE14_CG09\.webp$/);
  await page.getByRole('button', { name: '返回章節目錄 →', exact: true }).click();
  await expect(preview).toBeVisible();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await expect(page.getByRole('navigation', { name: '主選單' })).toBeVisible();
});
