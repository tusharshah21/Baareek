'use client';

import { useRef, useState } from 'react';
import type { Side } from './state.ts';
import { EmergencyButton } from './emergency.tsx';
import { useWords } from './language.tsx';
import { Button, Icon } from './ui.tsx';

const SIZES = ['fit', 'large-photo', 'largest'] as const;

/** The whole photo, always in view while a person checks a value. It is never called a crop, and nothing is marked on it (SPEC R3). */
export function Pictures({ pictures, first, isFixed }: { pictures: Partial<Record<Side, string>>; first: Side; isFixed: boolean }) {
  const { say } = useWords();
  const sheet = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState<Side | null>(null);
  const [size, setSize] = useState(1);
  const start: Side = pictures[first] ? first : 'table';
  const side = chosen ?? start;
  const other: Side = side === 'table' ? 'front' : 'table';
  return (
    <div className={isFixed ? 'pictures' : 'pictures moves'}>
      <button type="button" className="picture" onClick={() => sheet.current?.showModal()}>
        <img src={pictures[side]} alt={say(`picture.${side}`)} />
        <span className="enlarge">
          <Icon name="zoom" />
          {say('picture.enlarge')}
        </span>
      </button>
      {pictures[other] && (
        <button type="button" className="swap" onClick={() => { setChosen(other); }}>
          <span>{say(other === 'table' ? 'picture.showTable' : 'picture.showFront')}</span>
        </button>
      )}
      <dialog ref={sheet} className="viewer" aria-label={say(`picture.${side}`)}>
        <div className="viewer-top">
          <Button icon="close" onClick={() => sheet.current?.close()}>
            {say('common.back')}
          </Button>
          <EmergencyButton />
        </div>
        <div className="viewer-photo" tabIndex={0} role="group" aria-label={say('picture.move')}>
          <img className={SIZES[size]} src={pictures[side]} alt={say(`picture.${side}`)} />
        </div>
        <Button icon="zoom" onClick={() => { setSize((size + 1) % SIZES.length); }}>
          {say(size === SIZES.length - 1 ? 'picture.all' : 'picture.bigger')}
        </Button>
      </dialog>
    </div>
  );
}
