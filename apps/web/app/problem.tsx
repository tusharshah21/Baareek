'use client';

import { Screen, Button, Call } from './ui.tsx';
import { TakePhoto } from './take.tsx';

/** What was wrong, then what to do. */
const PHOTO = {
  blurry: ['The photo is blurred.', 'Hold the phone still with both hands. Tap the small print on the screen to focus, then take it.'],
  dark: ['The photo is too dark.', 'Go into daylight, and keep your shadow off the label.'],
  unclear: ['The small print is not clear.', 'Go closer, until the table fills the photo.'],
  'wrong side': ['This photo does not show the table of crops and doses.', 'Turn the pack, or open the paper inside. Look for a table with crops and doses.'],
  'partly read': ['Only a part of the photo could be read.', 'Go closer. If the table is in many languages, take only the English one.'],
  'no rows': ['I could not find a crop in this photo.', 'Look for the English table with crops and doses. It may be on the paper inside the pack.'],
  'no answer': ['The reading did not finish.', 'Go where the phone signal is better, then try again.'],
  'not a photo': ['I cannot open this file.', 'Take a new photo with the camera.'],
} as const;
/** The same, for the front of the pack. */
const FRONT: Partial<Record<Problem, readonly [string, string]>> = {
  unclear: ['The small print is not clear.', 'Go closer, until the front of the pack fills the photo.'],
  'wrong side': ['This photo does not show the front of the pack.', 'Turn the pack. Look for the product name and the coloured diamond.'],
  'partly read': ['Only a part of the photo could be read.', 'Go closer. Take only the side with the product name and the coloured diamond.'],
};
const NOT_THE_PHOTO = {
  'no credits': ['I cannot read labels right now.', 'Your photo is fine. Ask the shopkeeper to read the label to you.'],
  'daily limit': ['I cannot read more labels today.', 'Your photo is fine. Try again tomorrow, or ask the shopkeeper to read the label to you.'],
  busy: ['Too many people are using this now.', 'Your photo is fine. Wait one minute, then try again.'],
} as const;
export type Problem = keyof typeof PHOTO | keyof typeof NOT_THE_PHOTO;

const isPhoto = (problem: Problem): problem is keyof typeof PHOTO => problem in PHOTO;
/** Anything the server says that is not on the list still gives a next step. */
export const problemFrom = (name: unknown): Problem => (typeof name === 'string' && (name in PHOTO || name in NOT_THE_PHOTO) ? (name as Problem) : 'no answer');

/** `onSkip` is there only for the front of the pack: the table that was read before is still good. */
type Props = { problem: Problem; onFile: (file: File) => void; onRetry: () => void; onSkip: (() => void) | null };
export function ProblemScreen({ problem, onFile, onRetry, onSkip }: Props) {
  const usual = isPhoto(problem) ? PHOTO[problem] : NOT_THE_PHOTO[problem];
  const [title, next] = (onSkip && FRONT[problem]) ?? usual;
  return (
    <Screen title={title}>
      <p className="large">{next}</p>
      {isPhoto(problem) && <TakePhoto label="Take the photo again" onFile={onFile} />}
      {problem === 'busy' && (
        <Button icon="again" isMain onClick={onRetry}>
          Try again
        </Button>
      )}
      {onSkip && (
        <Button icon="next" onClick={onSkip}>
          Go on without the front
        </Button>
      )}
      {(problem === 'no rows' || problem === 'no credits' || problem === 'daily limit') && <Call who="farming" isMain={problem !== 'no rows'} />}
    </Screen>
  );
}
