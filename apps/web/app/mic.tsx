'use client';

import type { ScreenText } from 'label-core';
import { useEffect, useRef, useState } from 'react';
import { useWords } from './language.tsx';
import { stopSound } from './listen.tsx';
import { Icon } from './ui.tsx';

/** Saaras takes clips of up to 30 seconds. */
const LONGEST = 29_000;

/** One large button: tap to start, tap to stop. The clip goes to `onClip` and is kept nowhere. */
export function Mic({ onClip, refused = 'ask.refused' }: { onClip: (clip: Blob) => void; /** What to say without a microphone. */ refused?: ScreenText }) {
  const { say } = useWords();
  const [state, setState] = useState<'ready' | 'asking' | 'listening' | 'refused'>('ready');
  const recorder = useRef<MediaRecorder | null>(null);
  const isHere = useRef(true);

  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
      if (recorder.current?.state === 'recording') recorder.current.stop();
    };
  }, []);

  const start = async () => {
    stopSound();
    setState('asking');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const letGo = () => { for (const track of stream.getTracks()) track.stop(); };
      if (!isHere.current) {
        letGo();
        return;
      }
      const made = new MediaRecorder(stream);
      const parts: Blob[] = [];
      made.addEventListener('dataavailable', ({ data }) => { parts.push(data); });
      made.addEventListener('stop', () => {
        letGo();
        if (isHere.current) onClip(new Blob(parts, { type: made.mimeType }));
      });
      made.start();
      recorder.current = made;
      setState('listening');
      setTimeout(() => { if (made.state === 'recording') made.stop(); }, LONGEST);
    } catch {
      // Refused by the person, no microphone, or a page without https.
      setState('refused');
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
