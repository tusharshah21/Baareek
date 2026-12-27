'use client';

import { useWords } from './language.tsx';
import { Listen } from './listen.tsx';
import { Mic } from './mic.tsx';
import type { Back, Go, Result, TankShown } from './state.ts';
import { Button, keep, Screen } from './ui.tsx';

/** The questions that the server says this label supports, with the sentences that are already on the screen. */
export function startBack(result: Result, shown?: TankShown): Back {
  const asks = (shown?.reply ?? result).back.map((topic) => ({ topic, text: (topic === 'tank' ? shown?.reply.text : result.sentences.find((one) => one.topic === topic)?.text) ?? '' }));
  return { asks, at: 0, result, card: (shown?.reply ?? result).card, ...(shown && { tank: shown.tank }), now: 'ask', isSecond: false, note: null };
}

/** One question of "say it back". It never says that the person failed, and every step can be skipped. */
export function BackScreen({ back, go, onClip, isPractice }: { back: Back; go: Go; onClip: (clip: Blob) => void; isPractice: boolean }) {
  const { say, fixed } = useWords();
  const { asks, at, now, note, result, card, tank } = back;
  const ask = asks[at];
  if (!ask) return null;
  const next = () => { go(at + 1 < asks.length ? { ...back, name: 'back', at: at + 1, now: 'ask', isSecond: false, note: null } : { name: 'card', result, card, ...(tank && { tank }) }); };
  if (now === 'ask') {
    return (
      <Screen title={say(`back.${ask.topic}`, { litres: String(tank?.litres) })}>
        {note && (
          <p role="alert" className="note">
            {say(note)}
          </p>
        )}
        <Listen key={at} say={`back.${ask.topic}`} about={say(`back.${ask.topic}`, { litres: String(tank?.litres) })} isAuto />
        <p className="large">{say('back.help')}</p>
        <Mic onClip={onClip} refused="back.refused" />
        <p>{say(isPractice ? 'back.practice' : 'ask.privacy')}</p>
        <Button icon="next" onClick={next}>
          {say('back.leaveOut')}
        </Button>
      </Screen>
    );
  }
  const isOnceMore = now === 'once more';
  return (
    <Screen title={say(now === 'right' ? 'back.right' : now === 'once more' ? 'back.once' : 'back.shop')}>
      {isOnceMore && <p>{say('back.slowly')}</p>}
      {now === 'shopkeeper' && <Listen say="back.shop" about={say('back.shop')} isAuto />}
      <p className="large">{keep(ask.text)}</p>
      <Listen say={ask.topic} isAuto={isOnceMore} isSlow={now !== 'right'} {...(now === 'shopkeeper' && { about: ask.text })} />
      <p>{fixed('aiVoice')}</p>
      {isOnceMore ? (
        <Button icon="mic" isMain onClick={() => { go({ ...back, name: 'back', now: 'ask', isSecond: true, note: null }); }}>
          {say('back.retry')}
        </Button>
      ) : (
        <Button icon="next" isMain onClick={next}>
          {say('common.next')}
        </Button>
      )}
      <p className="note">{fixed('notice')}</p>
    </Screen>
  );
}
