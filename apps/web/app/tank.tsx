'use client';

import { FIXED_TEXT, TANK_CHOICES, type Tank } from 'label-core';
import { useState } from 'react';
import { Ask, Box, Choices, isNumber, toNumber } from './amount.tsx';
import type { VisitReply } from '../server/visit.ts';
import { Listen } from './listen.tsx';
import { Button, Call, keep, Screen } from './ui.tsx';

export type TankReply = Extract<VisitReply, { next: 'tank' }>;
const OTHER = 'other';
const SIZES: Record<string, string> = { ...Object.fromEntries(TANK_CHOICES.map((litres) => [`t${String(litres)}`, `${String(litres)} litres`])), [OTHER]: 'Another size' };

export function TankSize({ onDone }: { onDone: (litres: number) => void }) {
  const [size, setSize] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const finish = (): string | null => {
    if (!size) return 'Choose the size of your tank.';
    if (size === OTHER && !isNumber(other)) return 'Type how many litres. Use only digits.';
    onDone(size === OTHER ? toNumber(other) : Number(size.slice(1)));
    return null;
  };
  return (
    <Screen title="How big is your tank?">
      <p>It is often printed on the sprayer.</p>
      <Ask onNext={finish}>
        <Choices legend="My tank holds" options={SIZES} value={size} onChange={setSize} />
        {size === OTHER && <Box label="Litres in your tank" value={other} onChange={setOther} isNumeric />}
      </Ask>
    </Screen>
  );
}

function CountTanks({ onDone }: { onDone: (count: number) => void }) {
  const [count, setCount] = useState('');
  const finish = (): string | null => {
    if (!isNumber(count)) return 'Type the number of tanks. Use only digits.';
    onDone(toNumber(count));
    return null;
  };
  return (
    <Screen title={FIXED_TEXT.countTanks.en}>
      <Ask onNext={finish}>
        <Box label="Number of tanks" value={count} onChange={setCount} isNumeric />
      </Ask>
    </Screen>
  );
}

function Working({ byArea, byWater, unit }: NonNullable<TankReply['working']>) {
  if (byArea === null) return <p>By water: {byWater} {unit}. Not checked by area, because the label gives this dose for water.</p>;
  return <p>{`By area: ${String(byArea)} ${unit}. By water: ${String(byWater)} ${unit}. The smaller amount is used, then rounded so that you can measure it.`}</p>;
}

type Props = { tank: Tank; reply: TankReply; dose: string; onTank: (tank: Tank) => void; onChange: () => void };

/** The question about tanks, the amount with its working, or why there is none (SPEC section 11). Every number comes from the server. */
export function TankAnswer({ tank, reply, dose, onTank, onChange }: Props) {
  const [isCounting, setIsCounting] = useState(reply.kind === 'count');
  if (isCounting) return <CountTanks onDone={(perAcre) => { onTank({ ...tank, perAcre }); }} />;
  if (reply.kind === 'ask') {
    return (
      <Screen title="How many tanks for one acre?">
        <p className="large">{keep(reply.text)}</p>
        <Listen say="tank" />
        <Button icon="yes" isMain onClick={() => { onTank({ ...tank, perAcre: reply.tanks }); }}>
          Yes, about that many
        </Button>
        <Button icon="no" onClick={() => { setIsCounting(true); }}>
          No, a different number
        </Button>
      </Screen>
    );
  }
  return (
    <Screen title={reply.kind === 'amount' ? 'For one tank' : 'I cannot give an amount'}>
      <p className="large">{keep(reply.text)}</p>
      <Listen say="tank" isMain={reply.kind === 'amount'} />
      {reply.working && (
        <section className="fact">
          <h2>How it was worked out</h2>
          <Working {...reply.working} />
          <h2>The label</h2>
          <p>{keep(dose)}</p>
        </section>
      )}
      {reply.kind === 'no amount' && <Call who="farming" />}
      <p className="note">{FIXED_TEXT.notice.en}</p>
      <Button icon="again" isMain={reply.kind !== 'amount'} onClick={onChange}>
        Change the tank
      </Button>
    </Screen>
  );
}
