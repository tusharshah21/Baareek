'use client';

import { HELPLINES } from 'label-core';
import { useEffect, useRef, type ReactNode } from 'react';

const ICONS = {
  again: 'M4 4v6h6 M20 20v-6h-6 M5.5 15a7 7 0 0 0 12 2.5L20 14 M18.5 9a7 7 0 0 0-12-2.5L4 10',
  alert: 'M12 3 22 20H2Z M12 9v5 M12 17v.5',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3Z M12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
  close: 'M5 5l14 14 M19 5 5 19',
  gallery: 'M3 4h18v16H3Z M3 16l5-5 4 4 3-3 6 6 M15 8v.5',
  next: 'M4 12h16 M13 5l7 7-7 7',
  no: 'M5 5l14 14 M19 5 5 19',
  pause: 'M8 5v14 M16 5v14',
  pencil: 'M4 20l1-5L16 4l4 4L9 19Z M14 6l4 4',
  phone: 'M5 3h4l2 5-3 2a12 12 0 0 0 6 6l2-3 5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 5a2 2 0 0 1 2-2Z',
  sound: 'M4 9h4l5-4v14l-5-4H4Z M16 9a4 4 0 0 1 0 6 M18.5 6a8 8 0 0 1 0 12',
  talk: 'M3 4h18v13H10l-5 4v-4H3Z M8 9h8 M8 12.5h5',
  tank: 'M7 7h10v14H7Z M10 7V3h4v4 M7 13h10',
  yes: 'M4 13l5 5L20 6',
  zoom: 'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z M15 15l6 6 M10 7v6 M7 10h6',
};
export type IconName = keyof typeof ICONS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

type ButtonProps = { icon: IconName; children: ReactNode; onClick?: () => void; isMain?: boolean; type?: 'button' | 'submit' };
export function Button({ icon, children, onClick, isMain = false, type = 'button' }: ButtonProps) {
  return (
    <button type={type} className={isMain ? 'button main-button' : 'button'} onClick={onClick}>
      <Icon name={icon} />
      <span>{children}</span>
    </button>
  );
}

const SERVICES = { emergency: 'Call', poisons: 'Call poisons centre', distress: 'Call Tele MANAS', farming: 'Call Kisan Call Centre' };
export function Call({ who, isMain = false }: { who: keyof typeof HELPLINES; isMain?: boolean }) {
  return (
    <a className={isMain ? 'button main-button' : 'button'} href={`tel:${HELPLINES[who].replaceAll(/[ -]/g, '')}`}>
      <Icon name="phone" />
      <span>
        {SERVICES[who]} <span className="number">{HELPLINES[who]}</span>
      </span>
    </a>
  );
}

/** Keeps a number on the same line as its unit, and a telephone number together. */
export const keep = (text: string): string => text.replaceAll(/(\p{Nd}) (?=[\p{L}\p{Nd}])/gu, `$1${String.fromCharCode(160)}`);

/** One question. A new screen starts at the top, and a screen reader hears its title. */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [title]);
  return (
    <main>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </main>
  );
}
