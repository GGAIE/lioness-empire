import { beforeAll, expect, it } from 'vitest';
import { loadReaderContent } from '../../scripts/load-content';
import {
  applyEffects,
  initialState,
  markRead,
  visibleSegments,
  choiceUnavailableReason,
} from '../../packages/narrative-core/engine';
import { createCampaign, payDecision } from '../../packages/narrative-core/campaign';
import { StateSchema } from '../../packages/narrative-core/schema';
import { restoreSave } from '../../apps/web-vn/src/storage/saves';
import { POLITICAL_POINTS_MAX } from '../../packages/narrative-core/resource-limits';
let story: Awaited<ReturnType<typeof loadReaderContent>>;
beforeAll(async () => {
  story = await loadReaderContent();
});
it('caps every direct gain, discards overflow, and leaves zero, unrest, initial values and old score unchanged', () => {
  const state = initialState(story);
  expect(state.campaign!.politicalPoints).toBe(50);
  expect(state.campaign!.unrest).toBe(30);
  expect(story.plan!.rules.resource.maximum).toBe(POLITICAL_POINTS_MAX);
  state.campaign!.politicalPoints = 980;
  const earned = applyEffects(state, [{ type: 'points', delta: 200 }]);
  expect(earned.campaign!.politicalPoints).toBe(1000);
  expect(earned.campaign!.unrest).toBe(30);
  expect(earned.politicalScore).toBe(state.politicalScore);
  expect(applyEffects(earned, [{ type: 'points', delta: 10 }]).campaign!.politicalPoints).toBe(
    1000
  );
  expect(applyEffects(earned, [{ type: 'points', delta: -15 }]).campaign!.politicalPoints).toBe(
    985
  );
  const invalid = { ...earned, campaign: { ...earned.campaign!, politicalPoints: 1001 } };
  expect(StateSchema.safeParse(invalid).success).toBe(false);
  expect(() => createCampaign(story.plan!, { politicalPoints: 1001, unrest: 30 })).toThrow();
});
it('caps the actual one-time +160 Chariot reward and never gives overflow back', () => {
  const s = initialState(story);
  s.politicalRoute = s.campaign!.politicalRoute = 'WORLD';
  s.tarotRoute = s.campaign!.tarotRoute = 'CHARIOT';
  s.campaign!.chapter = 'EP10';
  s.campaign!.act = 5;
  s.campaign!.politicalPoints = 950;
  s.flags.CHURCH_PUBLIC_SUPPORT_OLIVIA = true;
  s.flags.HOLY_LIGHT_PUBLIC_SUPPORT_PROMISED = true;
  s.flags.EP10_CHARIOT_ANTI_CENTRALIZATION_PLEDGE = true;
  s.flags.EP10_CHARIOT_GREAT_LORDS_SUPPORT = true;
  s.flags.HEBE_SC09_OUTCOME = 'GOOD';
  for (const k of ['01', '02', '03']) {
    s.flags['EP10_CHARIOT_M03_' + k + '_PICK'] = 'A';
    s.flags['EP10_CHARIOT_M04_' + k + '_PICK'] = 'A';
  }
  s.currentSceneId = 'EP10_CHARIOT_ACT05_SC06';
  s.currentSegmentIndex = visibleSegments(story, s).length - 1;
  const paid = markRead(story, s);
  expect(paid.campaign!.politicalPoints).toBe(1000);
  expect(paid.flags.CHARIOT_EP10_REWARD_PAID).toBe(true);
  const spent = applyEffects(paid, [{ type: 'points', delta: -30 }]);
  expect(markRead(story, spent).campaign!.politicalPoints).toBe(970);
  expect(restoreSave(paid, story).state).toEqual(paid);
});
it('keeps the chapter settlement batch atomic and sandbox decision cap in sync', () => {
  const s = initialState(story);
  s.campaign!.politicalPoints = 990;
  const scene = {
    ...story.scenes[s.currentSceneId],
    segments: [{ id: 'L001', kind: 'narration' as const, text: 'test' }],
    completionEffects: {
      when: { path: 'flags.POLITICAL_POINTS_EXHAUSTED', op: 'eq' as const, value: false },
      effects: [{ type: 'points' as const, delta: 100 }],
    },
    settlements: [
      {
        when: { path: 'flags.POLITICAL_POINTS_EXHAUSTED', op: 'eq' as const, value: false },
        effects: [{ type: 'points' as const, delta: -15 }],
      },
    ],
  };
  const result = markRead({ ...story, scenes: { ...story.scenes, [scene.id]: scene } }, s);
  expect(result.campaign!.politicalPoints).toBe(1000);
  const sandbox = {
    ...createCampaign(story.plan!, { politicalPoints: 990, unrest: 30 }),
    chapter: 'EP04',
    act: 2,
  };
  const gained = payDecision(sandbox, story.plan!, {
    id: 'cap',
    cost: 5,
    resourceGain: 100,
    unrestDelta: 1,
  });
  expect(gained.state.politicalPoints).toBe(1000);
  expect(gained.state.unrest).toBe(31);
});
it('migrates only valid over-cap legacy balances and retains original input and other state', () => {
  const state = initialState(story);
  state.contentVersion = '0.40.0-ending-framework-v4.6.reader-v1';
  state.campaign!.politicalPoints = 1260;
  const before = structuredClone(state),
    result = restoreSave(state, story);
  expect(state).toEqual(before);
  expect(result.state.campaign!.politicalPoints).toBe(1000);
  expect(result.notices.join()).toContain('1260 超過新版上限');
  expect(result.state).toEqual({
    ...before,
    contentVersion: story.manifest.version,
    campaign: { ...before.campaign!, politicalPoints: 1000 },
  });
});
