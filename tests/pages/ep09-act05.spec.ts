import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import {
  advance,
  choose,
  continueChapter,
  initialState,
  visibleChoices,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import type { GameState } from '../../packages/narrative-core/schema';
import { importPlayerState } from '../helpers/import-player-state';

test('continues both previous-act saves into ACT05 and shows the black chapter close', async ({
  page,
}) => {
  test.setTimeout(80_000);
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
  const notice = page.getByRole('alertdialog');
  const completion = page.getByRole('region', { name: '章節完成' });

  for (const [route, movie, verse, reference, count] of [
    ['SACRED', 'The Verdict', '都要按公義判斷', '申命記 1:16', 24],
    ['WORLD', 'Lincoln', '他們所種的是風，所收的是暴風', '何西阿書 8:7', 30],
  ] as const) {
    const target = 'EP09_ACT05_SC01_' + route[0];
    const previous = Object.values(story.scenes).find((s) => s.completion?.nextSceneId === target)!;
    const state = initialState({ ...story, manifest: { ...story.manifest, start: previous.id } });
    state.politicalRoute = state.campaign!.politicalRoute = route;
    state.campaign!.politicalPoints = 80;
    state.campaign!.unrest = 25;
    if (route === 'SACRED') {
      state.flags.EP09_S4_NILS_INTERMEDIARY = 'TAMARA';
      for (let i = 1; i <= 5; i++) state.flags['EP09_S4_L0' + i] = 'B';
    } else {
      state.flags.EP09_W4_SCORE_SETTLED = true;
    }
    state.currentSegmentIndex = visibleSegments(story, state).length - 1;
    const old = structuredClone(state);
    old.contentVersion = '0.28.0-ep09-act04.reader-v1';
    for (const flag of Object.keys(old.flags))
      if (/^EP09_[SW](5_|_ACT05_COMPLETE)/.test(flag)) delete old.flags[flag];
    await importPlayerState(page, old);
    await expect(completion).toContainText('第五幕〈' + movie + '〉');
    await page.getByRole('button', { name: '進入第五幕 →', exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', target);
    await expect(frame.locator('.scene-act-title')).toContainText(movie);
    await expect(frame.getByRole('heading', { name: verse, exact: true })).toBeVisible();
    await expect(frame.locator('.scene-scripture-reference')).toHaveText(reference);
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp('/act05/' + route.toLowerCase() + '/cg01\\.webp$')
    );
    await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
    await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText(
      '80'
    );

    await page.getByRole('button', { name: '鑑賞', exact: true }).click();
    const gallery = page.getByRole('dialog');
    await gallery.getByLabel('章節', { exact: true }).selectOption('EP09');
    await gallery.getByLabel('幕', { exact: true }).selectOption('ACT05');
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByLabel('幕', { exact: true }).locator('option:checked')).toContainText(
      movie
    );
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
      '共 ' + count + ' 張'
    );
    await gallery.getByRole('button', { name: '關閉視窗', exact: true }).click();

    let end: GameState = continueChapter(story, state);
    for (let step = 0; step < 160; step++) {
      const scene = story.scenes[end.currentSceneId];
      end.currentSegmentIndex = visibleSegments(story, end).length - 1;
      if (scene.kind === 'end') break;
      end =
        scene.kind === 'choice'
          ? choose(story, end, visibleChoices(story, end)[1].id)
          : advance(story, end);
    }
    expect(story.scenes[end.currentSceneId].completion?.scope).toBe('CHAPTER');
    await importPlayerState(page, end);
    await expect(notice).toContainText('章末結算提醒');
    await notice.getByRole('button', { name: '確認結算資訊' }).click();
    await expect(page.locator('.stage')).toHaveClass(/stage-cut/);
    await expect(cg).toHaveCount(0);
    await expect(completion).toContainText('幕間〈東線告急〉');
    await expect(page.getByRole('button', { name: '正式增援', exact: true })).toHaveCount(0);
  }
});
