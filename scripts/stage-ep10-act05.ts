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
const files = ['manifests/story.json', 'manifests/assets.json', 'characters/index.json'];
for (const dir of ['apps/web-vn/public', 'dist']) {
  for (const path of files) {
    const target = resolve(root, dir, 'content', path);
    const data = path === files[0] ? reader.manifest : await readJson(path);
    await writeFile(target, JSON.stringify(data, null, 2) + '\n');
  }
  for (const chapter of reader.manifest.chapters.filter((c) => c.file)) {
    const pack = (await readJson(chapter.file!)) as { scenes: unknown[] };
    pack.scenes = Object.values(reader.scenes).filter((s) => s.chapter === chapter.id);
    await writeFile(
      resolve(root, dir, 'content', chapter.file!),
      JSON.stringify(pack, null, 2) + '\n'
    );
  }
  await cp(resolve(root, 'assets/cg/ep10/act05'), resolve(root, dir, 'assets/cg/ep10/act05'), {
    recursive: true,
  });
}
await writeFile(
  resolve(root, 'docs/speaker-audit-report.json'),
  JSON.stringify(audit, null, 2) + '\n'
);
console.log('Published new reader content and 75 original CGs to local preview.');
