'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { NOTHING, type Data, type Go, type Step } from './state.ts';

type Screen = { step: Step; data: Data };
/** Different each time the page loads, so an entry from before a reload is not taken for one of these screens. */
const visit = (): number => performance.timeOrigin;

const START: Screen[] = [{ step: { name: 'start' }, data: NOTHING }];

/** The screens of this visit. The Back button of the phone goes to the last question, not out of the app. */
export function useScreens(): Screen & { at: number; /** False after Back and Forward. */ isNew: boolean; go: Go } {
  const [{ screens, at, isNew }, set] = useState({ screens: START, at: 0, isNew: true });
  /** The same, but true at once and not after the next drawing. Two replies can come in the same moment. */
  const latest = useRef({ screens: START, at: 0 });
  const put = useCallback((next: { screens: Screen[]; at: number }, isNew = true) => {
    latest.current = next;
    set({ ...next, isNew });
  }, []);
  useEffect(() => {
    const onBack = ({ state }: PopStateEvent) => {
      const entry = state as { screen?: number; visit?: number } | null;
      const to = entry?.visit === visit() ? (entry.screen ?? 0) : 0;
      put({ ...latest.current, at: Math.min(to, latest.current.screens.length - 1) }, false);
    };
    window.addEventListener('popstate', onBack);
    return () => { window.removeEventListener('popstate', onBack); };
  }, [put]);
  const go = useCallback<Go>(
    (step, change = {}) => {
      const now = latest.current;
      const { step: open, data } = now.screens[now.at] ?? { step: { name: 'start' }, data: NOTHING };
      const before = now.screens.slice(0, now.at);
      if (open.name === 'alarm') {
        // Only the person closes an alarm, with Back. A late reply or a tap from the screen before cannot (SPEC R6, R7). A second alarm is added to it.
        if (step.name === 'alarm' && step.alarm !== open.alarm) put({ screens: [...before, { step: { name: 'alarm', alarm: 'both' }, data }], at: now.at });
        return;
      }
      window.history.pushState({ screen: now.at + 1, visit: visit() }, '');
      put({ screens: [...now.screens.slice(0, now.at + 1), { step, data: { ...data, ...change } }], at: now.at + 1 });
    },
    [put],
  );
  const { step, data } = screens[at] ?? { step: { name: 'start' }, data: NOTHING };
  return { step, data, at, isNew, go };
}
