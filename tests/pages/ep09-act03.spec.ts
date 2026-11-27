import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

test('continues both worldlines from the old second act and shows only earned investigation choices', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  for (const [route, title, shot] of [
    ['SACRED', 'The Name of the Rose', '23'],
    ['WORLD', 'Knives Out', '01'],
  ] as const) {
    const target = `EP09_ACT03_SC01_${route[0]}`;
    const end = Object.values(story.scenes).find(
      (scene) => scene.completion?.nextSceneId === target
    )!;
    const state = initialState({ ...story, manifest: { ...story.manifest, start: end.id } });
    state.politicalRoute = route;
    state.campaign!.politicalRoute = route;
    state.campaign!.politicalPoints = 67;
    state.contentVersion = '0.26.0-ep09-act02.reader-v1';
    state.currentSegmentIndex = visibleSegments(story, state).length - 1;
    await importPlayerState(page, state);
    const completion = page.getByRole('region', { name: '章節完成' });
    await expect(completion).toContainText(title);
    await page.getByRole('button', { name: '進入第三幕 →', exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', target);
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp(`/act03/${route.toLowerCase()}/cg${shot}\\.webp$`)
    );
    await expect
      .poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText(
      '67'
    );
  }

  const source = 'EP09_ACT03_SC02_W';
  const state = initialState({ ...story, manifest: { ...story.manifest, start: source } });
  state.politicalRoute = 'WORLD';
  state.campaign!.politicalRoute = 'WORLD';
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  await importPlayerState(page, state);
  const option = page.getByRole('button', { name: /請芬利代辦/ });
  await expect(option).toHaveCount(0);
  state.flags.FINLEY_SECRETARY_SEAL = true;
  await importPlayerState(page, state);
  await expect(option).toBeEnabled();
  await option.click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP09_ACT03_SC03_W_C');
  await expect(cg).toHaveAttribute('src', /\/world\/cg18\.webp$/);

  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP09');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT03');
  for (const [route, size] of [
    ['SACRED', 32],
    ['WORLD', 34],
  ] as const) {
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
      `共 ${size} 張`
    );
  }
});
