'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { FIXED_TEXT } from 'label-core';
import type { Say } from '../server/speak.ts';
import { WhatHappened } from './judge.tsx';
import { useWords } from './language.tsx';
import { ownVoice, PhoneVoice, type Player } from './phone-voice.ts';
import { Icon, keep } from './ui.tsx';

type State = 'ready' | 'loading' | 'playing' | 'paused' | 'ended' | 'failed';

/** The checked visit, from which the server makes the words again. Null where only fixed texts can be heard. */
export const Heard = createContext<object | null>(null);

/** False when the person came back to a screen. Then only an alarm plays by itself: Back from "You are not alone" must not speak about a product (SPEC R7). */
export const Opened = createContext(true);

/** Sent when a person opens the emergency card. The microphone and a running question stop. */
export const EMERGENCY_OPENS = 'emergency-opens';

/** Sent when a person or a screen starts a sound. The microphone must not record it. */
export const SOUND_STARTS = 'sound-starts';

/** One sound at a time. */
let current: Player | null = null;
/** Goes up with each stop, so a sound that was still on its way does not start later. */
let stops = 0;
export function stopSound(): void {
  stops += 1;
  current?.pause();
}

type Props = { say: Say; /** What is heard, for a screen reader. */ about?: string; isMain?: boolean; /** Plays once when the screen opens. */ isAuto?: boolean; isSlow?: boolean; /** Also when it cannot be played. */ onEnd?: (() => void) | undefined };
/** Another voice begins again, with another sound. */
export function Listen(props: Props) {
  return <Sound key={useWords().voice} {...props} />;
}

/** There is no download button: the sound must not be shared as a file (SPEC section 9). */
function Sound({ say, about, isMain = false, isAuto = false, isSlow = false, onEnd }: Props) {
  const visit = useContext(Heard);
  const { language, voice, say: words } = useWords();
  /** What is heard, when it is not in the language of the screen. */
  const [heard, setHeard] = useState<string | null>(null);
  const { note } = useContext(WhatHappened);
  const [state, setState] = useState<State>('ready');
  const audio = useRef<Player | null>(null);
  const card = say === 'emergency' || say === 'distress' ? say : null;
  const [isPhone, setIsPhone] = useState(false);
  const isHere = useRef(true);
  const button = useRef<HTMLButtonElement>(null);
  /** By the emergency card, or by anything else that this button is not in. The card itself opens over all others, so only what opens inside it covers it. */
  const isCovered = () => {
    const own = button.current?.closest('dialog');
    return Array.from(document.querySelectorAll('dialog[open]')).some((sheet) => (own ? own !== sheet && own.contains(sheet) : true));
  };
  const isAlarm = isAuto && card !== null;
  const isWaiting = useRef(false);
  const isNew = useContext(Opened);

  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
      audio.current?.pause();
      if (audio.current) URL.revokeObjectURL(audio.current.src);
      audio.current = null;
    };
  }, []);

  /** An alarm whose sound was stopped by the emergency card goes on as soon as the card is closed. */
  const waitIfCovered = (made: Player | null) => { if (isAlarm && !made?.ended && isCovered()) isWaiting.current = true; };

  const load = async (): Promise<Player> => {
    const phone = card ? ownVoice(voice) : Promise.resolve(null);
    const slow = new AbortController();
    const stopAfter = (ms: number) => { setTimeout(() => { slow.abort(); }, ms); };
    stopAfter(30_000);
    // With a voice on the phone an alarm does not wait for a slow connection. The sound is asked for while the phone still looks.
    void phone.then((own) => { if (own) stopAfter(8000); });
    const ask = (more: object) => fetch('/api/speak', { method: 'POST', body: JSON.stringify({ ...visit, say, language: voice, isSlow, ...more }), signal: slow.signal });
    if (voice !== language && card) setHeard(FIXED_TEXT[card][voice]);
    else if (voice !== language) void ask({ asWords: true }).then(async (reply) => { if (reply.ok) setHeard(((await reply.json()) as { words: string }).words); }).catch(() => undefined);
    const made: Player = await fromServer(ask({})).catch(async (error: unknown) => {
      const own = await phone;
      if (!card || !own) throw error;
      setIsPhone(true);
      return new PhoneVoice(card, voice, own);
    });
    made.addEventListener('playing', () => { setState('playing'); });
    made.addEventListener('pause', () => {
      setState(made.ended ? 'ended' : 'paused');
      waitIfCovered(made);
    });
    made.addEventListener('ended', () => {
      setState('ended');
      onEnd?.();
    });
    return made;
  };

  const fromServer = async (reply: Promise<Response>): Promise<Player> => {
    const response = await reply;
    if (!response.ok) throw new Error('no sound');
    note(response);
    return new Audio(URL.createObjectURL(await response.blob()));
  };

  const press = async () => {
    if (state === 'loading') return;
    if (state === 'playing') {
      stopSound();
      return;
    }
    stopSound();
    window.dispatchEvent(new Event(SOUND_STARTS));
    const turn = stops;
    try {
      if (!audio.current) {
        setState('loading');
        audio.current = await load();
      }
      if (!isHere.current) {
        URL.revokeObjectURL(audio.current.src);
        return;
      }
      if (turn !== stops && (!isAlarm || isCovered() || current?.paused === false)) {
        waitIfCovered(audio.current);
        setState('paused');
        return;
      }
      // A later tap can have started another sound while this one was loading.
      if (current !== audio.current) current?.pause();
      current = audio.current;
      await current.play();
    } catch (error) {
      // Some phones want a new tap when the sound took long to arrive. It is here now, so the next tap plays it.
      // Or it was stopped before it began.
      waitIfCovered(audio.current);
      const isReady = audio.current && error instanceof DOMException && ['NotAllowedError', 'AbortError'].includes(error.name);
      setState(isReady ? 'paused' : 'failed');
      if (!isReady && isHere.current) onEnd?.();
    }
  };

  useEffect(() => {
    if (!isAuto || !(isNew || isAlarm)) return undefined;
    // Never over the emergency card, or anything else that covers the screen. An alarm waits for it to close.
    const timer = setTimeout(() => {
      if (isCovered()) isWaiting.current = isAlarm;
      else void press();
    }, 0);
    // After the card has stopped its own sound.
    const onClose = () => {
      setTimeout(() => {
        if (!isHere.current || !isWaiting.current || isCovered()) return;
        isWaiting.current = false;
        void press();
      }, 0);
    };
    // `close` does not bubble.
    document.addEventListener('close', onClose, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('close', onClose, true);
    };
    // Once, when the screen opens. `press` changes with each state.
  }, []);

  const label = words(state === 'failed' ? 'listen.ready' : `listen.${state}`);
  return (
    <>
      <button ref={button} type="button" className={isMain ? 'button main-button' : 'button'} aria-label={about && `${label}: ${about}`} aria-busy={state === 'loading'} onClick={() => void press()}>
        <Icon name={state === 'playing' ? 'pause' : state === 'loading' ? 'wait' : 'sound'} />
        <span>{label}</span>
      </button>
      {heard && (
        <p className="large" lang={voice}>
          {keep(heard)}
        </p>
      )}
      {isPhone && state !== 'failed' && <p className="note">{words('listen.phone')}</p>}
      {state === 'failed' && (
        <p role="alert" className="note">
          {words('listen.failed')}
        </p>
      )}
    </>
  );
}
