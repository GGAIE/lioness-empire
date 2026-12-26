import { readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { loadContent } from '../load-content';
import { play, type Run } from './play';
import { endingCatalogV46 } from '../../packages/narrative-core/ending-v46';

const story = await loadContent();
const output = resolve('docs/balance/ending_witnesses.json');
const trials: Run[] = [];
for (const name of ['after-release', 'after-final', 'after']) {
  try {
    const file = await readFile(resolve(tmpdir(), 'lioness-balance-' + name + '.path'), 'utf8');
    trials.push(...JSON.parse(await readFile(file, 'utf8')));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}
const results: Record<string, Run & { directives?: Record<string, string> }> = {};
const formal = new Set([...endingCatalogV46.map((x) => x.id), 'GAME_OVER', 'RETURN_TO_TITLE']);
for (const sample of trials) {
  if (results[sample.ending] || !formal.has(sample.ending) || sample.strategy === 'noRandom')
    continue;
  const replay = play(story, sample.route, sample.strategy, sample.seed, undefined, true);
  if (replay.ending === sample.ending) results[replay.ending] = replay;
}

const choices = new Map(
  Object.entries({
    EP07_ACT03_SC08_S: 'A',
    EP07_ACT05_SC04_S_N08_COMMON: 'C',
    EP08_ACT03_SC02_S: 'B',
    EP08_ACT03_SC03_S_C05_COMMON: 'A',
    EP08_ACT03_SC05_S_C07_COMMON: 'B',
    EP08_ACT04_SC01_S_F01_COMMON: 'A',
    EP08_ACT04_SC02_S_F03_COMMON: 'B',
    EP08_ACT04_SC05_S_F10_COMMON: 'A',
    EP08_ACT04_SC05_S_F11_COMMON: 'A',
    EP08_ACT05_SC01_S_FL01_COMMON: 'A',
    EP10_STAR_ACT03_SC03B: 'A',
  })
);
for (const event of story.manifest.randomActs ?? []) {
  const success = event.outcomes.find((r) => r.success);
  if (!success) continue;
  for (const scene of Object.values(story.scenes).filter((s) => s.randomActId === event.id)) {
    const matched = scene.choices.find((c) =>
      c.effects.some(
        (e) =>
          e.type === 'flag' &&
          ((e.key === event.choices[0] && e.value === success.first) ||
            (e.key === event.choices[1] && e.value === success.second))
      )
    );
    if (matched) choices.set(scene.id, matched.id);
  }
}
for (let seed = 202612260; !results.S08 && seed < 202612650; seed++) {
  const run = play(story, 'STAR', 'military', seed, choices);
  if (run.ending === 'S08') {
    const witness = play(story, 'STAR', 'military', seed, choices, true);
    if (witness.ending !== 'S08') throw Error('Full replay diverged');
    results.S08 = { ...witness, directives: Object.fromEntries(choices) };
    console.log('S08 replay verified:', seed, witness.final);
  }
}
const abandon = new Map([
  ['EP06_ACT06_SC07', 'C'],
  ['EP06_ACT06_SC07_ABANDON', 'CONFIRM'],
]);
const returnToTitle = play(story, 'STAR', 'perfect', 202612260, abandon, true);
if (returnToTitle.ending !== 'RETURN_TO_TITLE')
  throw Error('Existing voluntary ending did not replay');
results.RETURN_TO_TITLE = { ...returnToTitle, directives: Object.fromEntries(abandon) };

for (const route of ['STAR', 'CHARIOT'] as const) {
  for (let seed = 202612260; seed < 202612310; seed++) {
    const witness = play(story, route, 'noRandom', seed, undefined, true, true);
    const branched = witness.decisions?.some((key) => /^(RANDOM_|RPE)/.test(key));
    if (!branched && ['S07', 'C07'].includes(witness.ending)) {
      results['NO_RANDOM_' + route] = witness;
      break;
    }
  }
}
await writeFile(output, JSON.stringify(results, null, 2) + '\n');
console.log('Witnesses', Object.keys(results).sort().join(','));
