'use client';

import type { Answer } from 'label-core';
import { useState } from 'react';
import { Amount, Ask, Choices } from './amount.tsx';
import { Check } from './check.tsx';
import { COLOURS, Diamond, isColour, type Colour } from './diamond.tsx';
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
  const [colour, setColour] = useState<Colour | null>(null);
  const finish = (): string | null => {
    if (!colour) return 'Choose the colour that you see in the photo.';
    onDone(colour);
    return null;
  };
  return (
    <Ask onNext={finish}>
      <Choices legend="The lower half is" options={COLOURS} value={colour} onChange={setColour} picture={(one) => <Diamond colour={one} />} />
    </Ask>
  );
}

type Props = { question: Question; data: Data; onDone: (answer: Partial<Answers>) => void };

/** One field at a time, against the photo (SPEC R3). */
export function Confirm({ question, data, onDone }: Props) {
  const pack = data.label?.pack;
  const row = data.label?.rows[data.row];
  const hidden: string[] = data.confirm?.mustType ?? [];
  const mustType = hidden.includes(question);
  const done = (answer: Answer) => { onDone({ [question]: answer }); };
  switch (question) {
    case 'crop':
      return <Check title={mustType ? 'Type the crop' : 'Is this the crop?'} read={mustType ? null : (row?.crop ?? null)} mustType={mustType} isNeeded onDone={done} />;
    case 'pest':
      return <Check title={mustType ? 'Type the pest' : 'Is this the pest?'} hint="It can be an insect, a disease or a weed." read={mustType ? null : (row?.pest ?? null)} mustType={mustType} isNeeded onDone={done} />;
    case 'reentry':
      return (
        <Check
          title="When can people go back into the field?"
          hint="Look for “Re-entry period”. It is not the days before harvest."
          read={data.confirm?.reentry ?? null}
          mustType={mustType}
          editor={(typed) => <Amount units={{ hours: 'hours', days: 'days' }} canBeEmpty onDone={typed} />}
          onDone={done}
        />
      );
    case 'formulation':
      return <Check title="What kind of product is it?" hint="Look for letters after the strength." example="SG, SC or EC" read={pack?.formulation ?? null} onDone={done} />;
    case 'brand':
      return <Check title="Is this the product name?" read={pack?.brand ?? null} onDone={done} />;
    case 'signalWord':
      return <Check title="Which warning word is printed?" hint="Look beside the coloured diamond." example="POISON, DANGER or CAUTION" read={pack?.signalWord ?? null} onDone={done} />;
    case 'colour': {
      const colour = pack?.colour ?? null;
      return (
        <Check
          title="What colour is the lower half of the diamond?"
          read={isColour(colour) ? COLOURS[colour] : null}
          picture={isColour(colour) && <Diamond colour={colour} />}
          editor={(typed) => <PickColour onDone={typed} />}
          onDone={done}
        />
      );
    }
    case 'storage':
      return <Check title="How should it be stored?" read={pack?.storage ?? null} onDone={done} />;
    case 'isGearListComplete':
      return (
        <Screen title="Is this all the protective gear?">
          <ul className="read">
            {pack?.gear.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <Button icon="yes" isMain onClick={() => { onDone({ isGearListComplete: true }); }}>
            Yes, this is all of it
          </Button>
          <Button icon="no" onClick={() => { onDone({ isGearListComplete: 'left out' }); }}>
            No, something is missing
          </Button>
        </Screen>
      );
  }
}
