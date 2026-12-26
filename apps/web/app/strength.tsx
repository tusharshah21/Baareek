'use client';

import { Check } from './check.tsx';
import type { Data, Step } from './state.ts';
import { Button } from './ui.tsx';
import type { StrengthAnswer } from 'label-core';

const NOTES = {
  'wrong place': 'Please type it again. Use the strength beside the product name, not the number in the list of contents.',
  'does not fit': 'The strength and the amount on this row do not fit each other. One of them may be wrong. Look at the photo, and answer both again.',
};

export function Strength({ data, step, onDone }: { data: Data; step: Extract<Step, { name: 'strength' }>; onDone: (answer: StrengthAnswer) => void }) {
  const item = data.label?.pack.strengths[step.at];
  if (!item) return null;
  const name = item.name ?? 'the active ingredient';
  return (
    <Check
      key={step.at}
      title={`How strong is ${name}?`}
      hint={step.note ? NOTES[step.note] : 'Look beside the product name for a number with %.'}
      read={item.text}
      mustType={item.mustType}
      example="5% SC"
      onDone={onDone}
    >
      {(data.label?.pack.strengths.length ?? 0) > 1 && (
        <Button icon="no" onClick={() => { onDone({ choice: 'not active' }); }}>
          This is not an active ingredient
        </Button>
      )}
    </Check>
  );
}
