import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, markRead } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

test('continues both routes into the new Scripture headings and opens the World blackout', async ({
  page,
}) => {
  test.setTimeout(60_000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  for (const [route, act, scene, reference] of [
    ['SACRED', 'Saving Private Ryan', '凡事都有定期', '傳道書 3:1'],
    ['WORLD', 'The Thin Red Line', '其實沒有平安', '耶利米書 6:14'],
  ] as const) {
    const entry = `EP09_ACT02_SC01_${route[0]}`;
    const end = Object.values(story.scenes).find(
      (scene) => scene.completion?.nextSceneId === entry
    )!;
    let state = initialState({ ...story, manifest: { ...story.manifest, start: end.id } });
    state.politicalRoute = route;
    state.campaign!.politicalRoute = route;
    state.flags.EP09_S_ACT01_PACT_CHOICE = 'A';
    state.flags.EP09_W_ACT01_M01_CHOICE = 'D';
    state.contentVersion = '0.25.0-ep09-act01.reader-v1';
    state = markRead(story, { ...state, currentSegmentIndex: end.segments.length - 1 });
    await importPlayerState(page, state);
    await expect(page.getByRole('region', { name: '章節完成' })).toContainText(act);
    await page.getByRole('button', { name: '進入第二幕 →', exact: true }).click();
    const frame = page.locator('.game-frame');
    await expect(frame).toHaveAttribute('data-scene-id', entry);
    await expect(frame.locator('.scene-act-title')).toContainText(act);
    await expect(frame).toContainText(scene);
    await expect(frame).toContainText(reference);
    const cg = page.getByTestId('scene-cg');
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp(`/ep09/act02/${route.toLowerCase()}/cg01\\.webp$`)
    );
    await expect
      .poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);

    if (route === 'WORLD') {
      const beforeBlack =
        story.scenes[entry].segments.findIndex((part) => part.visual === 'BLACK') - 1;
      await importPlayerState(page, {
        ...state,
        currentSceneId: entry,
        currentSegmentIndex: beforeBlack,
      });
      await page.getByRole('button', { name: '推進對話' }).click();
      await expect(page.locator('.stage')).toHaveClass(/stage-cut/);
      await expect(cg).toHaveCount(0);
      await expect(page.getByTestId('dialogue-text')).toHaveText('');
      await page.getByRole('button', { name: '繼續 →', exact: true }).click();
      await expect(cg).toHaveAttribute('src', /\/world\/cg06\.webp$/);
      await expect(page.locator('.stage')).not.toHaveClass(/stage-cut/);

      for (const [sceneId, number] of [
        ['EP09_ACT02_SC02_W', '07'],
        ['EP09_ACT02_SC03_W', '15'],
        ['EP09_ACT02_SC04_W', '21'],
        ['EP09_ACT02_SC05_W', '26'],
        ['EP09_ACT02_SC05_W_AFTERMATH', '32'],
      ] as const) {
        await importPlayerState(page, {
          ...state,
          currentSceneId: sceneId,
          currentSegmentIndex: 0,
        });
        await expect(frame).toHaveAttribute('data-scene-id', sceneId);
        await expect(cg).toHaveAttribute('src', new RegExp('/world/cg' + number + '\\.webp$'));
        await expect
          .poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth))
          .toBeGreaterThan(0);
      }
    }
  }

  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP09');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT02');
  for (const [route, count] of [
    ['SACRED', 30],
    ['WORLD', 32],
  ] as const) {
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
      `共 ${count} 張`
    );
  }
});
