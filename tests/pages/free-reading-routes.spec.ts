import { expect, test, type Page } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

async function openDirectory(page: Page) {
  await page.getByRole('button', { name: '章節', exact: true }).click();
  await page.getByRole('button', { name: '展開全部' }).click();
}

test('opens either worldline directly and restores the untouched normal save', async ({ page }) => {
  test.setTimeout(60_000);
  const story = await loadReaderContent();
  const entry = 'EP09_ACT02_SC01_S';
  const normal = initialState({ ...story, manifest: { ...story.manifest, start: entry } });
  normal.politicalRoute = 'SACRED';
  normal.campaign!.politicalRoute = 'SACRED';
  normal.campaign!.politicalPoints = 73;
  normal.campaign!.unrest = 41;
  normal.currentSegmentIndex = 2;
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await importPlayerState(page, normal);
  const frame = page.locator('.game-frame');
  const normalSegment = await frame.getAttribute('data-segment-id');
  const route = page.getByRole('combobox', { name: '自由閱讀路線' });
  const access = page.getByRole('button', { name: '其他選項', exact: true });

  await openDirectory(page);
  await expect(route).toHaveCount(0);
  await expect(page.getByRole('button', { name: /^01 其實沒有平安 / })).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await access.click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  await openDirectory(page);
  await expect(route).toHaveValue('');
  await expect(page.getByRole('heading', { name: /神聖線 · Saving Private Ryan/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: /世界線 · The Thin Red Line/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /將飄流的窮人接到你家中/ })).toBeEnabled();
  await page.getByRole('button', { name: /^01 其實沒有平安 / }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP09_ACT02_SC01_W');
  await expect(page.getByRole('navigation', { name: '遊戲選單' })).toContainText(
    '自由閱讀 · 世界線'
  );
  await expect(page.getByTestId('scene-cg')).toHaveAttribute('src', /act02\/world\/cg01\.webp$/);

  await page.getByRole('button', { name: '存讀檔', exact: true }).click();
  const saves = page.getByRole('dialog', { name: '存讀進度' });
  await expect(saves.getByRole('button', { name: '儲存', exact: true })).toHaveCount(0);
  await expect(saves.locator('.save-card').first()).toContainText(story.scenes[entry].title);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  await openDirectory(page);
  await expect(route).toHaveValue('');
  await route.selectOption('WORLD');
  await expect(page.getByRole('button', { name: /將飄流的窮人接到你家中/ })).toHaveCount(0);
  await route.selectOption('');
  await expect(page.getByRole('heading', { name: /神聖線 · Saving Private Ryan/ })).toBeVisible();
  await page.getByRole('button', { name: /將飄流的窮人接到你家中/ }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP09_ACT02_SC06_S');
  await openDirectory(page);
  await page.getByRole('button', { name: '回到原進度' }).click();
  await expect(frame).toHaveAttribute('data-scene-id', entry);
  await expect(frame).toHaveAttribute('data-segment-id', normalSegment!);

  await openDirectory(page);
  await route.selectOption('WORLD');
  await page.getByRole('button', { name: /^01 其實沒有平安 / }).click();
  await access.click();
  await page.getByRole('button', { name: '恢復順序閱讀' }).click();
  await expect(frame).toHaveAttribute('data-scene-id', entry);
  await expect(frame).toHaveAttribute('data-segment-id', normalSegment!);
  await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText(
    '73'
  );
  await expect(page.locator('.shell > .resource-hud').getByTestId('unrest-value')).toHaveText(
    '41 / 100'
  );
  await openDirectory(page);
  await expect(route).toHaveCount(0);
});

test('opens EP07 from the title without a campaign or a route selection', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByRole('button', { name: '展開全部' }).click();
  await expect(page.getByRole('combobox', { name: '自由閱讀路線' })).toHaveValue('');
  const chapter = page.locator('.directory-chapter').filter({
    has: page.getByRole('heading', { name: 'How Much a Dollar Cost', exact: true }),
  });
  const act = chapter.locator('.directory-act').filter({
    has: page.getByRole('heading', { name: '第三幕', exact: true }),
  });
  await expect(act.getByRole('button', { name: /^01 好像將要破裂凸出來的高牆 / })).toBeEnabled();
  await act.getByRole('button', { name: /^01 不要為明日自誇 / }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', 'EP07_ACT03_SC01_W');
  await page.getByRole('button', { name: '返回標題' }).click();
  await expect(page.getByRole('button', { name: '繼續遊戲' })).toBeDisabled();
});

test('opens Star directly in free reading before any Sacred campaign decision', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByRole('button', { name: '展開全部' }).click();
  await expect(page.getByRole('combobox', { name: '自由閱讀路線' })).toHaveValue('');
  const opening = page.getByRole('button', { name: /^01 普天下當向耶和華歡呼 / });
  await expect(opening).toBeEnabled();
  await opening.click();
  await expect(page.locator('.game-frame')).toHaveAttribute(
    'data-scene-id',
    'EP10_STAR_ACT01_SC01'
  );
  await expect(page.getByRole('navigation', { name: '遊戲選單' })).toContainText(
    '自由閱讀 · 神聖線'
  );
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await page.getByRole('button', { name: '返回標題' }).click();
  await expect(page.getByRole('button', { name: '繼續遊戲' })).toBeDisabled();
});
