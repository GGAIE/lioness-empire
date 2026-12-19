import type { Scene } from './schema';

// An authored scene root includes its choices and branch responses. Keep these
// cues separate from completion receipts: the player sees them before settling.
const eventSceneRoots = [
  // F1: research offer and conclusion.
  'EP04_ACT02_SC06',
  'EP04_ACT04_SC05',
  // T1 and S1: housing and handover of Ruennian exiles.
  'EP05_ACT05_SC01',
  'EP05_ACT05_SC04',
  // F2: the two ledgers and Finley's investigation.
  'EP05_ACT05_SC02',
  'EP06_ACT03_SC01',
  'EP06_ACT03_SC02',
  'EP06_ACT03_SC03',
  'EP06_ACT03_SC04',
  'EP06_ACT03_SC05',
  // A1: disaster inspection and arrangements for relief.
  'EP06_ACT02_SC02',
  'EP06_ACT02_SC03',
  'EP06_ACT02_SC04',
  'EP06_ACT02_SC05',
  // S2 and F3: refugee shelter and academy authorization.
  'EP06_ACT04_SC02',
  'EP06_ACT04_SC04',
  // Tamara's gate assignment and the joint T2/F4 report and investigation.
  'EP06_ACT04_SC03',
  'EP07_ACT01_SC05_S',
  'EP07_ACT01_SC05_W',
  'EP07_ACT05_SC03_S',
  'EP07_ACT05_SC03_W',
  'EP07_ACT05_SC04_S',
  'EP07_ACT05_SC04_W',
  // S3: Shalia's meeting about the exiles and its two outcomes.
  'EP07_ACT02_SC02_S',
  'EP07_ACT02_SC02_W',
  // A2: local assistance in the Sacred and World storylines.
  'EP07_ACT03_SC08_S_C11',
  'EP07_ACT05_SC01_W',
  // A3: Sacred local authority case, or the World advance notice and reply.
  'EP08_ACT03_SC02_S',
  'EP08_ACT03_SC03_S',
  'EP08_ACT03_SC04_S',
  'EP08_ACT03_SC05_S',
  'EP08_ACT03_SC01_W_N01_A',
  'EP08_ACT03_SC01_W_N01_B',
  'EP08_ACT03_SC04_W_NOTICE_SUCCESS',
  'EP08_ACT03_SC04_W_NOTICE_FAILURE',
  // Shalia's relief and recovery arrangements.
  'EP08_ACT04_SC05_S',
  'EP08_ACT04_SC05_W_EVENT',
  'EP08_ACT04_SC05_W_SETTLEMENT',
  // F5: separate requests in both storylines.
  'EP08_ACT05_SC01_S_FL01_COMMON',
  'EP08_ACT05_SC01_S_F5',
  'EP08_ACT05_SC03_W',
  // Finley's coordination of the magic faction seats.
  'EP10_STAR_ACT03_SC02',
  'EP10_STAR_ACT03_SC03A',
  'EP10_STAR_ACT03_SC03B',
  'EP10_STAR_ACT03_SC04B',
  'EP10_STAR_ACT03_SC05B',
  'EP10_STAR_ACT03_SC06B',
  'EP10_STAR_ACT03_SC07B',
  // A4: update on the Nils investigation.
  'EP10_STAR_ACT05_SC07',
  // EP11: the Nils findings and Alinda's family case.
  'EP11_STAR_ACT01_SC02',
  'EP11_STAR_ACT01_SC03',
  'EP11_CHARIOT_ACT01_SC02',
  'EP11_CHARIOT_ACT01_SC03',
  'EP11_CHARIOT_ACT01_SC04',
  'EP11_CHARIOT_ACT01_SC05',
  'EP11_CHARIOT_ACT01_SC06',
  'EP11_CHARIOT_ACT01_SC07',
  // Elia's rescue and the explanation over breakfast.
  'EP11_TOWER_D_ACT01_SC01',
  'EP11_TOWER_D_ACT01_SC02',
  'EP11_TOWER_B_ACT02_SC02',
  'EP11_TOWER_B_ACT02_SC03',
];

const eventLineRanges: Partial<Record<string, readonly [string, string]>> = {
  EP04_ACT03_SC05: ['L010', 'L022'], // F1: request access to the research material.
  EP05_ACT05_SC05: ['L001', 'L008'], // T1/S1: complete the handover before the tavern.
  EP07_ACT03_SC08_S: ['L001', 'L007'], // A2: the displaced residents.
  EP08_ACT03_SC01_W_F01_COMMON: ['L013', 'L016'], // A3: decide whether to notify Alinda.
  EP09_ACT03_SC01_W: ['L005', 'L025'], // A4: Alinda arrives with the letter.
  EP10_STAR_ACT05_SC09: ['L016', 'L016'], // A4: Finley hands over the file.
};

// Both versions of EP09 ACT03 and ACT04 follow the Nils case. The World
// opening has an ordinary briefing before Alinda arrives, bounded above.
const nilsCase = /^EP09_ACT(?:03|04)_SC\d{2}_[SW](?:_|$)/;

export function showsCharacterEventCue(scene: Scene, segment: Scene['segments'][number]): boolean {
  if (scene.randomActId) return true;

  if (
    /^EP11_STAR_ACT(?:03_SC0[345]|04_SC0[235]|05_SC04)$/.test(scene.id) &&
    segment.when &&
    'path' in segment.when
  ) {
    return segment.when.path.startsWith('clear.');
  }

  const range = eventLineRanges[scene.id];
  if (range) return segment.id >= range[0] && segment.id <= range[1];

  return (
    nilsCase.test(scene.id) ||
    eventSceneRoots.some((root) => scene.id === root || scene.id.startsWith(root + '_'))
  );
}
