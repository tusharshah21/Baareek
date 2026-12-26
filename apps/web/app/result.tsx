'use client';

import { FIXED_TEXT, type Topic } from 'label-core';
import { Diamond, isColour } from './diamond.tsx';
import type { Go, Result } from './state.ts';
import { Button, Call, Screen } from './ui.tsx';

const HEADINGS: Record<Topic, string> = {
  product: 'Product',
  danger: 'Danger',
  gear: 'What to wear',
  dose: 'How much',
  water: 'Water',
  waiting: 'Before harvest',
  reentry: 'Before going back into the field',
  storage: 'Storage',
};

/** Only sentences that label-core made from what the person confirmed. */
export function ResultScreen({ result, go }: { result: Result; go: Go }) {
  return (
    <Screen title="What the label says">
      {result.sentences.map(({ topic, text, needsHelp }) => (
        <section key={topic} className="fact">
          <h2>{HEADINGS[topic]}</h2>
          {topic === 'danger' && isColour(result.colour) && <Diamond colour={result.colour} />}
          <p className="large">{text}</p>
          {needsHelp && <Call who="farming" />}
        </section>
      ))}
      <p>{FIXED_TEXT.expiry.en}</p>
      <p className="note">{FIXED_TEXT.notice.en}</p>
      <Button icon="tank" isMain onClick={() => { go({ name: 'tank size', result }); }}>
        How much for my tank?
      </Button>
      <Button icon="next" onClick={() => { go({ name: 'crop' }); }}>
        Another crop on this label
      </Button>
    </Screen>
  );
}
