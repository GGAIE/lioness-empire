import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import {
  initialState,
  positionAtScene,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
test('ACT03 three-way packaged edition: approved points, CGs and persistent threshold', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  const seed = (route: 'WORLD' | 'SACRED' | 'TOWER') => {
    const s = initialState(story);
    s.politicalRoute = s.campaign!.politicalRoute = route === 'TOWER' ? 'SACRED' : route;
    if (route === 'TOWER') s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'HELD';
    return s;
  };
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const frame = page.locator('.game-frame'),
    cg = page.getByTestId('scene-cg'),
    hud = page.locator('.shell > .resource-hud');
  const points = hud.getByTestId('political-points'),
    unrest = hud.getByTestId('unrest-value');
  let s = seed('WORLD');
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 2;
  s.campaign!.politicalPoints = 70;
  s.campaign!.unrest = 30;
  s = positionAtScene(story, s, 'EP10_CHARIOT_ACT02_SC07');
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  for (const k of ['01', '02', '03']) s.flags['EP10_CHARIOT_M02_' + k + '_PICK'] = 'A';
  s.flags.EP10_CHARIOT_MAGIC_SUPPORT = true;
  await importPlayerState(page, s);
  await page.getByRole('button', { name: '進入第三幕 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP10_CHARIOT_ACT03_SC01');
  await expect(frame.locator('.scene-act-title')).toContainText('The Godfather');
  await expect(frame.locator('.scene-heading [data-tarot-route=CHARIOT]')).toHaveText('戰車線');
  await page.getByRole('button', { name: '章節', exact: true }).click();
  const normalEP10 = page.locator('[data-chapter-id=EP10]');
  await expect(normalEP10.locator('summary [data-tarot-route=CHARIOT]').first()).toBeVisible();
  await expect(normalEP10.locator('[data-tarot-route=STAR], [data-tarot-route=TOWER]')).toHaveCount(
    0
  );
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await expect(cg).toHaveAttribute('src', /act03\/chariot\/EP10_CHARIOT_ACT03_SC01_CG01.webp$/);
  await expect.poll(() => cg.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1920);
  await expect(points).toHaveText('70');
  s = positionAtScene(story, s, 'EP10_CHARIOT_ACT03_SC05');
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  await importPlayerState(page, s);
  await page.getByRole('button', { name: story.scenes[s.currentSceneId].choices[0].text }).click();
  await expect(points).toHaveText('65');
  s = seed('SACRED');
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 3;
  s.campaign!.politicalPoints = 70;
  s.campaign!.unrest = 30;
  s = positionAtScene(story, s, 'EP10_STAR_ACT03_SC03B');
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  await importPlayerState(page, s);
  await expect(frame.locator('.scene-act-title')).toContainText('The Negotiator');
  await expect(frame.locator('.scene-heading [data-tarot-route=STAR]')).toHaveText('星星線');
  await page.getByRole('button', { name: story.scenes[s.currentSceneId].choices[0].text }).click();
  await expect(points).toHaveText('50');
  await expect(unrest).toHaveText('25 / 100');
  for (const [A, branch] of [
    [4, 'B'],
    [5, 'A'],
  ] as const) {
    s = seed('TOWER');
    s.tarotRoute = s.campaign!.tarotRoute = 'TOWER';
    s.campaign!.chapter = 'EP10';
    s.campaign!.act = 3;
    s.campaign!.politicalPoints = 40;
    s.campaign!.unrest = 30;
    s.clear.alinda = A;
    s.flags.TOWER_DELAY_SECURED = true;
    s.flags.TOWER_DELAY_SOURCE = 'SHALIA';
    s = positionAtScene(story, s, 'EP10_TOWER_ACT03_SC03');
    s.currentSegmentIndex = visibleSegments(story, s).length - 1;
    await importPlayerState(page, s);
    await page.getByRole('button', { name: '繼續 →', exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', 'EP10_TOWER_ACT03_' + branch + '_SC04');
    await expect(frame.locator('.scene-act-title')).toContainText('Downfall');
    await expect(frame.locator('.scene-heading [data-tarot-route=TOWER]')).toHaveText('高塔線');
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp('act03/tower/LE_CG_EP10_TOWER_ACT03_' + branch + '_SC04_IMG01_v1.0.webp$')
    );
    await expect.poll(() => cg.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBe(1920);
    await expect(points).toHaveText('40');
  }
  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP10');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT03');
  for (const [route, count, label, tarot] of [
    ['WORLD', 21, '戰車線', 'CHARIOT'],
    ['SACRED', 32, '星星線', 'STAR'],
    ['TOWER', 18, '高塔線', 'TOWER'],
  ] as const) {
    await gallery.getByLabel('路線', { exact: true }).selectOption({ label });
    await expect(gallery.getByLabel('路線', { exact: true })).toHaveValue(route);
    await expect(
      gallery.locator('.gallery-grid [data-tarot-route=' + tarot + ']').first()
    ).toBeVisible();
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText(
      '共 ' + count + ' 張'
    );
  }
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP09');
  await expect(
    gallery.getByLabel('路線', { exact: true }).locator('option[value=SACRED]')
  ).toHaveText('神聖線');
  await expect(
    gallery.getByLabel('路線', { exact: true }).locator('option[value=WORLD]')
  ).toHaveText('世界線');
  expect(errors).toEqual([]);
});
test('third-act historical previews appear only in free reading and route sessions stay separate', async ({
  page,
}) => {
  test.setTimeout(45000);
  await page.goto('/');
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await expect(page.getByText('第十章第三幕 · 分歧試閱', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  const ep10 = page.locator('[data-chapter-id=EP10]');
  await expect(ep10.locator('.directory-tarot-routes')).toHaveText(/高塔線.*戰車線.*星星線/);
  await page.getByRole('button', { name: '展開全部', exact: true }).click();
  await expect(ep10.getByRole('heading', { name: /星星線 · The Negotiator/ })).toBeVisible();
  await expect(ep10.getByRole('heading', { name: /戰車線 · The Godfather/ })).toBeVisible();
  await expect(ep10.getByRole('heading', { name: /高塔線 · Downfall/ })).toBeVisible();
  await page.getByText('第十章第三幕 · 分歧試閱', { exact: true }).click();
  await page.getByRole('button', { name: '高塔線 · 艾琳達 CLEAR 5', exact: true }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute(
    'data-scene-id',
    'EP10_TOWER_ACT03_SC01'
  );
  await expect(page.getByTestId('scene-cg')).toHaveAttribute('src', /act03\/tower\//);
  await page.getByRole('button', { name: '章節', exact: true }).click();
  await page.getByText('第十章第三幕 · 分歧試閱', { exact: true }).click();
  await page.getByRole('button', { name: '星星線 · 已持秘書印', exact: true }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute(
    'data-scene-id',
    'EP10_STAR_ACT03_SC01'
  );
  await expect(page.getByTestId('scene-cg')).toHaveAttribute('src', /act03\/star\//);
});
