import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import {
  initialState,
  positionAtScene,
  visibleSegments,
} from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
test('EP10 ACT05 opens from actual fourth-act histories, renders route-specific CG and trophy gallery', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent(),
    errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const frame = page.locator('.game-frame'),
    cg = page.getByTestId('scene-cg'),
    points = page.locator('.shell > .resource-hud').getByTestId('political-points');
  function seed(tarot: 'CHARIOT' | 'STAR' | 'TOWER', id: string, origin: 'WORLD' | 'SACRED') {
    const s = initialState(story);
    s.tarotRoute = s.campaign!.tarotRoute = tarot;
    s.politicalRoute = s.campaign!.politicalRoute = origin;
    s.campaign!.chapter = 'EP10';
    s.campaign!.act = 4;
    s.campaign!.politicalPoints = 100;
    s.currentSceneId = id;
    if (tarot === 'CHARIOT') {
      s.clear.shalia = 1;
      for (const k of ['01', '02', '03']) {
        s.flags['EP10_CHARIOT_M03_' + k + '_PICK'] = 'A';
        s.flags['EP10_CHARIOT_M04_' + k + '_PICK'] = 'A';
      }
      s.flags.EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE = true;
      s.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT = true;
      s.flags.HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED = true;
      s.flags.HEBE_SC09_OUTCOME = 'GOOD';
    } else if (tarot === 'STAR') {
      s.flags.ELVIR_ABDICATION_INTENT = true;
      s.flags.EP10_STAR_ACT04_FAMILY_COMMITTED = true;
      s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'DISPATCHED';
      s.flags.EP09_S4_NILS_INTERMEDIARY = 'SHALIA';
      s.clear.alinda = 4;
      s.flags.STAR_EP10_FINLEY_RESOLUTION = 'JOINT_SUCCESS';
      s.flags.STAR_EP10_FINLEY_CLEAR = true;
      s.flags.STAR_MAGIC_SEATS_RESOLVED = true;
    } else {
      s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'HELD';
      s.clear.shalia = origin === 'WORLD' ? 0 : 1;
      s.flags.TOWER_DELAY_SECURED = true;
      s.flags.TOWER_DELAY_SOURCE = origin === 'WORLD' ? 'FINLEY' : 'SHALIA';
      s.flags.TOWER_RECEPTION = 'ALINDA';
      s.flags.TOWER_PLANNED_DEST = 'KABAGANDE';
      s.flags.EP10_TOWER_ACT04_T_SNAPSHOT = 0;
      s.flags.EP10_TOWER_ACT04_BRANCH = 'B';
      s.flags.EP10_TOWER_ACT04_ESCAPE_METHOD = 'TELEPORT';
      s.flags.EP10_TOWER_ACT04_AIRSHIP_STATUS = 'BLOCKED';
      s.flags.EP10_TOWER_ACT04_ESCAPE_DEST = 'OTTEDAN';
      s.flags.EP10_TOWER_ACT04_OTTEDAN_ARRIVED = true;
      s.flags.EP10_TOWER_ACT04_OTTEDAN_RECEIVER = origin === 'SACRED' ? 'ALYSSIA' : 'ELLA';
    }
    s.currentSegmentIndex = visibleSegments(story, s).length - 1;
    return s;
  }
  let s = seed('CHARIOT', 'EP10_CHARIOT_ACT04_SC09', 'WORLD');
  await importPlayerState(page, s);
  await page.getByRole('button', { name: '進入第五幕 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP10_CHARIOT_ACT05_SC01');
  await expect(frame.locator('.scene-heading .tarot-route-badge')).toHaveText('戰車線');
  await expect(frame.locator('.scene-act-title')).toContainText('The Descendants');
  await expect(cg).toHaveAttribute('src', /act05\/chariot\/.*SC01_CG01\.webp$/);
  await expect(points).toHaveText('100');
  s.flags.CHURCH_PUBLIC_SUPPORT_OLIVIA = true;
  s = positionAtScene(story, s, 'EP10_CHARIOT_ACT05_SC06');
  s.currentSegmentIndex = visibleSegments(story, s).findIndex((seg) => seg.cg?.endsWith('CG18'));
  await importPlayerState(page, s);
  await expect(cg).toHaveAttribute('src', /CG18.webp$/);
  await expect(points).toHaveText('100');
  // The reward is emitted upon completing the authored payment beat, before the cosmetic question.
  await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(points).toHaveText('260');
  const star = seed('STAR', 'EP10_STAR_ACT04_SC05_D04_04_COMMON', 'SACRED');
  await importPlayerState(page, star);
  await page.getByRole('button', { name: '進入第五幕 →', exact: true }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP10_STAR_ACT05_SC01');
  await expect(frame.locator('.scene-heading .tarot-route-badge')).toHaveText('星星線');
  await expect(frame.locator('.scene-act-title')).toContainText('The Last Emperor');
  await expect(cg).toHaveAttribute('src', /act05\/star\/.*SC01_CG01\.webp$/);
  for (const origin of ['WORLD', 'SACRED'] as const) {
    const old = seed('TOWER', 'EP10_TOWER_ACT04_B_SC04', origin);
    await importPlayerState(page, old);
    await page.getByRole('button', { name: '進入第五幕 →', exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', 'EP10_TOWER_ACT05_B_SC01');
    await expect(frame.locator('.scene-heading .tarot-route-badge')).toHaveText('高塔線');
    await expect(cg).toHaveAttribute(
      'src',
      new RegExp('B_SC01_IMG01_' + (origin === 'SACRED' ? 'S' : 'W') + '_v1.0.webp$')
    );
    await expect.poll(() => cg.evaluate((x: HTMLImageElement) => x.naturalWidth)).toBe(1920);
  }
  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const g = page.getByRole('dialog');
  await g.getByLabel('章節', { exact: true }).selectOption('EP10');
  await g.getByLabel('幕', { exact: true }).selectOption('ACT05');
  for (const [r, count] of [
    ['WORLD', 21],
    ['SACRED', 36],
    ['TOWER', 18],
  ] as const) {
    await g.getByLabel('路線', { exact: true }).selectOption(r);
    await expect(g.getByRole('status').filter({ hasText: /^共/ })).toContainText(
      '共 ' + count + ' 張'
    );
  }
  expect(errors).toEqual([]);
});
test('separate ACT05 preview is hidden in normal mode and works for all three route families', async ({
  page,
}) => {
  test.setTimeout(60000);
  await page.goto('/');
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await expect(page.getByText('第十章第五幕 · 分歧試閱', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const frame = page.locator('.game-frame');
  for (const [button, id] of [
    ['戰車線 · 公開支持', 'EP10_CHARIOT_ACT05_SC01'],
    ['星星線 · 莎莉雅聯絡', 'EP10_STAR_ACT05_SC01'],
    ['高塔線 · 藏身處／艾拉', 'EP10_TOWER_ACT05_B_SC01'],
  ] as const) {
    await page
      .getByRole('button', { name: button.startsWith('戰車') ? '章節目錄' : '章節', exact: true })
      .click();
    await page.getByText('第十章第五幕 · 分歧試閱', { exact: true }).click();
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect(frame).toHaveAttribute('data-scene-id', id);
  }
});

