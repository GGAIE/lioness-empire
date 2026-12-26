import { loadContent } from '../load-content';
import { play, routes, strategies } from './play';
import { writeFileSync } from 'node:fs';
const [version, count, shard, shards, output, offset = '0'] = process.argv.slice(2);
const story = await loadContent({ balance: version.startsWith('after') });
const rows = [];
const samples = Number(count);
for (let i = Number(shard); i < samples * 30; i += Number(shards)) {
  const group = Math.floor(i / samples);
  rows.push(
    play(
      story,
      routes[Math.floor(group / 10)],
      strategies[group % 10],
      202612260 + Number(offset) + (i % samples)
    )
  );
}
writeFileSync(output, JSON.stringify(rows));
