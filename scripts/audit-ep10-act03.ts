import { loadContent, root } from './load-content';
import { validateStory } from '../packages/narrative-core/validate';
import { prepareReaderStory } from '../packages/narrative-core/reader-text';
import { auditSpeakers } from './speaker-annotations';
const story = await loadContent(),
  v = validateStory(story),
  r = prepareReaderStory(story),
  a = auditSpeakers(story);
const n = Object.values(r.scenes).filter((s) => s.status !== 'DEMO_ONLY');
const re =
  /\bACT\b|ACT\s*\d|\bEP\d|\bSC\d|\bCG\b|上一章|下一章|本章|上一幕|下一幕|本幕|畫面轉到|分支合流|SOURCE_REQUIRED|PROPOSAL|鏡頭|畫面漸暗|\bCUT TO BLACK\b|^\s*(?:(?:轉場|演出備註|音效|畫面指示)[：:]|(?:淡出|淡入|切黑|畫面漸黑|FADE (?:IN|OUT|TO BLACK))[。.!！]?\s*$)/iu;
console.log({
  nodes: Object.keys(r.scenes).length,
  segments: n.reduce((a, s) => a + s.segments.length, 0),
  choices: n.reduce((a, s) => a + s.choices.length, 0),
  assets: story.assets.length,
  errors: v.errors,
  speakers: a.errors,
  outOfStory: n.flatMap((s) =>
    [...s.segments, ...s.choices].filter((i) => re.test(i.text)).map((i) => [s.id, i.text])
  ),
});
