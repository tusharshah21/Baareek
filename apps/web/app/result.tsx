'use client';

import { startBack } from './back.tsx';
import { Call } from './call.tsx';
import { Diamond, isColour } from './diamond.tsx';
import { JudgePanel } from './judge.tsx';
import { ChooseVoice, useWords } from './language.tsx';
import { Listen } from './listen.tsx';
import { SaveLabel } from './save.tsx';
import type { Go, Result } from './state.ts';
import { Button, keep, Screen } from './ui.tsx';

/** Only sentences that label-core made from what the person confirmed. */
export function ResultScreen({ result, go, isPractice, isMadeUp }: { result: Result; go: Go; isPractice: boolean; /** The made-up label of judge mode, that no person checked. */ isMadeUp: boolean }) {
  const { say, fixed } = useWords();
  return (
    <Screen title={say('result.title')}>
      <ChooseVoice />
      <Listen say="summary" isMain />
      <p>
        {fixed('aiVoice')} {isPractice && say('practice.sound')}
      </p>
      <div className="actions">
        <Button icon="mic" onClick={() => { go({ name: 'ask', result, note: null }); }}>
          {say('ask.open')}
        </Button>
        <Button icon="tank" onClick={() => { go({ name: 'tank size', result }); }}>
          {say('tank.open')}
        </Button>
        <Button icon="yes" onClick={() => { go({ name: 'back', ...startBack(result) }); }}>
          {say('back.open')}
        </Button>
        <Button icon="gallery" onClick={() => { go({ name: 'card', result, card: result.card }); }}>
          {say('card.open')}
        </Button>
      </div>
      <Button icon="next" onClick={() => { go({ name: 'crop' }); }}>
        {say('result.another')}
      </Button>
      {result.sentences.map(({ topic, text, needsHelp }) => (
        <section key={topic} className="fact">
          <h2>{say(`topic.${topic}`)}</h2>
          {topic === 'danger' && isColour(result.colour) && <Diamond colour={result.colour} />}
          <p className="large">{keep(text)}</p>
          <Listen say={topic} about={say(`topic.${topic}`)} />
          {needsHelp && <Call who="farming" />}
        </section>
      ))}
      <p>{fixed('expiry')}</p>
      <p className="note">{fixed('notice')}</p>
      {!isMadeUp && <SaveLabel />}
      <JudgePanel />
    </Screen>
  );
}
