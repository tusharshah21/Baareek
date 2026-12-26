'use client';

import { createContext, useContext } from 'react';
import { useWords } from './language.tsx';

const PRODUCTS = ['clef', 'extract', 'saaras', 'prism', 'translate', 'words', 'bulbul'] as const;
type Work = { product: (typeof PRODUCTS)[number]; seconds: number; isPractice: boolean };

/** From the Server-Timing header: `clef;dur=812, bulbul;dur=430;desc="practice"`. */
export const workIn = (header: string | null): Work[] =>
  (header ?? '').split(',').flatMap((part) => {
    const [name = '', dur = '', desc = ''] = part.trim().split(';');
    const product = PRODUCTS.find((known) => known === name);
    return product ? [{ product, seconds: Number(dur.replace('dur=', '')) / 1000, isPractice: desc.includes('practice') }] : [];
  });

type Happened = { work: Work[]; note: (response: Response) => void };
export const WhatHappened = createContext<Happened>({ work: [], note: () => undefined });

/** Which Sarvam product did each step, and how long it took (SPEC 7.3). */
export function JudgePanel() {
  const { say } = useWords();
  const { work } = useContext(WhatHappened);
  if (work.length === 0) return null;
  const used = PRODUCTS.map((product) => ({ product, steps: work.filter((step) => step.product === product) })).filter(({ steps }) => steps.length > 0);
  return (
    <section className="judge">
      <h2>{say('judge.title')}</h2>
      <ul>
        {used.map(({ product, steps }) => (
          <li key={product}>
            {say(`judge.${product}`)} {steps.some(({ isPractice }) => isPractice) ? say('judge.notReal') : say('judge.seconds', { seconds: steps.reduce((sum, { seconds }) => sum + seconds, 0).toFixed(1) })}
          </li>
        ))}
      </ul>
      <p>{say('judge.code')}</p>
      {work.every(({ isPractice }) => isPractice) && <p>{say('judge.practice')}</p>}
    </section>
  );
}
