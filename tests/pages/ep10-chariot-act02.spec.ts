import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

const prefix = 'EP10_CHARIOT_ACT02_';
test('ACT01 saves continue to ACT02, twenty-one web CGs and immediate political exhaustion', async ({
  page,
}) => {
  test.setTimeout(70_000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const state = initialState({
    ...story,
    manifest: { ...story.manifest, start: 'EP10_CHARIOT_ACT01_SC06_COMMON' },
  });
  state.politicalRoute = state.campaign!.politicalRoute = 'WORLD';
  state.tarotRoute = state.campaign!.tarotRoute = 'CHARIOT';
  state.campaign!.chapter = 'EP10';
  state.campaign!.act = 1;
  state.campaign!.politicalPoints = 60;
  state.campaign!.unrest = 75;
  state.campaign!.upkeep = [{ chapter: 'EP10', cost: 10, unrest: 75 }];
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  await importPlayerState(page, state);
  await page.getByRole('button', { name: '進入第二幕 →', exact: true }).click();
  const frame = page.locator('.game-frame');
  const points = page.locator('.shell > .resource-hud').getByTestId('political-points');
  await expect(frame).toHaveAttribute('data-scene-id', prefix + 'SC01');
  await expect(frame.locator('.scene-act-title')).toContainText('Elizabeth');
  await expect(frame.getByRole('heading', { name: '赴我所預備的筵席', exact: true })).toBeVisible();
  await expect(points).toHaveText('60');
  const cg = page.getByTestId('scene-cg');
  await expect(cg).toHaveAttribute('src', /\/ep10\/act02\/chariot\/sc01-cg01\.webp$/);
  await expect.poll(() => cg.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1920);
  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP10');
  await gallery.getByLabel('路線', { exact: true }).selectOption('WORLD');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT02');
  await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText('共 21 張');
  await gallery.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const decision = {
    ...state,
    currentSceneId: prefix + 'SC05',
    campaign: { ...state.campaign!, act: 2, politicalPoints: 6 },
  };
  decision.currentSegmentIndex = visibleSegments(story, decision).length - 1;
  await importPlayerState(page, decision);
  await expect(points).toHaveText('6');
  const q = story.scenes[decision.currentSceneId];
  await page.getByRole('button', { name: q.choices[0].text }).click();
  await expect(frame).toHaveAttribute('data-scene-id', prefix + 'SC05_M02_01_A');
  await expect(points).toHaveText('1');
  const next = {
    ...decision,
    currentSceneId: prefix + 'SC05_M02_01_COMMON',
    campaign: { ...decision.campaign!, politicalPoints: 5 },
    flags: { ...decision.flags, EP10_CHARIOT_M02_01_PICK: 'A' },
    decisionLog: [decision.currentSceneId + ':A'],
  };
  next.currentSegmentIndex = visibleSegments(story, next).length - 1;
  await importPlayerState(page, next);
  await page
    .getByRole('button', { name: story.scenes[next.currentSceneId].choices[0].text })
    .click();
  await expect(frame).toHaveAttribute('data-scene-id', 'ENDING-VI-TREATY');
  await expect(cg).toHaveCount(0);
  await expect(page.locator('.stage-blackout')).toHaveCSS('background-color', 'rgb(0, 0, 0)');
  await expect(page.locator('.speaker-line')).toContainText('芬利');
  for (let i = 1; i < story.scenes['ENDING-VI-TREATY'].segments.length; i++)
    await page.getByRole('button', { name: '繼續 →', exact: true }).click();
  await expect(page.getByTestId('dialogue-text')).toContainText('遊戲結束了，你該回主畫面了。');
  await expect(page.getByRole('button', { name: '返回主畫面 →', exact: true })).toBeVisible();
});
test('free reading opens the new World act directly and preserves the separate normal-save session', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByRole('combobox', { name: '自由閱讀路線' }).selectOption('WORLD');
  await page.getByRole('button', { name: '展開全部' }).click();
  const act = page
    .locator('.directory-act')
    .filter({ has: page.getByRole('heading', { name: '第二幕 · Elizabeth', exact: true }) });
  await expect(act).toHaveCount(1);
  await expect(act.getByRole('button', { name: /^01 赴我所預備的筵席 / })).toBeEnabled();
  await act.getByRole('button', { name: /^01 赴我所預備的筵席 / }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', prefix + 'SC01');
  await expect(page.getByRole('navigation', { name: '遊戲選單' })).toContainText(
    '自由閱讀 · 世界線'
  );
  await page.getByRole('button', { name: '返回標題' }).click();
  await expect(page.getByRole('button', { name: '繼續遊戲' })).toBeDisabled();
});
