import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import {
  continueChapter,
  initialState,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
const prefix = 'EP10_STAR_ACT02_';

test('continues Star ACT01 into the feast, shows 29 gallery CGs and settles approved costs and unrest', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const state = initialState({
    ...story,
    manifest: { ...story.manifest, start: 'EP10_STAR_ACT01_SC07' },
  });
  state.politicalRoute = state.campaign!.politicalRoute = 'SACRED';
  state.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'DISPATCHED';
  state.campaign!.chapter = 'EP10';
  state.campaign!.act = 1;
  state.campaign!.politicalPoints = 60;
  state.campaign!.unrest = 75;
  state.campaign!.upkeep = [{ chapter: 'EP10', cost: 10, unrest: 75 }];
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  await importPlayerState(page, state);
  await page.getByRole('button', { name: '進入第二幕 →', exact: true }).click();
  const frame = page.locator('.game-frame'),
    cg = page.getByTestId('scene-cg');
  const hud = page.locator('.shell > .resource-hud'),
    points = hud.getByTestId('political-points'),
    unrest = hud.getByTestId('unrest-value');
  await expect(frame).toHaveAttribute('data-scene-id', prefix + 'SC01');
  await expect(frame.locator('.scene-act-title')).toContainText('The Great Gatsby');
  await expect(frame.getByRole('heading', { name: '群臣按時吃喝', exact: true })).toBeVisible();
  await expect(cg).toHaveAttribute('src', /act02\/star\/sc01-cg01\.webp$/);
  await expect.poll(() => cg.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1920);
  await expect(points).toHaveText('60');
  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP10');
  await gallery.getByLabel('路線', { exact: true }).selectOption('SACRED');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT02');
  await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText('共 29 張');
  await gallery.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const entered = continueChapter(story, state);
  const decision = { ...entered, currentSceneId: prefix + 'SC02' };
  decision.currentSegmentIndex = visibleSegments(story, decision).length - 1;
  await importPlayerState(page, decision);
  await page
    .getByRole('button', { name: story.scenes[decision.currentSceneId].choices[0].text })
    .click();
  await expect(frame).toHaveAttribute('data-scene-id', prefix + 'SC02_A');
  await expect(points).toHaveText('50');
  await expect(unrest).toHaveText('70 / 100');
  for (const [intermediary, number, words] of [
    ['SHALIA', '03', '教會跟地方的聯絡人'],
    ['TAMARA', '04', '民間的聯絡管道'],
    ['UNSET', '02', '聯絡人的原紀錄'],
  ]) {
    const s = {
      ...entered,
      currentSceneId: prefix + 'SC06',
      flags: { ...entered.flags, EP09_S4_NILS_INTERMEDIARY: intermediary },
    };
    s.currentSegmentIndex = visibleSegments(story, s).findIndex((p) => p.text.includes(words));
    expect(s.currentSegmentIndex).toBeGreaterThan(0);
    await importPlayerState(page, s);
    await expect(page.getByTestId('dialogue-text')).toContainText(words);
    await expect(cg).toHaveAttribute('src', new RegExp('star/sc06-cg' + number + '\\.webp$'));
  }
});

test('free reading can directly select Star ACT02 and reset a paid choice in its separate session', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByRole('combobox', { name: '自由閱讀路線' }).selectOption('SACRED');
  await page.getByRole('button', { name: '展開全部' }).click();
  const act = page
    .locator('.directory-act')
    .filter({ has: page.getByRole('heading', { name: '第二幕 · The Great Gatsby', exact: true }) });
  await expect(act).toHaveCount(1);
  await act.getByRole('button', { name: /^02 你們各人的重擔要互相擔當 / }).click();
  const frame = page.locator('.game-frame');
  await expect(frame).toHaveAttribute('data-scene-id', prefix + 'SC02');
  await expect(page.getByRole('navigation', { name: '遊戲選單' })).toContainText(
    '自由閱讀 · 神聖線'
  );
  const q = story.scenes[prefix + 'SC02'].choices[0].text,
    choice = page.getByRole('button', { name: q });
  // Advance through this section's own narrative, including both CLEAR variants.
  for (let i = 0; i < 60 && !(await choice.isVisible()); i++)
    await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(choice).toBeVisible();
  const points = page.locator('.shell > .resource-hud').getByTestId('political-points');
  const before = await points.innerText();
  await choice.click();
  await expect(frame).toHaveAttribute('data-scene-id', prefix + 'SC02_A');
  await expect(points).toHaveText(String(Number(before) - 10));
  await page.getByRole('button', { name: '重置上一個選項' }).click();
  await expect(frame).toHaveAttribute('data-scene-id', prefix + 'SC02');
  await expect(choice).toBeVisible();
  await expect(points).toHaveText(before);
  await page.getByRole('button', { name: '返回標題' }).click();
  await expect(page.getByRole('button', { name: '繼續遊戲' })).toBeDisabled();
});
