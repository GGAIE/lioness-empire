import { mkdir, readFile, writeFile, cp } from 'node:fs/promises';
import { resolve } from 'node:path';
import { loadContent, root, readJson } from './load-content';
import { prepareReaderStory } from '../packages/narrative-core/reader-text';
import { validateStory } from '../packages/narrative-core/validate';
import { auditSpeakers } from './speaker-annotations';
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
  'episodes/ep10/chapter.json',
];
const pack = (await readJson(files[3])) as { scenes: unknown[] };
pack.scenes = Object.values(reader.scenes).filter((s) => s.chapter === 'EP10');
for (const dir of ['apps/web-vn/public', 'dist']) {
  for (const path of files) {
    const target = resolve(root, dir, 'content', path);
    const data =
      path === files[0] ? reader.manifest : path === files[3] ? pack : await readJson(path);
    await writeFile(target, JSON.stringify(data, null, 2) + '\n');
  }
  await cp(resolve(root, 'assets/cg/ep10/act04'), resolve(root, dir, 'assets/cg/ep10/act04'), {
    recursive: true,
  });
}
await writeFile(
  resolve(root, 'docs/speaker-audit-report.json'),
  JSON.stringify(audit, null, 2) + '\n'
);
console.log('Published new reader content and 79 original CGs to local preview.');
