import { expect, test } from '@playwright/test';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { loadReaderContent } from '../../scripts/load-content';
import { importPlayerState } from '../helpers/import-player-state';

test('EP11 ACT03 resumes, blanks missing art without hiding dialogue, then restores the next real CG', async ({
  page,
}) => {
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  const s = initialState(story);
  s.contentVersion = '0.43.0-ep11-act02.reader-v1';
  s.tarotRoute = s.campaign!.tarotRoute = 'TOWER';
  s.politicalRoute = s.campaign!.politicalRoute = 'SACRED';
  s.flags.TOWER_SUBROUTE = 'KALADIN_DROG';
  Object.assign(s.campaign!, { chapter: 'EP11', act: 2, politicalPoints: 177 });
  s.currentSceneId = 'EP11_TOWER_C_ACT02_SC05';
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  await importPlayerState(page, s);

  await page.getByRole('button', { name: '進入第三幕 →', exact: true }).click();
  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  await expect(frame).toHaveAttribute('data-scene-id', 'EP11_TOWER_C_ACT03_SC01');
  await expect(cg).toHaveAttribute('src', /EP11_TOWER_C_ACT03_SC01_CG01\.webp$/);
  await expect(frame.locator('.scene-act-title')).toContainText('王都之外，各有去路');

  s.contentVersion = story.manifest.version;
  s.currentSceneId = 'EP11_TOWER_C_ACT03_SC01';
  s.campaign!.act = 3;
  s.currentSegmentIndex = visibleSegments(story, s).findIndex((p) => p.visual === 'BLANK') - 1;
  await importPlayerState(page, s);
  await expect(cg).toBeVisible();
  await page.getByRole('button', { name: '推進對話' }).click();
  await expect(frame.locator('.stage')).toHaveClass(/stage-black/);
  await expect(frame.locator('.stage img')).toHaveCount(0);
  await expect(frame.locator('.missing')).toHaveCount(0);
  await expect(page.getByTestId('dialogue-text')).toHaveText(
    visibleSegments(story, s)[s.currentSegmentIndex + 1].text
  );

  s.flags.TOWER_SUBROUTE = 'FEIERSTONE';
  s.currentSceneId = 'EP11_TOWER_D_ACT03_SC04';
  s.currentSegmentIndex = visibleSegments(story, s).findIndex((p) => Boolean(p.cg)) - 1;
  await importPlayerState(page, s);
  await expect(cg).toHaveCount(0);
  await page.getByRole('button', { name: '推進對話' }).click();
  await expect(cg).toHaveAttribute('src', /EP11_TOWER_D_ACT03_SC04_CG02\.webp$/);
  await expect.poll(() => cg.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1920);
});

test('Chariot presentation editions are launched through free reading', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  const preview = page.getByText('第十一章第三幕 · 戰車線加冕試閱', { exact: true });
  await expect(preview).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情', exact: true }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();

  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await preview.click();
  const chapter = page.getByRole('button', { name: '動亂方向', exact: true });
  await expect(chapter).toBeVisible();
  for (const name of ['好方向', '普通方向', '壞方向'])
    await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  await chapter.click();
  const frame = page.locator('.game-frame');
  const cg = page.getByTestId('scene-cg');
  await expect(frame).toHaveAttribute('data-scene-id', 'EP11_CHARIOT_ACT03_SC01');

  const answer = page.getByRole('button', { name: '今天先讓我順利加冕嘛。', exact: false });
  for (let i = 0; i < 52; i++) {
    if ((await cg.getAttribute('src'))?.includes('_CG06_UNREST.webp')) break;
    if (await answer.isVisible()) await answer.click();
    else await page.getByRole('button', { name: '推進對話' }).click();
  }
  await expect(cg).toHaveAttribute('src', /EP11_CHARIOT_ACT03_SC02_CG06_UNREST\.webp$/);
});
