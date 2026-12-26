'use client';

import { createContext, useContext, useId, useRef } from 'react';
import { Call } from './call.tsx';
import { useWords } from './language.tsx';
import { EMERGENCY_OPENS, Listen, stopSound } from './listen.tsx';
import { Button, Icon } from './ui.tsx';

/** The photos that the person took, for a doctor. Never the made-up label. */
export const TakenPhotos = createContext<string[]>([]);

/** What to do now, in fixed words, with the photos for the doctor (SPEC R6). */
export function EmergencyCard({ isAuto = false }: { isAuto?: boolean }) {
  const photos = useContext(TakenPhotos);
  const { say, fixed } = useWords();
  return (
    <>
      <p className="large">{fixed('emergency')}</p>
      <Call who="emergency" isMain />
      <Call who="poisons" />
      <Listen say="emergency" isAuto={isAuto} />
      {photos.length > 0 && <p>{say('emergency.photo')}</p>}
      {photos.map((url) => (
        <img key={url} className="for-doctor" src={url} alt={say('emergency.photoName')} />
      ))}
    </>
  );
}

/** Someone to talk to, in fixed words, and nothing else (SPEC R7). */
export function DistressCard({ isAuto = false }: { isAuto?: boolean }) {
  const { fixed } = useWords();
  return (
    <>
      <p className="large">{fixed('distress')}</p>
      <Call who="distress" isMain />
      <Call who="emergency" />
      <Listen say="distress" isAuto={isAuto} />
    </>
  );
}

/** On every screen, and inside anything that covers a screen. The words are fixed (SPEC R6, R7). */
export function Emergency() {
  const card = useRef<HTMLDialogElement>(null);
  const talk = useRef<HTMLDialogElement>(null);
  const title = useId();
  const { say } = useWords();
  const open = () => {
    window.dispatchEvent(new Event(EMERGENCY_OPENS));
    stopSound();
    card.current?.showModal();
  };
  return (
    <>
      <button type="button" className="emergency" onClick={open}>
        <Icon name="alert" />
        <span>{say('emergency.button')}</span>
      </button>
      <dialog ref={card} className="sheet" aria-label={say('emergency.button')}>
        <h2>{say('emergency.button')}</h2>
        <EmergencyCard />
        <Button icon="talk" onClick={() => { stopSound(); talk.current?.showModal(); }}>
          {say('emergency.talk')}
        </Button>
        <Button icon="close" onClick={() => card.current?.close()}>
          {say('common.close')}
        </Button>
      </dialog>
      <dialog ref={talk} className="sheet" aria-labelledby={title}>
        <h2 id={title}>{say('emergency.talkTitle')}</h2>
        <DistressCard />
        <Button icon="close" onClick={() => talk.current?.close()}>
          {say('common.close')}
        </Button>
      </dialog>
    </>
  );
}

export function TopBar() {
  return (
    <header className="top">
      <span className="name">Baareek</span>
      <Emergency />
    </header>
  );
}
