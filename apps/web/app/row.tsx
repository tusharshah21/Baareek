'use client';

import type { BlindField, Typing } from 'label-core';
import { useState } from 'react';
import { Amount, Ask, Box, Choices } from './amount.tsx';
import { Button, Screen } from './ui.tsx';

const TITLES: Record<BlindField, string> = {
  dose: 'How much of the product?',
  basis: 'What is that amount for?',
  water: 'How much water?',
  waiting: 'How many days before harvest?',
};
const WHERE: Record<BlindField, string> = {
  dose: 'Look in the column "Formulation" or "Product". Do not use the column "A.I.".',
  basis: 'Look above the numbers, or beside them.',
  water: 'Look in the column "Water" or "Dilution".',
  waiting: 'Look in the column "Waiting period".',
};
const DOSE_UNITS = { g: 'g (gram)', ml: 'ml', kg: 'kg', litre: 'litre' };
const BASES = { hectare: 'One hectare (HA)', acre: 'One acre', water: 'Some litres of water', seed: 'Some kg of seed', other: 'Something else, such as one tree' };

function Basis({ onDone }: { onDone: (text: string) => void }) {
  const [basis, setBasis] = useState<keyof typeof BASES | null>(null);
  const [count, setCount] = useState('');
  const finish = (): string | null => {
    if (!basis) return 'Choose one of these.';
    if ((basis === 'water' || basis === 'seed') && !/^\p{Nd}+(?:[.,]\p{Nd}+)?$/u.test(count.trim())) return 'Type how many. Use only digits.';
    onDone({ hectare: 'per hectare', acre: 'per acre', water: `per ${count.trim()} litres of water`, seed: `per ${count.trim()} kg of seed`, other: 'per tree' }[basis]);
    return null;
  };
  return (
    <Ask onNext={finish}>
      <Choices legend="The amount is for" options={BASES} value={basis} onChange={setBasis} />
      {basis === 'water' && <Box label="How many litres of water?" value={count} onChange={setCount} isNumeric />}
      {basis === 'seed' && <Box label="How many kg of seed?" value={count} onChange={setCount} isNumeric />}
    </Ask>
  );
}

type Props = { field: BlindField; row: { crop: string | null; pest: string | null }; note: 'again' | 'not read' | null; onDone: (typed: Partial<Typing>) => void; onCannot: () => void };

/** One value of the row, typed from the photo. Nothing the AI read about it is shown (SPEC 10.2). */
export function TypeField({ field, row, note, onDone, onCannot }: Props) {
  const done = (text: string) => { onDone({ [field]: text }); };
  return (
    <Screen title={TITLES[field]}>
      {note === 'again' && <p className="note">Please check this once more. Look at the photo again, then type what you see.</p>}
      {note === 'not read' && <p className="note">I could not read this in the photo. Look at it closely, then type what you see once more.</p>}
      <p>
        Find the row: <strong>{[row.crop, row.pest].filter(Boolean).join(', ') || 'the row you chose'}</strong>. {WHERE[field]}
      </p>
      {field === 'dose' && <Amount units={DOSE_UNITS} canBeEmpty={false} onDone={done} />}
      {field === 'basis' && <Basis onDone={done} />}
      {field === 'water' && <Amount units={{ L: 'litres' }} canBeEmpty onDone={done} />}
      {field === 'waiting' && <Amount units={{ days: 'days' }} canBeEmpty onDone={done} />}
      <Button icon="no" onClick={onCannot}>
        I can&apos;t read it
      </Button>
    </Screen>
  );
}
