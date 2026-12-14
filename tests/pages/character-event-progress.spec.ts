import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
test('sticky resource control shows real event completion and CLEAR separately; live result updates after final line', async ({
  page,
}, info) => {
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const s = initialState(story);
  s.currentSceneId = 'EP04_ACT04_SC05';
  s.campaign!.chapter = 'EP04';
  s.campaign!.act = 4;
  s.campaign!.politicalPoints = 40;
  s.flags.FINLEY_RESEARCH_F1_STATE = 'MATERIAL_OBTAINED';
  s.currentSegmentIndex = visibleSegments(story, s).length - 2;
  const event = story.manifest.randomActs!.find((e) => e.character === 'alinda')!;
  const result = event.outcomes.find((o) => o.success)!;
  s.randomActs = {
    deferred: {},
    seenAnchors: [],
    records: {
      [event.id]: {
        chapter: 'EP04',
        first: result.first,
        second: result.second,
        ending: result.ending,
        success: true,
        clearAward: 1,
      },
    },
  };
  s.clear.alinda = 2;
  await importPlayerState(page, s);
  const cue = page.locator('#dialogue-character-event');
  const advance = page.getByRole('button', { name: '推進對話', exact: true });
  await expect(cue).toHaveText('✦角色事件');
  await expect(advance).toHaveAccessibleDescription('角色事件');
  const trigger = page.getByRole('button', { name: '查看重要角色事件', exact: true });
  const summary = page.getByTestId('event-summary-count');
  await expect(summary).toHaveText('1');
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: '重要角色事件' });
  await expect(dialog.locator('.event-character')).toHaveCount(4);
  await expect(dialog.getByTestId('event-main-finley')).toHaveText('0');
  await expect(dialog.getByTestId('event-random-alinda')).toHaveText('1');
  await expect(dialog.getByTestId('event-clear-alinda')).toHaveText('2');
  await expect(dialog.getByTestId('event-total-alinda')).toHaveText('1');
  await dialog.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await advance.click();
  await expect(cue).toBeVisible();
  await expect(summary).toHaveText('2');
  await trigger.click();
  await expect(dialog.getByTestId('important-events-total')).toHaveText('2');
  await expect(dialog.getByTestId('event-main-finley')).toHaveText('1');
  await expect(dialog.getByTestId('event-clear-finley')).toHaveText('1');
  await dialog.locator('[data-character=finley] summary').click();
  await expect(dialog.locator('[data-event-id=F1]')).toContainText('已完成');
  await page.screenshot({
    path: `test-results/character-events-${info.project.name}.png`,
    animations: 'disabled',
  });
  await dialog.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText(
    '60'
  );
  const meeting = {
    ...s,
    currentSceneId: 'EP04_ACT03_SC05',
    flags: { ...s.flags, FINLEY_RESEARCH_F1_STATE: 'ACTIVE' },
  };
  meeting.currentSegmentIndex = visibleSegments(story, meeting).findIndex((p) => p.id === 'L009');
  await importPlayerState(page, meeting);
  await expect(cue).toHaveCount(0);
  await advance.click();
  await expect(cue).toBeVisible();
  // Reload a distinct old save and ensure its progress is not merged with the prior playthrough.
  await importPlayerState(page, initialState(story));
  await expect(cue).toHaveCount(0);
  await expect(summary).toHaveText('0');
  await trigger.click();
  await expect(dialog.getByTestId('important-events-total')).toHaveText('0');
  for (const key of ['alinda', 'finley', 'tamara', 'shalia']) {
    await expect(dialog.getByTestId('event-total-' + key)).toHaveText('0');
    await expect(dialog.getByTestId('event-clear-' + key)).toHaveText('1');
  }
});
test('free reading shows a separate progress view', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByText('第十章第五幕 · 分歧試閱', { exact: true }).click();
  await page.getByRole('button', { name: '星星線 · 莎莉雅聯絡', exact: true }).click();
  await page.getByRole('button', { name: '查看重要角色事件', exact: true }).click();
  await expect(page.getByRole('dialog', { name: '重要角色事件' })).toContainText(
    '自由閱讀的獨立進度'
  );
});
