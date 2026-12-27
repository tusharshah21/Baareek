'use client';

import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { Call } from './call.tsx';
import { useWords } from './language.tsx';
import { EMERGENCY_OPENS, Listen, stopSound } from './listen.tsx';
import { Button, Icon } from './ui.tsx';

/** The photos that the person took, for a doctor. Never the made-up label. */
export const TakenPhotos = createContext<string[]>([]);

/** What to do now, in fixed words, with the photos for the doctor (SPEC R6). */
export function EmergencyCard({ isAuto = false, onEnd }: { isAuto?: boolean; onEnd?: () => void }) {
  const photos = useContext(TakenPhotos);
  const { say, fixed } = useWords();
  return (
    <>
      <p className="large">{fixed('emergency')}</p>
      <Call who="emergency" isMain />
      <Call who="poisons" />
      <Listen say="emergency" isAuto={isAuto} onEnd={onEnd} />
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

/** Opens the card for distress. It is beside every emergency text, because a question about poison can be either (SPEC R7). */
export function Talk() {
  const talk = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const title = useId();
  const { say } = useWords();
  useEffect(() => { if (isOpen) talk.current?.showModal(); }, [isOpen]);
  return (
    <>
      <Button icon="talk" onClick={() => { stopSound(); setIsOpen(true); }}>
        {say('emergency.talk')}
      </Button>
      <dialog ref={talk} className="sheet" aria-labelledby={title} onClose={(event) => { event.stopPropagation(); stopSound(); setIsOpen(false); }}>
        <h2 id={title}>{say('emergency.talkTitle')}</h2>
        {isOpen && <DistressCard isAuto />}
        <Button icon="close" onClick={() => talk.current?.close()}>
          {say('common.close')}
        </Button>
      </dialog>
    </>
  );
}

/** On every screen, and inside anything that covers a screen. */
export function EmergencyButton() {
  const { say } = useWords();
  return (
    <button type="button" className="emergency" onClick={() => { window.dispatchEvent(new Event(EMERGENCY_OPENS)); }}>
      <Icon name="alert" />
      <span>{say('emergency.button')}</span>
    </button>
  );
}

/** One card for all the buttons, in the top bar that is always there, so going back cannot close it. The words are fixed (SPEC R6, R7). */
function Cards() {
  const card = useRef<HTMLDialogElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const { say } = useWords();
  useEffect(() => {
    const open = () => {
      stopSound();
      card.current?.showModal();
      setIsOpen(true);
    };
    window.addEventListener(EMERGENCY_OPENS, open);
    return () => { window.removeEventListener(EMERGENCY_OPENS, open); };
  }, []);
  return (
    <dialog ref={card} className="sheet" aria-label={say('emergency.button')} onClose={() => { stopSound(); setIsOpen(false); }}>
      <h2>{say('emergency.button')}</h2>
      {isOpen && <EmergencyCard isAuto />}
      <Talk />
      <Button icon="close" onClick={() => card.current?.close()}>
        {say('common.close')}
      </Button>
    </dialog>
  );
}

export function TopBar() {
  return (
    <header className="top">
      <span className="name">Baareek</span>
      <EmergencyButton />
      <Cards />
    </header>
  );
}
