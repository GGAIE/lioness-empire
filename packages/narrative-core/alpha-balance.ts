import overrides from './alpha-balance.json';
import type { Scene } from './schema';

/** The original source values are the rollback baseline. Staged content can already be balanced. */
export function applyAlphaBalance(scenes: Record<string, Scene>) {
  for (const row of overrides) {
    let node: unknown = scenes[row.scene];
    for (const part of row.path) {
      if (!node || typeof node !== 'object' || !Object.hasOwn(node, part)) {
        node = undefined;
        break;
      }
      node = (node as Record<string | number, unknown>)[part];
    }
    const effect = node as { type?: string; delta?: number; key?: string } | undefined;
    if (
      !effect ||
      effect.type !== row.type ||
      effect.key !== row.key ||
      (effect.delta !== row.before && effect.delta !== row.after)
    )
      throw Error('Alpha balance source mismatch: ' + row.scene + '/' + row.path.join('/'));
    effect.delta = row.after;
  }
}
