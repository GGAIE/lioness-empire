import review from '../../content/reader/immersive-text-v1.json' with { type: 'json' };
import dialogueReview from '../../content/reader/dialogue-polish-v1.5.json' with { type: 'json' };
import ep09DialogueReview from '../../content/reader/dialogue-polish-ep09-v1.json' with { type: 'json' };
import profileReview from '../../content/reader/dialogue-profiles-v1.3.json' with { type: 'json' };
import type { Scene, Story } from './schema';

export const profileDialogueEdits = profileReview.edits;
const profileEditKey = (sceneId: string, segmentId: string) => `${sceneId}/${segmentId}`;
const profileEdits = new Map(
  profileDialogueEdits.map((edit) => [profileEditKey(edit.sceneId, edit.segmentId), edit])
);

export const readerTextEdits = review.edits;
export const dialoguePolishEdits = [...dialogueReview.edits, ...ep09DialogueReview.edits] as Array<{
  sceneId: string;
  segmentId: string;
  from: string;
  to: string;
}>;
export function readerContentVersion(version: string): string {
  const readingRevision = `.${review.revision}.${profileReview.revision}`;
  if (version.endsWith(readingRevision)) return version;
  if (version.endsWith('.' + review.revision)) return version + '.' + profileReview.revision;
  return version + readingRevision;
}

export function readerNames(text: string): string {
  return text
    .replaceAll('奧莉維亞', '奧莉薇雅')
    .replaceAll('莎莉亞', '莎莉雅')
    .replaceAll('塔馬拉', '塔瑪拉')
    .replaceAll('米耶爾', '米椰爾')
    .replaceAll('薩拉菲尼亞', '撒拉非尼亞');
}

export function readerSpeakerLabel(speaker: string | undefined, label: string): string {
  if (speaker === 'PALACE_CLERK' && label === '承辦人') return '內廷承辦人';
  if (speaker === 'NORTH_WING_STEWARD' && ['主管', '內廷主管'].includes(label)) return '北翼主管';
  if (speaker === 'RUENNE_EXILE_DELEGATE' && label === '路恩代表') return '流亡貴族代表';
  if (speaker === 'OLIVIA' && label === '奧莉維亞低聲自語') return '奧莉薇雅（低聲自語）';
  return readerNames(label).replace('・心聲', '（心聲）').replace('（內心）', '（心聲）');
}

// Exact editorial replacements, rather than deleting words such as "故事" or
// "演戲" that also have ordinary meanings inside the story.
export function readerText(sceneId: string, id: string, text: string, choice = false): string {
  const profile = choice ? undefined : profileEdits.get(profileEditKey(sceneId, id));
  if (profile && text === profile.to) return text;
  const reviewed = earlierReaderText(sceneId, id, text, choice);
  if (!profile) return reviewed;
  if (reviewed !== profile.from)
    throw Error(`Character dialogue source needs review: ${sceneId}/${id}`);
  return profile.to;
}

function earlierReaderText(sceneId: string, id: string, text: string, choice: boolean): string {
  const polish = !choice
    ? dialoguePolishEdits.find((e) => e.sceneId === sceneId && e.segmentId === id)
    : undefined;
  if (polish && (text === polish.to || text === readerNames(polish.to)))
    return readerNames(polish.to);
  const edit = readerTextEdits.find(
    (e) => e.sceneId === sceneId && (choice ? e.choiceId === id : e.segmentId === id)
  );
  let reviewed = readerNames(text);
  if (edit) {
    if (text !== edit.to && text !== readerNames(edit.to) && text !== edit.from)
      throw Error(`Reader text needs source review: ${sceneId}/${id}`);
    reviewed = readerNames(edit.to);
  }
  if (!polish) return reviewed;
  if (reviewed !== readerNames(polish.from))
    throw Error(`Dialogue source needs review: ${sceneId}/${id}`);
  return readerNames(polish.to);
}

export function readerScene(scene: Scene): Scene {
  if (scene.status === 'DEMO_ONLY') return scene;
  return {
    ...scene,
    segments: scene.segments.map((p) => ({
      ...p,
      text: readerText(scene.id, p.id, p.text),
      ...(p.speakerLabel ? { speakerLabel: readerSpeakerLabel(p.speaker, p.speakerLabel) } : {}),
    })),
    choices: scene.choices.map((c) => ({ ...c, text: readerText(scene.id, c.id, c.text, true) })),
  };
}

export function prepareReaderStory(story: Story): Story {
  if (profileEdits.size !== profileDialogueEdits.length)
    throw Error('Duplicate character dialogue edit');
  for (const edit of profileDialogueEdits) {
    const segment = story.scenes[edit.sceneId]?.segments.find((s) => s.id === edit.segmentId);
    if (segment?.speaker !== edit.speaker || !['dialogue', 'thought'].includes(segment.kind ?? ''))
      throw Error(`Character dialogue speaker needs review: ${edit.sceneId}/${edit.segmentId}`);
  }
  for (const edit of dialoguePolishEdits) {
    const segment = story.scenes[edit.sceneId]?.segments.find((s) => s.id === edit.segmentId);
    if (!segment || !['dialogue', 'thought'].includes(segment.kind ?? '') || !segment.speaker)
      throw Error(
        `Dialogue review must target a spoken paragraph: ${edit.sceneId}/${edit.segmentId}`
      );
  }
  for (const edit of readerTextEdits) {
    const scene = story.scenes[edit.sceneId];
    const item = edit.choiceId
      ? scene?.choices.find((c) => c.id === edit.choiceId)
      : scene?.segments.find((p) => p.id === edit.segmentId);
    if (!item) throw Error(`Missing reviewed reader text: ${edit.sceneId}`);
  }
  return {
    ...story,
    manifest: { ...story.manifest, version: readerContentVersion(story.manifest.version) },
    characters: Object.fromEntries(
      Object.entries(story.characters).map(([id, name]) => [id, readerSpeakerLabel(id, name)])
    ),
    scenes: Object.fromEntries(
      Object.entries(story.scenes).map(([id, scene]) => [id, readerScene(scene)])
    ),
  };
}

// Only migrate history whose exact original wording is in the reviewed list.
// Unrelated or user-modified historical text remains untouched.
export function reviewedHistoryText(sceneId: string, segmentId: string, text: string): string {
  const immersive =
    readerTextEdits.find(
      (e) => e.sceneId === sceneId && e.segmentId === segmentId && e.from === text
    )?.to ?? text;
  const polished = dialoguePolishEdits.find(
    (e) =>
      e.sceneId === sceneId &&
      e.segmentId === segmentId &&
      readerNames(e.from) === readerNames(immersive)
  );
  const reviewed = readerNames(polished?.to ?? immersive);
  const profile = profileEdits.get(profileEditKey(sceneId, segmentId));
  return profile && reviewed === profile.from ? profile.to : reviewed;
}
