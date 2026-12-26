'use client';

import { FIXED_TEXT, type Topic } from 'label-core';
import { Diamond, isColour } from './diamond.tsx';
import { Listen } from './listen.tsx';
import type { Go, Result } from './state.ts';
import { Button, Call, keep, Screen } from './ui.tsx';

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
export function ResultScreen({ result, go, isPractice }: { result: Result; go: Go; isPractice: boolean }) {
  return (
    <Screen title="What the label says">
      <Listen say="summary" isMain />
      <p>
        {FIXED_TEXT.aiVoice.en} {isPractice && 'In practice you hear a tone, not a voice.'}
      </p>
      {result.sentences.map(({ topic, text, needsHelp }) => (
        <section key={topic} className="fact">
          <h2>{HEADINGS[topic]}</h2>
          {topic === 'danger' && isColour(result.colour) && <Diamond colour={result.colour} />}
          <p className="large">{keep(text)}</p>
          <Listen say={topic} about={HEADINGS[topic]} />
          {needsHelp && <Call who="farming" />}
        </section>
      ))}
      <p>{FIXED_TEXT.expiry.en}</p>
      <p className="note">{FIXED_TEXT.notice.en}</p>
      <Button icon="tank" onClick={() => { go({ name: 'tank size', result }); }}>
        How much for my tank?
      </Button>
      <Button icon="next" onClick={() => { go({ name: 'crop' }); }}>
        Another crop on this label
      </Button>
    </Screen>
  );
}
