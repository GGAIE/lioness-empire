import { expect, test } from '@playwright/test';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { loadReaderContent } from '../../scripts/load-content';
import { importPlayerState } from '../helpers/import-player-state';

for (const entry of [
  { route: 'STAR', origin: 'SACRED', exit: 'SC05', title: '女王的明日' },
  { route: 'CHARIOT', origin: 'WORLD', exit: 'SC06', title: '王國的明天' },
] as const) {
  test(`old ${entry.route} ACT04 save loads ACT05 dialogue and the matching CG`, async ({
    page,
  }) => {
    const story = await loadReaderContent();
    await page.goto('/');
    await page.getByRole('button', { name: '設定', exact: true }).click();
    await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
    await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

    const s = initialState(story);
    s.contentVersion = '0.46.0-ep11-court-act04.reader-v1';
    s.politicalRoute = s.campaign!.politicalRoute = entry.origin;
    s.tarotRoute = s.campaign!.tarotRoute = entry.route;
    s.flags.CORONATION = 'FORMAL';
    Object.assign(s.campaign!, { chapter: 'EP11', act: 4, politicalPoints: 177, unrest: 67 });
    s.campaign!.upkeep.push({ chapter: 'EP11', cost: 10, unrest: 67 });
    s.currentSceneId = 'EP11_' + entry.route + '_ACT04_' + entry.exit;
    s.currentSegmentIndex = visibleSegments(story, s).length - 1;
    await importPlayerState(page, s);

    const start = 'EP11_' + entry.route + '_ACT05_SC01';
    await page.getByRole('button', { name: '進入第五幕 →', exact: true }).click();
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

    await page.goto('/');
    s.contentVersion = story.manifest.version;
    s.campaign!.act = 5;
    s.currentSceneId = 'EP11_' + entry.route + '_ACT05_' + entry.exit;
    s.currentSegmentIndex = visibleSegments(story, s).length - 2;
    await importPlayerState(page, s);

    const finalCg = entry.route === 'STAR' ? 'CG03' : 'CG12';
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp(s.currentSceneId + '_' + finalCg + '\\.webp$')
    );
    await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
    const completion = page.getByRole('region', { name: '章節完成' });
    await expect(completion).toHaveCount(0);

    await page.getByRole('button', { name: '推進對話' }).click();
    await expect(cg).toHaveCount(0);
    await expect(completion).toContainText('第十一章完');
    await expect(completion).toContainText(
      entry.route === 'STAR' ? '第十二章 · 尾聲' : '第十二章 · 敬請期待'
    );
    await expect(page.getByRole('button', { name: '進入尾聲 →', exact: true })).toHaveCount(
      entry.route === 'STAR' ? 1 : 0
    );
  });
}
