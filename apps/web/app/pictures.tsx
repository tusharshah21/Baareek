'use client';

import { useRef, useState } from 'react';
import type { Side } from './state.ts';
import { Emergency } from './emergency.tsx';
import { Button, Icon } from './ui.tsx';

const NAMES: Record<Side, string> = { table: 'Photo of the table', front: 'Photo of the front' };
const SIZES = ['fit', 'large-photo', 'largest'] as const;

/** The whole photo, always in view while a person checks a value. It is never called a crop, and nothing is marked on it (SPEC R3). */
export function Pictures({ pictures, first, isFixed }: { pictures: Partial<Record<Side, string>>; first: Side; isFixed: boolean }) {
  const sheet = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState<Side | null>(null);
  const [size, setSize] = useState(1);
  const start: Side = pictures[first] ? first : 'table';
  const side = chosen ?? start;
  const other: Side = side === 'table' ? 'front' : 'table';
  return (
    <div className={isFixed ? 'pictures' : 'pictures moves'}>
      <button type="button" className="picture" onClick={() => sheet.current?.showModal()}>
        <img src={pictures[side]} alt={NAMES[side]} />
        <span className="enlarge">
          <Icon name="zoom" />
          Make it bigger
        </span>
      </button>
      {pictures[other] && (
        <button type="button" className="swap" onClick={() => { setChosen(other); }}>
          <span>Show the {other === 'table' ? 'table' : 'front'}</span>
        </button>
      )}
      <dialog ref={sheet} className="viewer" aria-label={NAMES[side]}>
        <div className="viewer-top">
          <Button icon="close" onClick={() => sheet.current?.close()}>
            Back
          </Button>
          <Emergency />
        </div>
        <div className="viewer-photo" tabIndex={0} role="group" aria-label="Move the photo with your finger">
          <img className={SIZES[size]} src={pictures[side]} alt={NAMES[side]} />
        </div>
        <Button icon="zoom" onClick={() => { setSize((size + 1) % SIZES.length); }}>
          {size === SIZES.length - 1 ? 'Show all of it' : 'Bigger'}
        </Button>
      </dialog>
    </div>
  );
}
