'use client';

import type { CardPoint } from 'label-core';
import { Call } from './call.tsx';
import { Diamond, isColour } from './diamond.tsx';
import { useWords } from './language.tsx';
import { Listen } from './listen.tsx';
import type { Go, Result } from './state.ts';
import { Button, keep, Screen } from './ui.tsx';

/** Ink drawings, 64 by 64. The words beside each say the same. */
const DRAWINGS = {
  danger: 'M32 6 60 56H4Z M32 24v16 M32 47v2',
  gear: 'M14 30a18 20 0 0 1 36 0v6a18 22 0 0 1-36 0Z M16 27h32v8H34l-2-2-2 2H16Z M18 42q14-6 28 0v6q-14 14-28 0Z M8 20q24-24 48 0',
  tank: 'M18 18h28v38H18Z M26 18V9h12v9 M18 36h28 M46 24h8v26 M54 50l6 6 M24 44h16 M24 50h16',
  waiting: 'M8 12h48v44H8Z M8 24h48 M20 6v12 M44 6v12 M18 34h6 M29 34h6 M40 34h6 M18 45h6 M29 45h6 M38 45l4 4 7-9',
};
const drawingFor = (topic: CardPoint['topic']) => DRAWINGS[topic === 'dose' ? 'tank' : topic];

/** The last screen: four pictures with a few words, only from confirmed fields (SPEC 7.1, 14). */
export function CardScreen({ result, card, go }: { result: Result; card: CardPoint[]; go: Go }) {
  const { say, fixed } = useWords();
  return (
    <Screen title={say('card.title')}>
      {card.map(({ topic, big, text, needsHelp }) => {
        const name = say(topic === 'tank' ? 'tank.one' : `topic.${topic}`);
        return (
          <section key={topic} className="point">
            {topic === 'danger' && isColour(result.colour) ? (
              <Diamond colour={result.colour} />
            ) : (
              <svg className="drawing" viewBox="0 0 64 64" aria-hidden="true">
                <path d={drawingFor(topic)} />
              </svg>
            )}
            <h2>{name}</h2>
            {big && <p className="big">{keep(big)}</p>}
            <p>{keep(text)}</p>
            <Listen say={topic} about={name} />
            {needsHelp && <Call who="farming" />}
          </section>
        );
      })}
      <p>{fixed('aiVoice')}</p>
      <p className="note">{fixed('notice')}</p>
      <Button icon="next" isMain onClick={() => { go({ name: 'result', result }); }}>
        {say('card.label')}
      </Button>
    </Screen>
  );
}
