import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

test('EP11 resumes both routes, shows an opening receipt and publishes the matching CG galleries', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const cg = page.getByTestId('scene-cg');
  const frame = page.locator('.game-frame');
  for (const [tarot, worldline, scene, badge, title] of [
    ['CHARIOT', 'WORLD', 'SC07', '戰車線', '還有幾個人肯作證'],
    ['STAR', 'SACRED', 'SC09', '星星線', '時間留不住的人'],
  ] as const) {
    const s = initialState(story);
    s.tarotRoute = s.campaign!.tarotRoute = tarot;
    s.politicalRoute = s.campaign!.politicalRoute = worldline;
    Object.assign(s.campaign!, { chapter: 'EP10', act: 5, unrest: 65, politicalPoints: 260 });
    s.currentSceneId = 'EP10_' + tarot + '_ACT05_' + scene;
    Object.assign(
      s.flags,
      tarot === 'STAR'
        ? {
            ELVIR_ABDICATION_INTENT: true,
            EP10_STAR_ACT04_FAMILY_COMMITTED: true,
            DRAGON_THROAT_PROBE_TRANSFERRED: true,
            GERHARD_DEAD: true,
            NILS_FACTION_INVOLVED: true,
            NILS_EVENT_PENDING_EP11: true,
          }
        : {
            HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED: true,
            HEBE_SC09_OUTCOME: 'GOOD',
            EP10_CHARIOT_M04_01_PICK: 'A',
            EP10_CHARIOT_M04_02_PICK: 'B',
            EP10_CHARIOT_M04_03_PICK: 'C',
            CHURCH_PUBLIC_SUPPORT_OLIVIA: true,
            CHARIOT_EP10_REWARD_PAID: true,
          }
    );
    s.currentSegmentIndex = visibleSegments(story, s).length - 1;
    await importPlayerState(page, s);
    const endNotice = page.getByRole('alertdialog', { name: '章末結算提醒' });
    await endNotice.getByRole('button', { name: '確認結算資訊' }).click();
    await page.getByRole('button', { name: '進入第十一章 →', exact: true }).click();
    const receipt = page.getByRole('alertdialog', { name: '章初結算通知' });
    await expect(receipt).toContainText('EP11 已按承接動盪 65 完成結算');
    await expect(receipt).toContainText('260 − 10 = 250');
    await receipt.getByRole('button', { name: '確認結算資訊' }).click();
    await expect(frame).toHaveAttribute('data-scene-id', 'EP11_' + tarot + '_ACT01_SC01');
    await expect(frame.locator('.scene-heading .tarot-route-badge')).toHaveText(badge);
    await expect(frame.locator('.scene-act-title')).toContainText(title);
    await expect(cg).toHaveAttribute('src', new RegExp('EP11_' + tarot + '_ACT01_SC01_CG01.webp$'));
    await expect.poll(() => cg.evaluate((x: HTMLImageElement) => x.naturalWidth)).toBe(1920);
  }

  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP11');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT01');
  for (const [route, count] of [['SACRED', 10], ['WORLD', 24], ['TOWER', 34]] as const) {
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText('共 ' + count + ' 張');
  }
});

test('free reading opens each Tower branch and both Otterdam visits without charging upkeep', async ({ page }) => {
  test.setTimeout(90000);
  await page.goto('/');
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  const menu = page.getByText('第十一章第一幕 · 高塔線試閱', { exact: true });
  await expect(menu).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  for (const [label, branch, variant] of [
    ['奧特丹／艾莉西亞', 'A', '_SACRED'],
    ['奧特丹／艾拉', 'A', '_WORLD'],
    ['卡巴剛得', 'B', ''],
    ['卡拉丁・德羅格', 'C', ''],
    ['啡爾斯敦', 'D', ''],
  ]) {
    await page.getByRole('button', {
      name: variant === '_SACRED' ? '章節目錄' : '章節',
      exact: true,
    }).click();
    await menu.click();
    await page.getByRole('button', { name: label, exact: true }).click();
    const id = 'EP11_TOWER_' + branch + '_ACT01_SC01';
    await expect(frame).toHaveAttribute('data-scene-id', id);
    await expect(frame.locator('.scene-heading .tarot-route-badge')).toHaveText('高塔線');
    await expect(cg).toHaveAttribute('src', new RegExp(id + '_CG01' + variant + '\\.webp$'));
    await expect(page.getByRole('alertdialog', { name: '章初結算通知' })).toHaveCount(0);
  }
});

test('ACT02 continues the saved branch, shows the new CG and keeps the chapter opening receipt', async ({ page }) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  for (const [route, exit, tarot, origin, dest] of [
    ['STAR', 'EP11_STAR_ACT01_SC04', 'STAR', 'SACRED', 'UNSET'],
    ['CHARIOT', 'EP11_CHARIOT_ACT01_SC08_F02_COMMON', 'CHARIOT', 'WORLD', 'UNSET'],
    ['TOWER_B', 'EP11_TOWER_B_ACT01_SC04', 'TOWER', 'SACRED', 'KABAGANGDE'],
    ['TOWER_D', 'EP11_TOWER_D_ACT01_SC04', 'TOWER', 'WORLD', 'FEIERSTONE'],
  ] as const) {
    const s = initialState(story);
    s.currentSceneId = exit;
    s.tarotRoute = s.campaign!.tarotRoute = tarot;
    s.politicalRoute = s.campaign!.politicalRoute = origin;
    Object.assign(s.campaign!, { chapter: 'EP11', act: 1, unrest: 65, politicalPoints: 140 });
    s.campaign!.upkeep.push({ chapter: 'EP11', cost: 10, unrest: 65 });
    s.flags.TOWER_SUBROUTE = dest;
    if (route === 'TOWER_B') {
      s.flags.EP10_TOWER_ACT02_BRANCH = 'B';
      s.flags.TOWER_DELAY_SOURCE = 'FINLEY';
      s.flags.SHALIA_SACRIFICE = false;
    }
    s.currentSegmentIndex = visibleSegments(story, s).length - 1;
    await importPlayerState(page, s);
    await page.getByRole('button', { name: '進入第二幕 →', exact: true }).click();
    const id = 'EP11_' + route + '_ACT02_SC01';
    const cg = page.getByTestId('scene-cg');
    await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', id);
    await expect(cg).toHaveAttribute('src', new RegExp(id + '_CG01\\.webp$'));
    await expect.poll(() => cg.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBe(1920);
    await expect(page.getByRole('alertdialog', { name: '章初結算通知' })).toHaveCount(0);
    await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText('140');
  }

  await page.getByRole('button', { name: '鑑賞', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await gallery.getByLabel('章節', { exact: true }).selectOption('EP11');
  await gallery.getByLabel('幕', { exact: true }).selectOption('ACT02');
  for (const [route, count, title] of [
    ['SACRED', 27, '聖安奴的金色鐘聲'],
    ['WORLD', 18, '國王把印交給女兒'],
    ['TOWER', 42, '最漫長的一場議事'],
  ] as const) {
    await gallery.getByLabel('路線', { exact: true }).selectOption(route);
    await expect(gallery.getByLabel('幕', { exact: true }).locator('option:checked')).toHaveText(
      `第二幕 · ${title}`
    );
    await expect(gallery.getByRole('status').filter({ hasText: /^共/ })).toContainText('共 ' + count + ' 張');
  }
});
