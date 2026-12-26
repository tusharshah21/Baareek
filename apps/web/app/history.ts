'use client';

import { useCallback, useEffect, useState } from 'react';
import { NOTHING, type Data, type Go, type Step } from './state.ts';

type Screen = { step: Step; data: Data };
/** Different each time the page loads, so an entry from before a reload is not taken for one of these screens. */
const visit = (): number => performance.timeOrigin;

/** The screens of this visit. The Back button of the phone goes to the last question, not out of the app. */
export function useScreens(): Screen & { at: number; go: Go } {
  const [{ screens, at }, set] = useState<{ screens: Screen[]; at: number }>({ screens: [{ step: { name: 'start' }, data: NOTHING }], at: 0 });
  useEffect(() => {
    const onBack = ({ state }: PopStateEvent) => {
      const entry = state as { screen?: number; visit?: number } | null;
      const to = entry?.visit === visit() ? (entry.screen ?? 0) : 0;
      set((now) => ({ ...now, at: Math.min(to, now.screens.length - 1) }));
    };
    window.addEventListener('popstate', onBack);
    return () => { window.removeEventListener('popstate', onBack); };
  }, []);
  const now = screens[at] ?? { step: { name: 'start' }, data: NOTHING };
  const go = useCallback<Go>(
    (step, change = {}) => {
      window.history.pushState({ screen: at + 1, visit: visit() }, '');
      set({ screens: [...screens.slice(0, at + 1), { step, data: { ...now.data, ...change } }], at: at + 1 });
    },
    [screens, at, now.data],
  );
  return { ...now, at, go };
}
