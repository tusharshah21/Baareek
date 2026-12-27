'use client';

import type { ScreenText } from 'label-core';
import { useEffect, useRef, useState } from 'react';
import { useWords } from './language.tsx';
import { EMERGENCY_OPENS, SOUND_STARTS, stopSound } from './listen.tsx';
import { Icon } from './ui.tsx';

/** Saaras takes clips of up to 30 seconds. */
const LONGEST = 29_000;

/** One large button: tap to start, tap to stop. The clip goes to `onClip` and is kept nowhere. */
export function Mic({ onClip, refused = 'ask.refused' }: { onClip: (clip: Blob) => void; /** What to say without a microphone. */ refused?: ScreenText }) {
  const { say } = useWords();
  const [state, setState] = useState<'ready' | 'asking' | 'listening' | 'refused'>('ready');
  const recorder = useRef<MediaRecorder | null>(null);
  /** Goes up when the person leaves, opens Emergency or plays a sound. A clip from before that is thrown away. */
  const drops = useRef(0);

  useEffect(() => {
    const drop = () => {
      drops.current += 1;
      if (recorder.current?.state === 'recording') recorder.current.stop();
      setState('ready');
    };
    // Also when the person goes to another app: nobody expects to be recorded there.
    const onHidden = () => { if (document.hidden) drop(); };
    for (const name of [EMERGENCY_OPENS, SOUND_STARTS]) window.addEventListener(name, drop);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      for (const name of [EMERGENCY_OPENS, SOUND_STARTS]) window.removeEventListener(name, drop);
      document.removeEventListener('visibilitychange', onHidden);
      drop();
    };
  }, []);

  const start = async () => {
    stopSound();
    setState('asking');
    const turn = drops.current;
    let stream: MediaStream | null = null;
    const letGo = () => { for (const track of stream?.getTracks() ?? []) track.stop(); };
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (turn !== drops.current) {
        letGo();
        return;
      }
      const made = new MediaRecorder(stream);
      const parts: Blob[] = [];
      made.addEventListener('dataavailable', ({ data }) => { parts.push(data); });
      made.addEventListener('stop', () => {
        letGo();
        if (turn === drops.current) onClip(new Blob(parts, { type: made.mimeType }));
      });
      made.start();
      recorder.current = made;
      setState('listening');
      setTimeout(() => { if (made.state === 'recording') made.stop(); }, LONGEST);
    } catch {
      // Refused by the person, no microphone, a page without https, or a browser that cannot record.
      letGo();
      if (turn === drops.current) setState('refused');
    }
  };
  const press = () => {
    if (state === 'listening') recorder.current?.stop();
    else if (state !== 'asking') void start();
  };

  return (
    <>
      <button type="button" className="button main-button mic" onClick={press}>
        <Icon name={state === 'listening' ? 'stop' : 'mic'} />
        <span>{say(state === 'listening' ? 'ask.stop' : 'ask.start')}</span>
      </button>
      <p role="status">{state === 'listening' && say('ask.listening')}</p>
      {state === 'refused' && (
        <p role="alert" className="note">
          {say(refused)}
        </p>
      )}
    </>
  );
}
