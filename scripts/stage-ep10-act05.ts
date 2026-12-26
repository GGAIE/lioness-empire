import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadContent, root, readJson } from './load-content';
import { prepareReaderStory } from '../packages/narrative-core/reader-text';
import { validateStory } from '../packages/narrative-core/validate';
import { auditSpeakers } from './speaker-annotations';
const args = process.argv.slice(2);
const cgRoots = args.includes('--data-only') ? [] : args.length ? args : ['ep10/act05'];
const story = await loadContent(),
  report = validateStory(story),
  audit = auditSpeakers(story),
  reader = prepareReaderStory(story);
if (report.errors.length || audit.errors.length)
  throw Error(JSON.stringify([report.errors, audit.errors]));
const files = [
  'manifests/story.json',
  'manifests/assets.json',
  'characters/index.json',
  'endings/rules.json',
  ...(story.manifest.planningFile ? [story.manifest.planningFile] : []),
];
for (const dir of ['apps/web-vn/public', 'dist']) {
  for (const path of files) {
    const target = resolve(root, dir, 'content', path);
    const data = path === files[0] ? reader.manifest : await readJson(path);
    await writeFile(target, JSON.stringify(data, null, 2) + '\n');
  }
  for (const chapter of reader.manifest.chapters.filter((c) => c.file)) {
    const pack = (await readJson(chapter.file!)) as { scenes: unknown[] };
    pack.scenes = Object.values(reader.scenes).filter((s) => s.chapter === chapter.id);
    await mkdir(resolve(root, dir, 'content', chapter.file!, '..'), { recursive: true });
    await writeFile(
      resolve(root, dir, 'content', chapter.file!),
      JSON.stringify(pack, null, 2) + '\n'
    );
  }
  for (const path of cgRoots) {
    const asset = 'assets/cg/' + path;
    await cp(resolve(root, asset), resolve(root, dir, asset), { recursive: true });
  }
}
await writeFile(
  resolve(root, 'docs/speaker-audit-report.json'),
  JSON.stringify(audit, null, 2) + '\n'
);
console.log(
  cgRoots.length
    ? 'Staged reader content and original CGs for ' + cgRoots.join(', ') + '.'
    : 'Staged reader data only.'
);
