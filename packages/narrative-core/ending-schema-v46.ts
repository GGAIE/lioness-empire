import { z } from 'zod';
import { POLITICAL_POINTS_MAX } from './resource-limits';

export const TowerEndingOutcomeV46 = z.enum(['RESTORATION', 'SOUTHERN_REGIME', 'DEATH_XIII']);

/** Save-compatible terminal snapshot. Written once, after the real EP11 finale. */
export const EndingSnapshotV46Schema = z
  .object({
    version: z.literal('4.6'),
    sourceSceneId: z.string(),
    route: z.enum(['STAR', 'CHARIOT', 'TOWER']),
    origin: z.enum(['SACRED', 'WORLD']),
    PS: z.number().int().positive().max(POLITICAL_POINTS_MAX),
    UNREST: z.number().int().min(0).max(100),
    A: z.number().int().min(0).max(7),
    S: z.number().int().min(0).max(6),
    T: z.number().int().min(0).max(6),
    F: z.number().int().min(0).max(10),
    towerOutcome: TowerEndingOutcomeV46.optional(),
  })
  .strict()
  .superRefine((s, c) => {
    if (
      (s.route === 'STAR' && s.origin !== 'SACRED') ||
      (s.route === 'CHARIOT' && s.origin !== 'WORLD') ||
      (s.route === 'TOWER') !== Boolean(s.towerOutcome)
    )
      c.addIssue({ code: 'custom', message: 'Invalid ending worldline or Tower outcome' });
  });
export type EndingSnapshotV46 = z.infer<typeof EndingSnapshotV46Schema>;
