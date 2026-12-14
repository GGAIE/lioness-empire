import { expect, test } from '@playwright/test';
import { loadReaderContent } from '../../scripts/load-content';
import {
  initialState,
  visibleSegments,
  continueChapter,
} from '../../packages/narrative-core/engine';
import { importPlayerState } from '../helpers/import-player-state';

test('offers a side act only at a real contextual transition, settles it, and resumes the main story', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const anchor = 'EP04_ACT03_SC02_COMMON';
  const s = initialState({ ...story, manifest: { ...story.manifest, start: anchor } });
  s.campaign!.politicalPoints = 65;
  s.campaign!.unrest = 30;
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  await importPlayerState(page, s);
  const cue = page.locator('#dialogue-character-event');
  await expect(cue).toHaveCount(0);
  await page.getByRole('button', { name: '繼續 →', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '角色邀請' });
  await expect(dialog).toBeVisible();
  const text = await dialog.innerText();
  const event = story.manifest.randomActs!.find((e) => text.includes(e.title))!;
  expect(event.id).toMatch(/^A-R0[12]$/);
  const outcome = event.outcomes.find((o) => o.success)!;
  await dialog.getByRole('button', { name: '接受邀請', exact: true }).click();
  const frame = page.locator('.game-frame');
  await expect(frame).toHaveAttribute('data-scene-id', event.entry);
  await expect(cue).toHaveText('✦角色事件');
  await expect(page.getByTestId('scene-cg')).toHaveAttribute('src', /random-acts\/a-r0[12]\//);
  const points = page.locator('.shell > .resource-hud').getByTestId('political-points');
  const resume = page.getByRole('button', { name: '返回主線 →', exact: true });
  let choices = 0;
  for (let i = 0; i < 65 && !(await resume.isVisible()); i++) {
    const id = (await frame.getAttribute('data-scene-id'))!;
    const scene = story.scenes[id];
    if (scene.kind === 'choice') {
      const option = scene.choices.find(
        (c) => c.id === (choices === 0 ? outcome.first : outcome.second)
      )!;
      const button = page.getByRole('button', { name: option.text });
      if (await button.isVisible()) {
        await button.click();
        choices++;
        continue;
      }
    }
    await page.getByRole('button', { name: '推進對話', exact: true }).click();
  }
  expect(choices).toBe(2);
  await expect(cue).toBeVisible();
  await expect(page.getByRole('region', { name: '角色事件結算' })).toContainText('委託完成');
  await expect(page.getByRole('region', { name: '角色事件結算' })).toContainText('CLEAR +1');
  await expect(points).toHaveText('65');
  await resume.click();
  await expect(frame).toHaveAttribute('data-scene-id', story.scenes[anchor].next!);
  await expect(cue).toHaveCount(0);
  await expect(points).toHaveText('65');
});

test('opens Tower C from the existing act boundary, plays the closed door, then continues into Elia’s rescue', async ({
  page,
}) => {
  test.setTimeout(90000);
  const story = await loadReaderContent();
  await page.goto('/');
  await page.getByRole('button', { name: '設定', exact: true }).click();
  await page.getByRole('slider', { name: '逐字間隔（0 為立即顯示）' }).fill('0');
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  const s = initialState({
    ...story,
    manifest: { ...story.manifest, start: 'EP10_TOWER_ACT01_COMMON_SC04_OLIVIA' },
  });
  s.politicalRoute = s.campaign!.politicalRoute = 'SACRED';
  s.flags.EP_INTERLUDE_EAST_ALARM_EAST_RESCUE = 'HELD';
  s.clear.shalia = s.clear.finley = 0;
  s.clear.tamara = 6;
  s.campaign!.politicalPoints = 65;
  s.campaign!.unrest = 70;
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 1;
  s.campaign!.upkeep = [{ chapter: 'EP10', cost: 10, unrest: 70 }];
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  await importPlayerState(page, s);
  await page.getByRole('button', { name: '進入第二幕 →', exact: true }).click();
  const frame = page.locator('.game-frame'),
    cg = page.getByTestId('scene-cg');
  await expect(frame).toHaveAttribute('data-scene-id', 'EP10_TOWER_ACT02_C_SC01');
  const entered = continueChapter(story, s);
  const ending = {
    ...entered,
    currentSceneId: 'EP10_TOWER_ACT02_C_SC03',
    flags: { ...entered.flags, OLIVIA_CAPTURED: true },
  };
  ending.currentSegmentIndex = visibleSegments(story, ending).length - 2;
  await importPlayerState(page, ending);
  await expect(cg).toHaveAttribute('src', /C_SC03_IMG02_v1\.0\.webp$/);
  await page.getByRole('button', { name: '推進對話', exact: true }).click();
  await expect(cg).toHaveCount(0);
  await expect(page.getByTestId('dialogue-text')).toHaveText('');
  const last = page.getByRole('alertdialog', { name: '章末結算提醒' });
  await last.getByRole('button', { name: '確認結算資訊' }).click();
  await page.getByRole('button', { name: '進入第十一章 →', exact: true }).click();
  const start = page.getByRole('alertdialog', { name: '章初結算通知' });
  await expect(start).toContainText('65 − 10 = 55');
  await start.getByRole('button', { name: '確認結算資訊' }).click();
  await expect(frame).toHaveAttribute('data-scene-id', 'EP11_TOWER_D_ACT01_SC01');
  await expect(frame.locator('.speaker-line > span')).toHaveText('艾莉');
  await expect(page.getByTestId('dialogue-text')).toHaveText('「兩位，該起床了。」');
  await expect(page.getByRole('region', { name: '結局' })).toHaveCount(0);
  await expect(cg).toHaveAttribute('src', /EP11_TOWER_D_ACT01_SC01_CG01.webp$/);
});

test('free mode lists the twelve optional stories and explicit three Tower previews without modifying a campaign', async ({
  page,
}) => {
  await page.goto('/');
  await page.getByRole('button', { name: '其他選項', exact: true }).click();
  await page.getByLabel('劇情密碼').fill('best');
  await page.getByRole('button', { name: '解鎖劇情' }).click();
  await page.getByRole('button', { name: '關閉視窗', exact: true }).click();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByText('角色隨機事件 · 試閱', { exact: true }).click();
  await page.getByRole('button', { name: '卡森・羅伯卡特事件', exact: true }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute('data-scene-id', 'RANDOM_A_R03_SC01');
  await page.getByRole('button', { name: '返回標題' }).click();
  await expect(page.getByRole('button', { name: '繼續遊戲' })).toBeDisabled();
  await page.getByRole('button', { name: '章節目錄', exact: true }).click();
  await page.getByText('高塔線第二幕 · 分歧試閱', { exact: true }).click();
  await page.getByRole('button', { name: '芬利前情', exact: true }).click();
  await expect(page.locator('.game-frame')).toHaveAttribute(
    'data-scene-id',
    'EP10_TOWER_ACT02_B_SC01'
  );
  await page.getByRole('button', { name: '返回標題' }).click();
  await expect(page.getByRole('button', { name: '繼續遊戲' })).toBeDisabled();
});


