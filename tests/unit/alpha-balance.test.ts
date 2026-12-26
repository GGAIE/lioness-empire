import { expect, it } from 'vitest';
import { loadContent } from '../../scripts/load-content';
import { applyAlphaBalance } from '../../packages/narrative-core/alpha-balance';
import { choiceUnavailableReason, initialState } from '../../packages/narrative-core/engine';

it('applies only audited deltas and can load the original values for comparison', async () => {
  const before = await loadContent({ balance: false });
  const after = await loadContent();
  const clone = structuredClone(before.scenes);
  applyAlphaBalance(clone);
  applyAlphaBalance(clone);
  expect(clone).toEqual(after.scenes);
  expect(after.endings).toEqual(before.endings);
  expect(after.scenes.EP10_CHARIOT_ACT05_SC06.completionEffects?.effects[0]).toEqual({
    type: 'points',
    delta: 40,
  });
  expect(before.scenes.EP10_CHARIOT_ACT05_SC06.completionEffects?.effects[0]).toEqual({
    type: 'points',
    delta: 160,
  });
});

it('provides a legal neutral political event choice at one political point and unrest 90', async () => {
  const story = await loadContent();
  const state = initialState(story);
  Object.assign(state.campaign!, { politicalPoints: 1, unrest: 90 });
  for (const event of story.manifest.politicalEvents!) {
    expect(
      story.scenes[event.decision].choices.some(
        (choice) =>
          !choiceUnavailableReason(state, choice) &&
          choice.effects.every(
            (effect) =>
              !('delta' in effect) ||
              (effect.type === 'points' && effect.delta >= 0) ||
              (effect.type === 'unrest' && effect.delta <= 0)
          )
      ),
      event.id
    ).toBe(true);
  }
});
