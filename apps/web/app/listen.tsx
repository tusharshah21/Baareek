'use client';

import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { Say } from '../server/speak.ts';
import { Icon } from './ui.tsx';

type State = 'ready' | 'loading' | 'playing' | 'paused' | 'ended' | 'failed';
const WORDS: Record<State, string> = { ready: 'Listen', loading: 'One moment', playing: 'Pause', paused: 'Go on', ended: 'Listen again', failed: 'Listen' };

/** The checked visit, from which the server makes the words again. Null where only fixed texts can be heard. */
export const Heard = createContext<object | null>(null);

/** One sound at a time. */
let current: HTMLAudioElement | null = null;
/** Goes up with each stop, so a sound that was still on its way does not start later. */
let stops = 0;
export function stopSound(): void {
  stops += 1;
  current?.pause();
}

type Props = { say: Say; /** What is heard, for a screen reader. */ about?: string; isMain?: boolean };
/** There is no download button: the sound must not be shared as a file (SPEC section 9). */
export function Listen({ say, about, isMain = false }: Props) {
  const visit = useContext(Heard);
  const [state, setState] = useState<State>('ready');
  const audio = useRef<HTMLAudioElement | null>(null);
  const isHere = useRef(true);

  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
      audio.current?.pause();
      if (audio.current) URL.revokeObjectURL(audio.current.src);
      audio.current = null;
    };
  }, []);

  const load = async (): Promise<HTMLAudioElement> => {
    const response = await fetch('/api/speak', { method: 'POST', body: JSON.stringify({ ...visit, say }), signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error('no sound');
    const made = new Audio(URL.createObjectURL(await response.blob()));
    made.addEventListener('playing', () => { setState('playing'); });
    made.addEventListener('pause', () => { setState(made.ended ? 'ended' : 'paused'); });
    made.addEventListener('ended', () => { setState('ended'); });
    return made;
  };

  const press = async () => {
    if (state === 'loading') return;
    if (state === 'playing') {
      stopSound();
      return;
    }
    stopSound();
    const turn = stops;
    try {
      if (!audio.current) {
        setState('loading');
        audio.current = await load();
      }
      if (!isHere.current) return;
      if (turn !== stops) {
        setState('paused');
        return;
      }
      current = audio.current;
      await current.play();
    } catch (error) {
      // Some phones want a new tap when the sound took long to arrive. It is here now, so the next tap plays it.
      setState(audio.current && error instanceof DOMException && error.name === 'NotAllowedError' ? 'paused' : 'failed');
    }
  };

  return (
    <>
      <button type="button" className={isMain ? 'button main-button' : 'button'} aria-label={about && `${WORDS[state]}: ${about}`} onClick={() => void press()}>
        <Icon name={state === 'playing' ? 'pause' : 'sound'} />
        <span>{WORDS[state]}</span>
      </button>
      {state === 'failed' && (
        <p role="alert" className="note">
          I cannot play the sound now. Please read the text, or ask someone to read it to you.
        </p>
      )}
    </>
  );
}
