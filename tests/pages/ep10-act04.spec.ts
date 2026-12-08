import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import {
  initialState,
  positionAtScene,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
test('opens EP10 ACT04 from all three ACT03 saves, shows correct resource and conditional CG paths', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const frame = page.locator('.game-frame'),
    cg = page.getByTestId('scene-cg'),
    points = page.locator('.shell > .resource-hud').getByTestId('political-points');
  function seed(route: 'STAR' | 'CHARIOT' | 'TOWER', id: string, origin?: 'WORLD' | 'SACRED') {
    const s = initialState(story);
    s.politicalRoute = s.campaign!.politicalRoute =
      origin ?? (route === 'CHARIOT' ? 'WORLD' : 'SACRED');
    s.tarotRoute = s.campaign!.tarotRoute = route;
    s.currentSceneId = id;
    s.campaign!.chapter = 'EP10';
    s.campaign!.act = 3;
    s.campaign!.politicalPoints = 110;
    s.campaign!.unrest = 30;
    if (route === 'CHARIOT') {
      for (const k of ['01', '02', '03']) s.flags['EP10_CHARIOT_M03_' + k + '_PICK'] = 'A';
      s.flags.EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE = true;
      s.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT = true;
    } else if (route === 'STAR') {
      s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'DISPATCHED';
      s.flags.FINLEY_SECRETARY_SEAL = true;
      s.flags.STAR_EP10_FINLEY_RESOLUTION = 'AUTO_NEW_SEAL';
      s.flags.STAR_EP10_FINLEY_CLEAR = true;
      s.flags.STAR_MAGIC_SEATS_RESOLVED = true;
    } else {
      s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'HELD';
      s.clear.shalia = origin === 'WORLD' ? 0 : 1;
      s.clear.finley = 0;
      s.flags.TOWER_DELAY_SECURED = true;
      s.flags.TOWER_DELAY_SOURCE = 'SHALIA';
      s.flags.TOWER_RECEPTION = 'ALINDA';
      s.flags.TOWER_PLANNED_DEST = 'KABAGANDE';
      s.flags.EP10_TOWER_ACT03_A_SNAPSHOT = 5;
      s.flags.EP10_TOWER_ACT03_AIRSHIP_EXPECTED = 'NEXT_MORNING';
    }
    s.currentSegmentIndex = visibleSegments(story, s).length - 1;
    return s;
  }
  let s = seed('CHARIOT', 'EP10_CHARIOT_ACT03_SC07');
  await importPlayerState(page, s);
  await page.getByRole('button', { name: '進入第四幕 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP10_CHARIOT_ACT04_SC01');
  await expect(frame.locator('.scene-heading [data-tarot-route=CHARIOT]')).toHaveText('戰車線');
  await expect(frame.locator('.scene-act-title')).toContainText('The Two Popes');
  await expect(cg).toHaveAttribute('src', /act04\/chariot\/EP10_CHARIOT_ACT04_SC01_CG01.webp$/);
  await expect.poll(() => cg.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1920);
  s = positionAtScene(story, s, 'EP10_CHARIOT_ACT04_SC07');
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  await importPlayerState(page, s);
  await page.getByRole('button', { name: story.scenes[s.currentSceneId].choices[0].text }).click();
  await expect(points).toHaveText('95');
  const star = seed('STAR', 'EP10_STAR_ACT03_SC08_D03_02_COMMON');
  await importPlayerState(page, star);
  await page.getByRole('button', { name: '進入第四幕 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP10_STAR_ACT04_SC01');
  await expect(frame.locator('.scene-act-title')).toContainText("The King's Choice");
  await expect(cg).toHaveAttribute('src', /act04\/star\/EP10_STAR_ACT04_SC01_CG01.webp$/);
  await expect(points).toHaveText('110');
  for (const [T, origin, branch] of [
    [1, 'SACRED', 'A'],
    [0, 'SACRED', 'B'],
    [0, 'WORLD', 'B'],
  ] as const) {
    const old = seed('TOWER', 'EP10_TOWER_ACT03_SC05', origin);
    old.clear.tamara = T;
    old.currentSegmentIndex = visibleSegments(story, old).length - 1;
    await importPlayerState(page, old);
    await page.getByRole('button', { name: '進入第四幕 →', exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', 'EP10_TOWER_ACT04_' + branch + '_SC01');
    await expect(frame.locator('.scene-heading [data-tarot-route=TOWER]')).toHaveText('高塔線');
    await expect(frame.locator('.scene-act-title')).toContainText('Dunkirk');
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp('act04/tower/LE_CG_EP10_TOWER_ACT04_' + branch + '_SC01_IMG01_v1.0.webp$')
    );
    if (branch === 'B') {
      const arrival = positionAtScene(story, old, 'EP10_TOWER_ACT04_B_SC04');
      const wanted =
        'LE_CG_EP10_TOWER_ACT04_B_SC04_IMG04_' + (origin === 'SACRED' ? 'S' : 'W') + '_v1.0';
      arrival.currentSegmentIndex = visibleSegments(story, arrival).findIndex(
        (seg) => seg.cg === wanted
      );
      expect(arrival.currentSegmentIndex).toBeGreaterThan(0);
      await importPlayerState(page, arrival);
      await expect(cg).toHaveAttribute('src', new RegExp(wanted + '\\.webp$'));
      await expect.poll(() => cg.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1920);
      await expect(points).toHaveText('110');
    }
  }
  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP10');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT04');
  for (const [route, count] of [
    ['WORLD', 27],
    ['SACRED', 20],
    ['TOWER', 32],
  ] as const) {
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
      '共 ' + count + ' 張'
    );
  }
  expect(errors).toEqual([]);
});
test('fourth act preview is hidden until free reading and supports both origins plus adequate Chariot test balance', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('/');
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await expect(page.getByText('第十章第四幕 · 分歧試閱', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const frame = page.locator('.game-frame');
  for (const [button, scene, route] of [
    ['戰車線 · 三項談判', 'EP10_CHARIOT_ACT04_SC01', '戰車線'],
    ['高塔線 · 奧特丹／艾拉', 'EP10_TOWER_ACT04_B_SC01', '高塔線'],
    ['星星線 · 共同協調成功', 'EP10_STAR_ACT04_SC01', '星星線'],
  ] as const) {
    await page
      .getByRole('button', { name: button.startsWith('戰車') ? '章節目錄' : '章節', exact: true })
      .click();
    await page.getByText('第十章第四幕 · 分歧試閱', { exact: true }).click();
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', scene);
    await expect(frame.locator('.scene-heading .tarot-route-badge')).toHaveText(route);
    if (route === '戰車線')
      await expect(
        page.locator('.shell > .resource-hud').getByTestId('political-points')
      ).toHaveText('120');
  }
});
