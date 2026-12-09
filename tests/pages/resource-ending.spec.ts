import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
test('zero political points returns directly to title, without legacy VI text, card, or revival', async ({
  page,
}) => {
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const scene = story.scenes.EP04_ACT02_SC06;
  const state = initialState({ ...story, manifest: { ...story.manifest, start: scene.id } });
  state.campaign!.politicalPoints = 10;
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  await importPlayerState(page, state);
  await page.getByRole('button', { name: scene.choices[0].text }).click();
  await expect(page.getByRole('navigation', { name: '主選單' })).toBeVisible();
  await expect(page.getByRole('button', { name: '繼續遊戲', exact: true })).toBeDisabled();
  await expect(page.getByTestId('dialogue-text')).toHaveCount(0);
  await expect(page.getByText('停一下。你是不是玩錯了？', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '結局', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await expect(gallery.locator('.arcana-card')).toHaveCount(22);
  await expect(gallery.locator('[data-unlocked=true]')).toHaveCount(0);
  await expect(gallery.locator('.arcana-count')).toContainText('0 / 22 已收藏');
  await expect(gallery.locator('[data-arcana-number="6"]')).toHaveAttribute(
    'data-ending-id',
    'T03'
  );
  await expect(gallery.locator('[data-arcana-number="6"]')).toHaveAttribute(
    'data-unlocked',
    'false'
  );
  await expect(gallery.getByText('被寫回條約', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: '繼續遊戲', exact: true })).toBeDisabled();
});
test('actual Tower ACT02 finale records T01 only after last line and persists across reload', async ({
  page,
}, info) => {
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const state = initialState(story);
  state.politicalRoute = state.campaign!.politicalRoute = 'SACRED';
  state.tarotRoute = state.campaign!.tarotRoute = 'TOWER';
  state.clear.shalia = state.clear.finley = 0;
  state.flags.EP10_TOWER_ACT02_BRANCH = 'C';
  state.flags.EP10_TOWER_ACT02_S = state.flags.EP10_TOWER_ACT02_F = 0;
  state.campaign!.chapter = 'EP10';
  state.campaign!.act = 2;
  state.campaign!.politicalPoints = 100;
  state.currentSceneId = 'EP10_TOWER_ACT02_C_SC03';
  state.currentSegmentIndex = 0;
  await importPlayerState(page, state);
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.getByRole('dialog').locator('[data-ending-id=T01]')).toHaveAttribute(
    'data-unlocked',
    'false'
  );
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const count = visibleSegments(story, state).length;
  for (let i = 1; i < count; i++)
    await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await page.getByRole('button', { name: '返回主畫面 →', exact: true }).click();
  await expect(page.getByRole('navigation', { name: '主選單' })).toBeVisible();
  await page.getByRole('button', { name: '結局', exact: true }).click();
  const g = page.getByRole('dialog');
  await expect(g.locator('[data-ending-id=T01]')).toHaveAttribute('data-unlocked', 'true');
  await expect(g.locator('[data-ending-id=T01]')).toContainText('王國的最後一天');
  await expect(g.locator('.arcana-count')).toContainText('1 / 22 已收藏');
  await expect(g.locator('[data-arcana-number="8"]')).toContainText('力量');
  await expect(g.locator('[data-arcana-number="11"]')).toContainText('正義');
  await page.screenshot({
    path: `test-results/ending-v46-${info.project.name}.png`,
    animations: 'disabled',
  });
  await page.reload();
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.getByRole('dialog').locator('.arcana-count')).toContainText('1 / 22 已收藏');
});

