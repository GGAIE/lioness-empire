import { expect, test, type Page } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

async function enableFreeReading(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
}

test('reselects a World story choice and discards the cost and flags of its abandoned branch', async ({
  page,
}) => {
  test.setTimeout(80_000);
  const story = await loadReaderContent();
  const source = 'EP09_ACT03_SC02_W';
  const ayla = 'EP09_ACT03_SC03_W_A';
  const resetLast = page.getByRole('button', { name: '重置上一個選項', exact: true });
  const frame = page.locator('.game-frame');
  const points = page.locator('.shell > .resource-hud').getByTestId('political-points');
  const dialogue = page.getByRole('button', { name: '推進對話', exact: true });
  await enableFreeReading(page);

  async function openSource(playing: boolean) {
    await page.getByRole('button', { name: playing ? '章節' : '章節目錄', exact: true }).click();
    await page.getByRole('button', { name: '展開全部' }).click();
    const ep09 = page.locator('.directory-chapter').filter({
      has: page.getByRole('heading', { name: 'Waiting for the End', exact: true }),
    });
    const thirdAct = ep09.locator('.directory-act').filter({
      has: page.getByRole('heading', { name: '第三幕', exact: true }),
    });
    await thirdAct.getByRole('button', { name: /心中誠實的，遮隱事情/ }).click();
    await expect(frame).toHaveAttribute('data-scene-id', source);
    for (let i = 1; i < story.scenes[source].segments.length; i++) await dialogue.click();
  }

  await openSource(false);
  await page.getByRole('button', { name: /找艾拉・葛拉維茨/ }).click();
  await expect(frame).toHaveAttribute('data-scene-id', ayla);
  for (let i = 1; i < story.scenes[ayla].segments.length; i++) await dialogue.click();
  await page.getByRole('button', { name: /接受艾拉的條件/ }).click();
  await expect(frame).toHaveAttribute('data-scene-id', ayla + '_A1');
  await expect(points).toHaveText('10');
  await resetLast.click();
  await expect(frame).toHaveAttribute('data-scene-id', ayla);
  await expect(points).toHaveText('50');
  await page.getByRole('button', { name: /接受艾拉的條件/ }).click();
  await expect(points).toHaveText('10');

  await openSource(true);
  await expect(page.getByRole('button', { name: /繼續已選擇的路線/ })).toBeVisible();
  await page.getByRole('button', { name: '重新選擇', exact: true }).click();
  await expect(points).toHaveText('50');
  await expect(resetLast).toHaveCount(0);
  await page.getByRole('button', { name: /找赫碧/ }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP09_ACT03_SC03_W_B');
  await expect(points).toHaveText('50');
});

test('can rewind an exhaustion ending and keeps the real save at its original choice', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const story = await loadReaderContent();
  const ayla = 'EP09_ACT03_SC03_W_A';
  const save = initialState({ ...story, manifest: { ...story.manifest, start: ayla } });
  save.politicalRoute = 'WORLD';
  save.campaign!.politicalRoute = 'WORLD';
  save.campaign!.politicalPoints = 40;
  save.flags.EP09_W3_SOURCE = 'AYLA';
  save.currentSegmentIndex = visibleSegments(story, save).length - 1;
  await enableFreeReading(page);
  await importPlayerState(page, save);
  const frame = page.locator('.game-frame');
  const reset = page.getByRole('button', { name: '重置上一個選項', exact: true });
  await page.getByRole('button', { name: /接受艾拉的條件/ }).click();
  await expect(page.locator('.shell--resource-ending')).toBeVisible();
  await expect(reset).toBeVisible();
  await reset.click();
  await expect(frame).toHaveAttribute('data-scene-id', ayla);
  const points = page.locator('.shell > .resource-hud').getByTestId('political-points');
  await expect(points).toHaveText('40');
  await page.getByRole('button', { name: '存讀檔', exact: true }).click();
  await expect(page.getByRole('button', { name: '儲存', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByRole('button', { name: '恢復順序閱讀' }).click();
  await expect(frame).toHaveAttribute('data-scene-id', ayla);
  await expect(points).toHaveText('40');
  await page.getByRole('button', { name: /接受艾拉的條件/ }).click();
  await expect(page.locator('.shell--resource-ending')).toBeVisible();
  await expect(reset).toHaveCount(0);
});
