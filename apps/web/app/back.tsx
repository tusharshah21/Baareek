'use client';

import { useState } from 'react';
import { useWords } from './language.tsx';
import { Listen } from './listen.tsx';
import { Mic } from './mic.tsx';
import type { Back, Go, Result, TankShown } from './state.ts';
import { Button, keep, Screen } from './ui.tsx';

/** The questions that the server says this label supports, with the sentences that are already on the screen. */
export function startBack(result: Result, shown?: TankShown): Back {
  const { back, picks } = shown?.reply ?? result;
  const asks = back.map((topic) => ({ topic, picks: picks[topic], text: (topic === 'tank' ? shown?.reply.text : result.sentences.find((one) => one.topic === topic)?.text) ?? '' }));
  return { asks, at: 0, result, card: (shown?.reply ?? result).card, ...(shown && { tank: shown.tank }), now: 'ask', isSecond: false, note: null };
}

/** The button that had the focus goes away. Not to the first answer: a second Enter would choose it. */
const takeFocus = (group: HTMLElement | null) => { group?.focus(); };

/** One question of "say it back". It never says that the person failed, and every step can be skipped. */
export function BackScreen({ back, go, onClip, onPick, isPractice }: { back: Back; go: Go; onClip: (clip: Blob) => void; onPick: (pick: string) => void; isPractice: boolean }) {
  const { say, fixed } = useWords();
  /** The answers come only after a tap, so that a person first thinks for themselves. */
  const [pickingAt, setPickingAt] = useState<number | null>(null);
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
        {ask.picks && pickingAt !== at && (
          <Button icon="talk" onClick={() => { setPickingAt(at); }}>
            {say('back.pick')}
          </Button>
        )}
        {pickingAt === at && ask.picks && (
          // A step of its own, so that the second of two quick taps does not choose an answer.
          <div ref={takeFocus} tabIndex={-1} role="group" aria-label={say('back.pick')} className="step answers">
            {ask.picks.map((pick) => (
              <Button key={pick} icon="talk" onClick={() => { onPick(pick); }}>
                {keep(pick)}
              </Button>
            ))}
          </div>
        )}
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
