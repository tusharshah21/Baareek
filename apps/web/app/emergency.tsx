'use client';

import { FIXED_TEXT } from 'label-core';
import { createContext, useContext, useId, useRef } from 'react';
import { Listen, stopSound } from './listen.tsx';
import { Button, Call, Icon, keep } from './ui.tsx';

/** The photos that the person took, for a doctor. Never the made-up label. */
export const TakenPhotos = createContext<string[]>([]);

/** On every screen, and inside anything that covers a screen. The words are fixed (SPEC R6, R7). */
export function Emergency() {
  const card = useRef<HTMLDialogElement>(null);
  const talk = useRef<HTMLDialogElement>(null);
  const photos = useContext(TakenPhotos);
  const title = useId();
  const open = () => {
    stopSound();
    card.current?.showModal();
  };
  return (
    <>
      <button type="button" className="emergency" onClick={open}>
        <Icon name="alert" />
        <span>Emergency</span>
      </button>
      <dialog ref={card} className="sheet" aria-label="Emergency">
        <h2>Emergency</h2>
        <p className="large">{keep(FIXED_TEXT.emergency.en)}</p>
        <Call who="emergency" isMain />
        <Call who="poisons" />
        <Listen say="emergency" />
        <Button icon="talk" onClick={() => { stopSound(); talk.current?.showModal(); }}>
          I need to talk to someone
        </Button>
        {photos.length > 0 && <p>Show this photo to the doctor.</p>}
        {photos.map((url) => (
          <img key={url} className="for-doctor" src={url} alt="Your photo of the label" />
        ))}
        <Button icon="close" onClick={() => card.current?.close()}>
          Close
        </Button>
      </dialog>
      <dialog ref={talk} className="sheet" aria-labelledby={title}>
        <h2 id={title}>You are not alone</h2>
        <p className="large">{keep(FIXED_TEXT.distress.en)}</p>
        <Call who="distress" isMain />
        <Call who="emergency" />
        <Listen say="distress" />
        <Button icon="close" onClick={() => talk.current?.close()}>
          Close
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
