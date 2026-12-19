import { expect, test } from '@playwright/test';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { loadReaderContent } from '../../scripts/load-content';
import { importPlayerState } from '../helpers/import-player-state';

for (const entry of [
  { route: 'STAR', origin: 'SACRED', exit: 'SC05', title: '王冠的重量' },
  { route: 'CHARIOT', origin: 'WORLD', exit: 'SC06_F03_COMMON', title: '第一份政務' },
] as const) {
  test(`old ${entry.route} ACT03 save loads ACT04 dialogue and the matching CG`, async ({
    page,
  }) => {
    const story = await loadReaderContent();
    await page.goto('/');
    await page.getByRole('button', { name: '設定', exact: true }).click();
    await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
    await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

    const s = initialState(story);
    s.contentVersion = '0.45.0-ep11-tower-act04.reader-v1';
    s.politicalRoute = s.campaign!.politicalRoute = entry.origin;
    s.tarotRoute = s.campaign!.tarotRoute = entry.route;
    s.flags.CORONATION = 'FORMAL';
    Object.assign(s.campaign!, { chapter: 'EP11', act: 3, politicalPoints: 177, unrest: 67 });
    s.campaign!.upkeep.push({ chapter: 'EP11', cost: 10, unrest: 67 });
    s.currentSceneId = 'EP11_' + entry.route + '_ACT03_' + entry.exit;
    s.currentSegmentIndex = visibleSegments(story, s).length - 1;
    await importPlayerState(page, s);

    const start = 'EP11_' + entry.route + '_ACT04_SC01';
    await page.getByRole('button', { name: '進入第四幕 →', exact: true }).click();
    const frame = page.locator('.game-frame');
    const cg = page.getByTestId('scene-cg');
    const lines = visibleSegments(story, { ...s, currentSceneId: start, currentSegmentIndex: 0 });
    await expect(frame).toHaveAttribute('data-scene-id', start);
    await expect(frame.locator('.scene-act-title')).toContainText(entry.title);
    await expect(page.getByTestId('dialogue-text')).toHaveText(lines[0].text);
    await expect(cg).toHaveAttribute('src', new RegExp(start + '_CG01\\.webp$'));
    await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
    await page.getByRole('button', { name: '推進對話' }).click();
    await expect(page.getByTestId('dialogue-text')).toHaveText(lines[1].text);
  });
}
