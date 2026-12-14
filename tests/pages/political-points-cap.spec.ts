import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
test('political points show the 1000 ceiling, cap the authored reward and migrate old saves', async ({
  page,
}) => {
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const state = initialState(story);
  state.politicalRoute = state.campaign!.politicalRoute = 'WORLD';
  state.tarotRoute = state.campaign!.tarotRoute = 'CHARIOT';
  state.campaign!.chapter = 'EP10';
  state.campaign!.act = 5;
  state.campaign!.politicalPoints = 950;
  state.flags.HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED = true;
  state.flags.CHURCH_PUBLIC_SUPPORT_OLIVIA = true;
  state.flags.EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE = true;
  state.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT = true;
  state.flags.HEBE_SC09_OUTCOME = 'GOOD';
  for (const k of ['01', '02', '03']) {
    state.flags['EP10_CHARIOT_M03_' + k + '_PICK'] = 'A';
    state.flags['EP10_CHARIOT_M04_' + k + '_PICK'] = 'A';
  }
  state.currentSceneId = 'EP10_CHARIOT_ACT05_SC06';
  state.currentSegmentIndex = visibleSegments(story, state).findIndex((s) =>
    s.cg?.endsWith('CG18')
  );
  await importPlayerState(page, state);
  const hud = page.locator('.shell > .resource-hud');
  await expect(hud.getByTestId('political-points')).toHaveText('950');
  await expect(hud.locator('.resource-limit')).toHaveText('/ 1000');
  await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(hud.getByTestId('political-points')).toHaveText('1000');
  const old = initialState(story);
  old.campaign!.politicalPoints = 1250;
  old.contentVersion = '0.40.0-ending-framework-v4.6.reader-v1';
  await importPlayerState(page, old);
  await expect(hud.getByTestId('political-points')).toHaveText('1000');
  await expect(hud.getByTestId('unrest-value')).toHaveText('30 / 100');
});
