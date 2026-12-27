'use client';

import type { Answer } from 'label-core';
import { useState } from 'react';
import { Amount, Ask, Choices } from './amount.tsx';
import { Check } from './check.tsx';
import { COLOURS, Diamond, isColour, type Colour } from './diamond.tsx';
import { useWords } from './language.tsx';
import type { Answers, Data } from './state.ts';
import { Button, Screen } from './ui.tsx';

export type Question = keyof Answers;
const ALL: Question[] = ['crop', 'pest', 'reentry', 'formulation', 'brand', 'signalWord', 'colour', 'isGearListComplete', 'storage'];
const NOT_FOUND = { choice: 'cannot read' } as const;

/** What gets no question, because the AI read nothing to compare. The person hears that it was not found, and gear keeps the fixed minimum. */
export function answeredAlready({ label }: Data): Partial<Answers> {
  const pack = label?.pack;
  return { ...(!pack?.brand && { brand: NOT_FOUND }), ...(!pack?.storage && { storage: NOT_FOUND }), ...(!pack?.gear.length && { isGearListComplete: 'left out' as const }) };
}
export const nextQuestion = (answers: Partial<Answers>): Question | null => ALL.find((name) => !(name in answers)) ?? null;
export const areComplete = (answers: Partial<Answers>): answers is Answers => nextQuestion(answers) === null;

function PickColour({ onDone }: { onDone: (text: string) => void }) {
  const { say } = useWords();
  const [colour, setColour] = useState<Colour | null>(null);
  const finish = (): string | null => {
    if (!colour) return say('confirm.colour.choose');
    onDone(colour);
    return null;
  };
  return (
    <Ask onNext={finish}>
      <Choices legend={say('confirm.colour.legend')} options={COLOURS} value={colour} onChange={setColour} picture={(one) => <Diamond colour={one} />} />
    </Ask>
  );
}

type Props = { question: Question; data: Data; onDone: (answer: Partial<Answers>) => void };

/** One field at a time, against the photo (SPEC R3). */
export function Confirm({ question, data, onDone }: Props) {
  const { say } = useWords();
  const pack = data.label?.pack;
  const row = data.label?.rows[data.row];
  const hidden: string[] = data.confirm?.mustType ?? [];
  const mustType = hidden.includes(question);
  const done = (answer: Answer) => { onDone({ [question]: answer }); };
  switch (question) {
    case 'crop':
      return <Check title={say(mustType ? 'confirm.crop.type' : 'confirm.crop')} hint={say('confirm.crop.why')} read={mustType ? null : (row?.crop ?? null)} mustType={mustType} isNeeded onDone={done} />;
    case 'pest':
      return <Check title={say(mustType ? 'confirm.pest.type' : 'confirm.pest')} hint={say('confirm.pest.help')} read={mustType ? null : (row?.pest ?? null)} mustType={mustType} isNeeded onDone={done} />;
    case 'reentry':
      return (
        <Check
          title={say('confirm.reentry')}
          hint={say('confirm.reentry.help')}
          read={data.confirm?.reentry ?? null}
          mustType={mustType}
          editor={(typed) => <Amount units={{ hours: 'unit.hours', days: 'unit.days' }} canBeEmpty onDone={typed} />}
          onDone={done}
        />
      );
    case 'formulation':
      return <Check title={say('confirm.formulation')} hint={say('confirm.formulation.help')} example={say('confirm.formulation.example')} read={pack?.formulation ?? null} onDone={done} />;
    case 'brand':
      return <Check title={say('confirm.brand')} read={pack?.brand ?? null} onDone={done} />;
    case 'signalWord':
      return <Check title={say('confirm.signalWord')} hint={say('confirm.signalWord.help')} example={say('confirm.signalWord.example')} read={pack?.signalWord ?? null} onDone={done} />;
    case 'colour': {
      const colour = pack?.colour ?? null;
      return (
        <Check
          title={say('confirm.colour')}
          read={isColour(colour) ? say(COLOURS[colour]) : null}
          picture={isColour(colour) && <Diamond colour={colour} />}
          editor={(typed) => <PickColour onDone={typed} />}
          onDone={done}
        />
      );
    }
    case 'storage':
      return <Check title={say('confirm.storage')} read={pack?.storage ?? null} onDone={done} />;
    case 'isGearListComplete':
      return (
        <Screen title={say('confirm.gear')}>
          <ul className="read">
            {pack?.gear.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Button icon="yes" isMain onClick={() => { onDone({ isGearListComplete: true }); }}>
            {say('confirm.gear.yes')}
          </Button>
          <Button icon="no" onClick={() => { onDone({ isGearListComplete: 'left out' }); }}>
            {say('confirm.gear.no')}
          </Button>
        </Screen>
      );
  }
}
