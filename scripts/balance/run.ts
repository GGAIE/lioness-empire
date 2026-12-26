import { spawn } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import type { Run } from './play';

const [mode = 'before', count = '180', concurrency = '10', offset = '0'] = process.argv.slice(2);
const dir = await mkdtemp(join(tmpdir(), 'lioness-balance-'));
const shards = Number(concurrency);
const runs = await Promise.all(
  Array.from({ length: shards }, async (_, index) => {
    const path = join(dir, index + '.json');
    await new Promise<void>((ok, fail) => {
      const child = spawn(
        process.execPath,
        [
          '--import',
          'tsx',
          'scripts/balance/worker.ts',
          mode,
          count,
          String(index),
          String(shards),
          path,
          offset,
        ],
        { stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true }
      );
      child.on('error', fail);
      child.on('exit', (code) =>
        code === 0 ? ok() : fail(Error('Worker ' + index + ' exited ' + code))
      );
    });
    return JSON.parse(await readFile(path, 'utf8')) as Run[];
  })
);
const rows = runs.flat();
await writeFile(resolve(dir, mode + '.json'), JSON.stringify(rows));
await writeFile(
  resolve(tmpdir(), 'lioness-balance-' + mode + '.path'),
  resolve(dir, mode + '.json')
);
console.log(mode, rows.length, resolve(dir, mode + '.json'));
