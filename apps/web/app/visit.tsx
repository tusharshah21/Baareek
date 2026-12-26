'use client';

import { useState } from 'react';
import { prepare, type Picture } from './photo.ts';
import { ProblemScreen, problemFrom, type Problem } from './problem.tsx';
import { TakePhoto } from './take.tsx';
import { Button, Screen, TopBar } from './ui.tsx';

type Side = 'table' | 'front';
type Step = { name: 'start' } | { name: 'look'; side: Side; picture: Picture } | { name: 'reading'; side: Side; picture: Picture } | { name: 'problem'; side: Side; problem: Problem; picture: Picture | null } | { name: 'front' };

/** One visit: photo, typing, checked sentences. Nothing is saved, so closing the page loses it. */
export function Visit({ isPractice }: { isPractice: boolean }) {
  const [step, setStep] = useState<Step>({ name: 'start' });

  const look = async (side: Side, file: File) => {
    const picture = await prepare(file);
    setStep(picture ? { name: 'look', side, picture } : { name: 'problem', side, problem: 'not a photo', picture });
  };
  const read = async (side: Side, picture: Picture) => {
    setStep({ name: 'reading', side, picture });
    const form = new FormData();
    form.set('photo', picture.blob);
    form.set('side', side);
    const reply = await fetch('/api/read', { method: 'POST', body: form })
      .then((response) => response.json() as Promise<{ problem?: string }>)
      .catch(() => ({ problem: 'no answer' }));
    setStep('problem' in reply ? { name: 'problem', side, problem: problemFrom(reply.problem), picture } : { name: 'front' });
  };

  return (
    <>
      <TopBar />
      {isPractice && <p className="practice">Practice. Your photo is not read. You will use a made-up label.</p>}
      {step.name === 'start' && (
        <Screen title="Read a pesticide label">
          <p className="large">Find the English table of crops and doses. It is on the pack, or on the paper inside.</p>
          <TakePhoto label="Take a photo of the table" onFile={(file) => void look('table', file)} />
        </Screen>
      )}
      {step.name === 'look' && (
        <Screen title="Can you read the small print?">
          <img className="photo" src={step.picture.url} alt="Your photo" />
          <Button icon="yes" isMain onClick={() => void read(step.side, step.picture)}>
            Yes, use this photo
          </Button>
          <Button icon="again" onClick={() => { setStep({ name: 'start' }); }}>
            No, take it again
          </Button>
        </Screen>
      )}
      {step.name === 'reading' && (
        <Screen title="Reading the label">
          <p className="large" role="status">This can take one minute. Keep this page open.</p>
          <img className="photo" src={step.picture.url} alt="Your photo" />
        </Screen>
      )}
      {step.name === 'problem' && (
        <ProblemScreen problem={step.problem} onFile={(file) => void look(step.side, file)} onRetry={() => { if (step.picture) void read(step.side, step.picture); }} />
      )}
      {step.name === 'front' && <Screen title="Is there a front of the pack?">{null}</Screen>}
    </>
  );
}
