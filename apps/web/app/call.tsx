'use client';

import { HELPLINES } from 'label-core';
import { useWords } from './language.tsx';
import { Icon } from './ui.tsx';

export function Call({ who, isMain = false }: { who: keyof typeof HELPLINES; isMain?: boolean }) {
  const { say } = useWords();
  return (
    <a className={isMain ? 'button main-button' : 'button'} href={`tel:${HELPLINES[who].replaceAll(/[ -]/g, '')}`}>
      <Icon name="phone" />
      <span>
        {say(`call.${who}`)} <span className="number">{HELPLINES[who]}</span>
      </span>
    </a>
  );
}
