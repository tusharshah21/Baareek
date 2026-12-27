'use client';

import type { ScreenText } from 'label-core';
import { Call } from './call.tsx';
import { useWords } from './language.tsx';
import { TakePhoto } from './take.tsx';
import { Button, Screen } from './ui.tsx';

const PHOTO = ['blurry', 'dark', 'unclear', 'wrong side', 'partly read', 'no rows', 'no answer', 'not a photo'] as const;
const NOT_THE_PHOTO = ['no credits', 'daily limit', 'busy'] as const;
export type Problem = (typeof PHOTO)[number] | (typeof NOT_THE_PHOTO)[number];

const isPhoto = (problem: Problem): boolean => PHOTO.some((name) => name === problem);
/** Anything the server says that is not on the list still gives a next step. */
export const problemFrom = (name: unknown): Problem => [...PHOTO, ...NOT_THE_PHOTO].find((known) => known === name) ?? 'no answer';

/** What was wrong, then what to do. Some words are different for the front of the pack. */
function textsFor(problem: Problem, isFront: boolean): [ScreenText, ScreenText] {
  if (isFront && problem === 'wrong side') return ['problem.wrong front', 'problem.wrong front.next'];
  if (isFront && (problem === 'unclear' || problem === 'partly read')) return [`problem.${problem}`, `problem.${problem}.front`];
  return [`problem.${problem}`, `problem.${problem}.next`];
}

/** `onSkip` is there only for the front of the pack: the table that was read before is still good. */
type Props = { problem: Problem; onFile: (file: File) => void; onRetry: () => void; onSkip: (() => void) | null };
export function ProblemScreen({ problem, onFile, onRetry, onSkip }: Props) {
  const { say } = useWords();
  const [title, next] = textsFor(problem, onSkip !== null);
  return (
    <Screen title={say(title)}>
      <p className="large">{say(next)}</p>
      {isPhoto(problem) && <TakePhoto label="photo.again" onFile={onFile} />}
      {problem === 'busy' && (
        <Button icon="again" isMain onClick={onRetry}>
          {say('common.tryAgain')}
        </Button>
      )}
      {onSkip && (
        <Button icon="next" onClick={onSkip}>
          {say('front.goOn')}
        </Button>
      )}
      {(problem === 'no rows' || problem === 'no credits' || problem === 'daily limit') && <Call who="farming" isMain={problem !== 'no rows'} />}
    </Screen>
  );
}
