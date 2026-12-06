import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
const entry = 'EP10_TOWER_ACT01_COMMON_SC01';
const prior = 'EP_INTERLUDE_EAST_ALARM_ACT05_SC02_S_F15_T_COMMON';
test('sacred non-dispatch proceeds to Tower, then its own gallery and four-section directory', async ({
  page,
}) => {
  test.setTimeout(70000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const s = initialState({ ...story, manifest: { ...story.manifest, start: prior } });
  s.politicalRoute = s.campaign!.politicalRoute = 'SACRED';
  s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'HELD';
  s.clear.shalia = 3;
  s.clear.tamara = 6;
  s.campaign!.politicalPoints = 80;
  s.campaign!.unrest = 75;
  s.readChapters.push('EP09');
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  await importPlayerState(page, s);
  const notice = page.getByRole('alertdialog');
  await expect(notice).toContainText('幕間〈東線告急〉');
  await notice.getByRole('button', { name: '確認結算資訊' }).click();
  await page.getByRole('button', { name: '進入第十章 →', exact: true }).click();
  await expect(notice).toContainText('章初結算通知');
  await notice.getByRole('button', { name: '確認結算資訊' }).click();
  const frame = page.locator('.game-frame');
  await expect(frame).toHaveAttribute('data-scene-id', entry);
  await expect(frame.locator('.scene-act-title')).toContainText('Children of Men');
  await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText(
    '70'
  );
  await expect(page.getByTestId('scene-cg')).toHaveAttribute(
    'src',
    /tower\/LE_EP10_TOWER_ACT01_COMMON_SC01_CG01\.webp$/
  );
  await expect
    .poll(() => page.getByTestId('scene-cg').evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBe(1920);
  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP10');
  await gallery.getByLabel('路線', { exact: true }).selectOption('TOWER');
  await expect(
    gallery.getByLabel('幕', { exact: true }).locator('option[value=ACT01]')
  ).toContainText('Children of Men');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT01');
  await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText('共 9 張');
  await gallery.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const mid = structuredClone(s);
  mid.currentSceneId = 'EP10_TOWER_ACT01_COMMON_SC03';
  mid.campaign!.chapter = 'EP10';
  mid.campaign!.act = 1;
  mid.campaign!.politicalPoints = 70;
  mid.campaign!.upkeep = [{ chapter: 'EP10', cost: 10, unrest: 75 }];
  mid.readChapters.push('EP_INTERLUDE_EAST_ALARM');
  mid.currentSegmentIndex = visibleSegments(story, mid).findIndex((p) => p.id === 'L014');
  await importPlayerState(page, mid);
  await expect(frame).toHaveAttribute('data-segment-id', 'L014');
  await expect(page.getByTestId('dialogue-text')).toContainText('家族跟民兵那邊還能協調輪值');
});
test('Tower free reading opens directly without touching a campaign', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByRole('combobox', { name: '自由閱讀路線' }).selectOption('TOWER');
  await page.getByRole('button', { name: '展開全部' }).click();
  await expect(
    page.getByRole('heading', { name: '第一幕 · Children of Men', exact: true })
  ).toBeVisible();
  await page.getByRole('button', { name: /^01 那地上的窮人永不斷絕 / }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', entry);
  await expect(page.getByRole('navigation', { name: '遊戲選單' })).toContainText(
    '自由閱讀 · 高塔線'
  );
  await page.getByRole('button', { name: '返回標題' }).click();
  await expect(page.getByRole('button', { name: '繼續遊戲' })).toBeDisabled();
});
