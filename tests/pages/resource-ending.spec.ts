import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import { initialState, visibleSegments } from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';
test('zero political points returns directly to title, without legacy VI text, card, or revival', async ({
  page,
}) => {
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const scene = story.scenes.EP04_ACT02_SC06;
  const state = initialState({ ...story, manifest: { ...story.manifest, start: scene.id } });
  state.campaign!.politicalPoints = 10;
  state.currentSegmentIndex = visibleSegments(story, state).length - 1;
  await importPlayerState(page, state);
  await page.getByRole('button', { name: scene.choices[0].text }).click();
  await expect(page.getByRole('navigation', { name: '主選單' })).toBeVisible();
  await expect(page.getByRole('button', { name: '繼續遊戲', exact: true })).toBeDisabled();
  await expect(page.getByTestId('dialogue-text')).toHaveCount(0);
  await expect(page.getByText('停一下。你是不是玩錯了？', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '結局', exact: true }).click();
  const gallery = page.getByRole('dialog');
  await expect(gallery.locator('.arcana-card')).toHaveCount(22);
  await expect(gallery.locator('[data-unlocked=true]')).toHaveCount(0);
  await expect(gallery.locator('.arcana-count')).toContainText('0 / 22 已收藏');
  await expect(gallery.locator('[data-arcana-number="6"]')).toHaveAttribute(
    'data-ending-id',
    'T03'
  );
  await expect(gallery.locator('[data-arcana-number="6"]')).toHaveAttribute(
    'data-unlocked',
    'false'
  );
  await expect(gallery.getByText('被寫回條約', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: '繼續遊戲', exact: true })).toBeDisabled();
});
test('prior T01 collection remains visible across reload', async ({
  page,
}, info) => {
  await page.goto('/');
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.getByRole('dialog').locator('.arcana-card')).toHaveCount(22);
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('lioness-empire-html5-v1', 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const database = request.result;
      const transaction = database.transaction('preferences', 'readwrite');
      transaction.objectStore('preferences').put(
        { read: [], cg: [], endings: ['ARCANA_13'], chapters: [] }, 'meta'
      );
      transaction.oncomplete = () => { database.close(); resolve(); };
      transaction.onerror = () => { database.close(); reject(transaction.error); };
    };
  }));
  await page.reload();
  await page.getByRole('button', { name: '結局', exact: true }).click();
  const g = page.getByRole('dialog');
  await expect(g.locator('[data-ending-id=T01]')).toHaveAttribute('data-unlocked', 'true');
  await expect(g.locator('[data-ending-id=T01]')).toContainText('王國的最後一天');
  await expect(g.locator('.arcana-count')).toContainText('1 / 22 已收藏');
  await expect(g.locator('[data-arcana-number="8"]')).toContainText('力量');
  await expect(g.locator('[data-arcana-number="11"]')).toContainText('正義');
  await page.screenshot({
    path: `test-results/ending-v46-${info.project.name}.png`,
    animations: 'disabled',
  });
  await page.reload();
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.getByRole('dialog').locator('.arcana-count')).toContainText('1 / 22 已收藏');
});


test('published T01 playback collects the card only after the EP12 closing line', async ({ page }) => {
  const story = await loadReaderContent();
  const previous = story.scenes.EP11_TOWER_D_ACT01_SC04;
  const endingId = 'EP12_TOWER_T01_TEST';
  const finale = {
    ...previous,
    id: 'EP11_TOWER_D_ACT05_TEST',
    act: 'ACT05',
    planNodeId: 'EP11_ACT05',
    segments: [{ id: 'L001', text: '第十一章終場測試。' }],
    completionFlags: undefined,
    endingV46TowerOutcome: 'DEATH_XIII',
    completion: {
      title: '第十一章完',
      scope: 'CHAPTER',
      nextChapterId: 'EP12',
      nextSceneId: endingId,
      continueLabel: '進入第十二章',
      policy: 'NO_SCORING',
    },
  };
  const ending = {
    ...previous,
    id: endingId,
    chapter: 'EP12',
    sceneNumber: 1,
    planNodeId: 'EP12_ACT01',
    completionFlags: undefined,
    completion: undefined,
    requirePositivePoliticalPoints: undefined,
    specialEnding: 'ARCANA_13',
    segments: [
      { id: 'L001', text: '終場開頭測試。' },
      { id: 'L002', text: '終場末句測試。' },
    ],
  };
  await page.route('**/content/manifests/story.json', async (route) => {
    const response = await route.fetch();
    const manifest = await response.json();
    Object.assign(manifest.chapters.find((entry: { id: string }) => entry.id === 'EP12'), {
      entry: endingId, file: 'episodes/ep12/chapter.json', status: 'DRAFT_AVAILABLE',
    });
    await route.fulfill({ response, json: manifest });
  });
  await page.route('**/content/episodes/ep11/chapter.json', async (route) => {
    const response = await route.fetch();
    const pack = await response.json();
    pack.scenes.push(finale);
    await route.fulfill({ response, json: pack });
  });
  await page.route('**/content/episodes/ep12/chapter.json', (route) =>
    route.fulfill({
      json: {
        schemaVersion: 1, id: 'EP12', version: '1.0.0', status: 'DRAFT',
        source: 'Ending playback test', scenes: [ending],
      },
    })
  );

  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const state = initialState(story);
  state.currentSceneId = finale.id;
  state.politicalRoute = state.campaign!.politicalRoute = 'SACRED';
  state.tarotRoute = state.campaign!.tarotRoute = 'TOWER';
  Object.assign(state.campaign!, { chapter: 'EP11', act: 5, politicalPoints: 100, unrest: 82 });
  Object.assign(state.flags, {
    TOWER_SUBROUTE: 'FEIERSTONE',
    EP10_TOWER_ACT02_BRANCH: 'C',
    EP10_TOWER_ACT02_S: 0,
    EP10_TOWER_ACT02_F: 0,
    EP11_TOWER_ELIA_SAFEHOUSE_ESTABLISHED: true,
  });
  await importPlayerState(page, state);
  await page.getByRole('alertdialog', { name: '章末結算提醒' })
    .getByRole('button', { name: '確認結算資訊' }).click();
  await page.getByRole('button', { name: '進入第十二章 →', exact: true }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', endingId);
  await expect(page.getByRole('alertdialog', { name: '章初結算通知' })).toHaveCount(0);
  await expect(page.locator('.shell > .resource-hud').getByTestId('political-points')).toHaveText('100');
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.locator('[data-ending-id=T01]')).toHaveAttribute('data-unlocked', 'false');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(page.getByRole('region', { name: '結局' })).toContainText('王國的最後一天');
  await page.getByRole('button', { name: '返回主畫面 →', exact: true }).click();
  await page.getByRole('button', { name: '結局', exact: true }).click();
  await expect(page.locator('[data-ending-id=T01]')).toHaveAttribute('data-unlocked', 'true');
  await expect(page.locator('.arcana-count')).toContainText('1 / 22 已收藏');
});
