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

test('continues both existing worldlines into the interlude, with gallery and chapter closure', async ({
  page,
}) => {
  test.setTimeout(80_000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: /更新日誌 ALINDA2026\.12\.06/ }).click();
  await expect(page.getByRole('dialog')).toContainText('幕間〈東線告急〉');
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
    if (route === 'WORLD') {
      const invite = page.getByRole('dialog', { name: '角色邀請' });
      await expect(invite).toBeVisible();
      await invite.getByRole('button', { name: '稍後再說' }).click();
    }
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
    await page.getByRole('button', { name: '進入幕間 →', exact: true }).click();
    await expect(frame).toHaveAttribute(
      'data-scene-id',
      'EP_INTERLUDE_EAST_ALARM_ACT01_SC01_' + route[0]
    );
    await expect(frame.locator('.scene-act-title')).toContainText(
      route === 'SACRED' ? 'The Post' : 'The Gathering Storm'
    );
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp('/east-alarm/' + route.toLowerCase() + '/cg01\\.webp$')
    );
    await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
    await expect(page.getByRole('alertdialog')).toHaveCount(0);
    await page.getByRole('button', { name: '鑑賞', exact: true }).click();
    await gallery.getByLabel('章節', { exact: true }).selectOption('EP_INTERLUDE_EAST_ALARM');
    await expect(gallery.getByLabel('章節', { exact: true }).locator('option:checked')).toHaveText(
      '幕間〈東線告急〉'
    );
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText('共 28 張');
    await gallery.getByRole('button', { name: '關閉視窗', exact: true }).click();

    let interlude = continueChapter(story, end);
    for (let step = 0; step < 120; step++) {
      const scene = story.scenes[interlude.currentSceneId];
      interlude.currentSegmentIndex = visibleSegments(story, interlude).length - 1;
      if (scene.completion?.scope === 'CHAPTER') break;
      if (scene.kind === 'choice') interlude = choose(story, interlude, 'A');
      else if (scene.completion) interlude = continueChapter(story, interlude);
      else interlude = advance(story, interlude);
    }
    expect(story.scenes[interlude.currentSceneId].completion?.nextChapterId).toBe('EP10');
    await importPlayerState(page, interlude);
    await expect(notice).toContainText('幕間〈東線告急〉');
    await notice.getByRole('button', { name: '確認結算資訊' }).click();
    await expect(completion).toContainText('王權的讓位');
    if (route === 'WORLD') {
      await expect(page.locator('.stage')).toHaveClass(/stage-cut/);
      await expect(cg).toHaveCount(0);
      await page.getByRole('button', { name: '進入第十章 →', exact: true }).click();
      await expect(notice).toContainText('章初結算通知');
      await notice.getByRole('button', { name: '確認結算資訊' }).click();
      await expect(frame).toHaveAttribute('data-scene-id', 'EP10_CHARIOT_ACT01_SC01');
      await expect(frame.locator('.scene-act-title')).toContainText('The Leopard');
      await expect(
        frame.getByRole('heading', { name: '要發起大聲，歡呼歌頌', exact: true })
      ).toBeVisible();
      await expect(cg).toHaveAttribute('src', /\/ep10\/act01\/chariot\/sc01-cg01\.webp$/);
      await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
      await page.getByRole('button', { name: '鑑賞', exact: true }).click();
      await gallery.getByLabel('章節', { exact: true }).selectOption('EP10');
      await expect(
        gallery.getByLabel('幕', { exact: true }).locator('option[value=ACT01]')
      ).toContainText('The Leopard');
      await gallery.getByLabel('路線', { exact: true }).selectOption('WORLD');
      await gallery.getByLabel('幕', { exact: true }).selectOption('ACT01');
      await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
        '共 18 張'
      );
      await gallery.getByRole('button', { name: '關閉視窗', exact: true }).click();
      const noClear = continueChapter(story, { ...end, clear: { ...end.clear, shalia: 0 } });
      noClear.currentSegmentIndex = visibleSegments(story, noClear).length - 1;
      await importPlayerState(page, noClear);
      await expect(notice).toContainText('幕間〈東線告急〉');
      await notice.getByRole('button', { name: '確認結算資訊' }).click();
      await page.getByRole('button', { name: '進入第十章 →', exact: true }).click();
      await expect(notice).toContainText('章初結算通知');
      await notice.getByRole('button', { name: '確認結算資訊' }).click();
      await expect(frame).toHaveAttribute('data-scene-id', 'EP10_TOWER_ACT01_COMMON_SC01');
      await expect(frame.locator('.scene-act-title')).toContainText('Children of Men');
    } else {
      await page.getByRole('button', { name: '進入第十章 →', exact: true }).click();
      await expect(notice).toContainText('章初結算通知');
      await notice.getByRole('button', { name: '確認結算資訊' }).click();
      await expect(frame).toHaveAttribute('data-scene-id', 'EP10_STAR_ACT01_SC01');
      await expect(frame.locator('.scene-act-title')).toContainText('A Royal Night Out');
      await expect(
        frame.getByRole('heading', { name: '普天下當向耶和華歡呼', exact: true })
      ).toBeVisible();
      await expect(cg).toHaveAttribute('src', /\/ep10\/act01\/star\/sc01-cg01\.webp$/);
      await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
      await page.getByRole('button', { name: '鑑賞', exact: true }).click();
      await gallery.getByLabel('章節', { exact: true }).selectOption('EP10');
      await gallery.getByLabel('路線', { exact: true }).selectOption('SACRED');
      await expect(
        gallery.getByLabel('幕', { exact: true }).locator('option[value=ACT01]')
      ).toContainText('A Royal Night Out');
      await gallery.getByLabel('幕', { exact: true }).selectOption('ACT01');
      await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
        '共 25 張'
      );
      await gallery.getByRole('button', { name: '關閉視窗', exact: true }).click();
    }
  }
});
