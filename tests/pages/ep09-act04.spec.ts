import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

test('opens EP09 ACT04 from older saves and displays both CG collections', async ({ page }) => {
  test.setTimeout(75_000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: /更新日誌 ELLA2026\.11\.28/ }).click();
  await expect(page.getByRole('dialog')).toContainText('王國的新席位');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  for (const [route, movie, reference, verse, firstCG] of [
    ['SACRED', 'Secrets & Lies', '箴言 15:22', '不先商議，所謀無效', '01'],
    ['WORLD', 'The Third Man', '箴言 19:2', '腳步急快的，難免犯罪', '01'],
  ] as const) {
    const target = 'EP09_ACT04_SC01_' + route[0];
    const prior = Object.values(story.scenes).find((s) => s.completion?.nextSceneId === target)!;
    const old = initialState({ ...story, manifest: { ...story.manifest, start: prior.id } });
    old.politicalRoute = old.campaign!.politicalRoute = route;
    old.campaign!.politicalPoints = 85;
    old.campaign!.unrest = 32;
    old.contentVersion = '0.27.0-ep09-act03';
    old.flags.EP09_S3_INVESTIGATION = route === 'SACRED' ? 'CHURCH' : 'UNSET';
    old.flags.EP09_S3_KAZIMIR_TRADE = route === 'SACRED' ? 'LIMITED' : 'UNSET';
    old.flags.EP09_S3_ALINDA_DELIVERED = route === 'SACRED';
    old.flags.EP09_W3_KAZIMIR_FRICTION = route === 'WORLD';
    for (const key of Object.keys(old.flags))
      if (/^EP09_[SW](4_|_ACT04_COMPLETE)/.test(key)) delete old.flags[key];
    old.currentSegmentIndex = visibleSegments(story, old).length - 1;
    await importPlayerState(page, old);
    const ending = page.getByRole('region', { name: '章節完成' });
    await expect(ending).toContainText(movie);
    await page.getByRole('button', { name: '進入第四幕 →', exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', target);
    const heading = frame.locator('.scene-heading');
    await expect(heading.locator('.scene-act-title')).toContainText(movie);
    await expect(heading.getByRole('heading', { name: verse, exact: true })).toBeVisible();
    await expect(heading.locator('.scene-scripture-reference')).toHaveText(reference);
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp('/act04/' + route.toLowerCase() + '/cg' + firstCG + '\\.webp$')
    );
    await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
    await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText(
      '85'
    );
    if (route === 'SACRED') {
      await page.getByRole('button', { name: '推進對話', exact: true }).click();
      await expect(frame).toHaveAttribute('data-scene-id', target + '_A');
    }
  }
  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP09');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT04');
  for (const [route, number] of [
    ['SACRED', 36],
    ['WORLD', 42],
  ] as const) {
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
      '共 ' + number + ' 張'
    );
  }
});
