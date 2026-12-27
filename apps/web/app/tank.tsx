'use client';

import { TANK_CHOICES, type ScreenText, type Tank } from 'label-core';
import { useState } from 'react';
import { Ask, Box, Choices, isNumber, toNumber } from './amount.tsx';
import type { VisitReply } from '../server/visit.ts';
import { Call } from './call.tsx';
import { useWords } from './language.tsx';
import { Listen } from './listen.tsx';
import { Button, keep, Screen } from './ui.tsx';

export type TankReply = Extract<VisitReply, { next: 'tank' }>;
const OTHER = 'other';
const SIZES: Record<string, ScreenText> = { ...Object.fromEntries(TANK_CHOICES.map((litres) => [`t${String(litres)}`, 'tank.litres' as const])), [OTHER]: 'tank.other' };

export function TankSize({ onDone }: { onDone: (litres: number) => void }) {
  const { say } = useWords();
  const [size, setSize] = useState<string | null>(null);
  const [other, setOther] = useState('');
  const finish = (): string | null => {
    if (!size) return say('tank.choose');
    if (size === OTHER && !isNumber(other)) return say('tank.other.digits');
    onDone(size === OTHER ? toNumber(other) : Number(size.slice(1)));
    return null;
  };
  return (
    <Screen title={say('tank.size')}>
      <p>{say('tank.size.help')}</p>
      <Ask onNext={finish}>
        <Choices legend={say('tank.size.legend')} options={SIZES} valuesOf={(option) => ({ litres: option.slice(1) })} value={size} onChange={setSize} />
        {size === OTHER && <Box label={say('tank.other.litres')} value={other} onChange={setOther} isNumeric />}
      </Ask>
    </Screen>
  );
}

function CountTanks({ onDone }: { onDone: (count: number) => void }) {
  const { say, fixed } = useWords();
  const [count, setCount] = useState('');
  const finish = (): string | null => {
    if (!isNumber(count)) return say('tank.count.digits');
    onDone(toNumber(count));
    return null;
  };
  return (
    <Screen title={fixed('countTanks')}>
      <Ask onNext={finish}>
        <Box label={say('tank.count')} value={count} onChange={setCount} isNumeric />
      </Ask>
    </Screen>
  );
}

function Working({ byArea, byWater, unit }: NonNullable<TankReply['working']>) {
  const { say } = useWords();
  const water = keep(`${String(byWater)} ${unit}`);
  return <p>{byArea === null ? say('tank.byWater', { water }) : say('tank.byBoth', { water, area: keep(`${String(byArea)} ${unit}`) })}</p>;
}

type Props = { tank: Tank; reply: TankReply; dose: string; onTank: (tank: Tank) => void; onChange: () => void; onBack: () => void; onLabel: () => void };

/** The question about tanks, the amount with its working, or why there is none (SPEC section 11). Every number comes from the server. */
export function TankAnswer({ tank, reply, dose, onTank, onChange, onBack, onLabel }: Props) {
  const { say, fixed } = useWords();
  const [isCounting, setIsCounting] = useState(reply.kind === 'count');
  if (isCounting) return <CountTanks onDone={(perAcre) => { onTank({ ...tank, perAcre }); }} />;
  if (reply.kind === 'ask') {
    return (
      <Screen title={say('tank.ask')}>
        <p className="large">{keep(reply.text)}</p>
        <Listen say="tank" />
        <Button icon="yes" isMain onClick={() => { onTank({ ...tank, perAcre: reply.tanks }); }}>
          {say('tank.yes')}
        </Button>
        <Button icon="no" onClick={() => { setIsCounting(true); }}>
          {say('tank.no')}
        </Button>
      </Screen>
    );
  }
  return (
    <Screen title={say(reply.kind === 'amount' ? 'tank.one' : 'tank.none')}>
      <p className="large">{keep(reply.text)}</p>
      <Listen say="tank" isMain={reply.kind === 'amount'} />
      {reply.working && (
        <section className="fact">
          <h2>{say('tank.how')}</h2>
          <Working {...reply.working} />
          <h2>{say('tank.label')}</h2>
          <p>{keep(dose)}</p>
        </section>
      )}
      {reply.kind === 'no amount' && <Call who="farming" />}
      <p className="note">{fixed('notice')}</p>
      {reply.kind === 'amount' && (
        <Button icon="yes" onClick={onBack}>
          {say('back.open')}
        </Button>
      )}
      <Button icon="again" isMain={reply.kind !== 'amount'} onClick={onChange}>
        {say('tank.change')}
      </Button>
      <Button icon="next" onClick={onLabel}>
        {say('card.label')}
      </Button>
    </Screen>
  );
}
