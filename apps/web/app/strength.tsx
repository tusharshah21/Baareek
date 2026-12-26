'use client';

import { Check } from './check.tsx';
import type { Data, Step } from './state.ts';
import { useWords } from './language.tsx';
import { Button } from './ui.tsx';
import type { StrengthAnswer } from 'label-core';

export function Strength({ data, step, onDone }: { data: Data; step: Extract<Step, { name: 'strength' }>; onDone: (answer: StrengthAnswer) => void }) {
  const { say } = useWords();
  const item = data.label?.pack.strengths[step.at];
  if (!item) return null;
  const name = item.name ?? say('strength.ingredient');
  return (
    <Check
      key={step.at}
      title={say('strength.title', { name })}
      hint={say(step.note ? `strength.${step.note}` : 'strength.help')}
      read={item.text}
      mustType={item.mustType}
      example="5% SC"
      onDone={onDone}
    >
      {(data.label?.pack.strengths.length ?? 0) > 1 && (
        <Button icon="no" onClick={() => { onDone({ choice: 'not active' }); }}>
          {say('strength.other')}
        </Button>
      )}
    </Check>
  );
}
