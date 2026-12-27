'use client';

import type { BlindField, Typing } from 'label-core';
import { useState } from 'react';
import { Amount, Ask, Box, Choices } from './amount.tsx';
import { useWords } from './language.tsx';
import { Button, Screen } from './ui.tsx';

const DOSE_UNITS = { g: 'unit.g', ml: 'unit.ml', kg: 'unit.kg', litre: 'unit.litre' } as const;
const BASES = { hectare: 'basis.hectare', acre: 'basis.acre', water: 'basis.water', seed: 'basis.seed', other: 'basis.other' } as const;

function Basis({ onDone }: { onDone: (text: string) => void }) {
  const { say } = useWords();
  const [basis, setBasis] = useState<keyof typeof BASES | null>(null);
  const [count, setCount] = useState('');
  const finish = (): string | null => {
    if (!basis) return say('basis.choose');
    if ((basis === 'water' || basis === 'seed') && !/^\p{Nd}+(?:[.,]\p{Nd}+)?$/u.test(count.trim())) return say('basis.howMany');
    onDone({ hectare: 'per hectare', acre: 'per acre', water: `per ${count.trim()} litres of water`, seed: `per ${count.trim()} kg of seed`, other: 'per tree' }[basis]);
    return null;
  };
  return (
    <Ask onNext={finish}>
      <Choices legend={say('basis.legend')} options={BASES} value={basis} onChange={setBasis} />
      {basis === 'water' && <Box label={say('basis.litres')} value={count} onChange={setCount} isNumeric />}
      {basis === 'seed' && <Box label={say('basis.kg')} value={count} onChange={setCount} isNumeric />}
    </Ask>
  );
}

const AREAS = { hectare: 'basis.hectare', acre: 'basis.acre', none: 'row.water.noArea' } as const;

/** The box that had the focus goes away. */
const focusFirst = (part: HTMLElement | null) => { part?.querySelector('input')?.focus(); };

/** The water can be printed for another area than the dose, so its area is always asked and never filled in. */
function WaterArea({ onDone }: { onDone: (area: keyof typeof AREAS) => void }) {
  const { say } = useWords();
  const [area, setArea] = useState<keyof typeof AREAS | null>(null);
  const finish = (): string | null => {
    if (!area) return say('basis.choose');
    onDone(area);
    return null;
  };
  return (
    <Ask onNext={finish}>
      <div ref={focusFirst}>
        <Choices legend={say('row.water.area')} options={AREAS} value={area} onChange={setArea} />
      </div>
    </Ask>
  );
}

type Props = { field: BlindField; /** The basis of the dose that the person typed. */ basis: string | undefined; row: { crop: string | null; pest: string | null }; note: 'again' | 'not read' | null; onDone: (typed: Partial<Typing>) => void; onCannot: () => void };

/** One value of the row, typed from the photo. Nothing the AI read about it is shown (SPEC 10.2). */
export function TypeField({ field, basis, row, note, onDone, onCannot }: Props) {
  const { say } = useWords();
  const done = (text: string) => { onDone({ [field]: text }); };
  const [litres, setLitres] = useState<string | null>(null);
  const water = (text: string) => {
    if (text.endsWith(' L')) setLitres(text);
    else done(text);
  };
  const waterFor = (area: keyof typeof AREAS) => {
    if (area !== 'none') done(`${litres ?? ''} per ${area}`);
    // Beside a dose per litre, litres without an area are kept without one. Beside a dose per area they would take that area, so they are left out.
    else done(/(?:water|seed)$/.test(basis ?? '') ? (litres ?? '') : 'nothing printed');
  };
  return (
    <Screen title={say(`row.${field}`)}>
      {note === 'again' && <p className="note">{say('row.again')} {say('row.why')}</p>}
      {note === 'not read' && <p className="note">{say('row.not read')} {say('row.why')}</p>}
      <p>
        {say('row.find')} <strong>{[row.crop, row.pest].filter(Boolean).join(', ') || say('row.chosen')}</strong>. {say(`row.${field}.where`)}
      </p>
      {field === 'dose' && <Amount units={DOSE_UNITS} canBeEmpty={false} onDone={done} />}
      {field === 'basis' && <Basis onDone={done} />}
      {field === 'water' && (litres === null ? <Amount units={{ L: 'unit.litres' }} canBeEmpty onDone={water} /> : <WaterArea onDone={waterFor} />)}
      {field === 'waiting' && <Amount units={{ days: 'unit.days' }} canBeEmpty onDone={done} />}
      <Button icon="no" onClick={onCannot}>
        {say('common.cannotRead')}
      </Button>
    </Screen>
  );
}
