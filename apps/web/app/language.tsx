'use client';

import { FIXED_TEXT, SCREEN_TEXT, screenText, type FixedText, type Language, type ScreenText } from 'label-core';
import { createContext, useContext } from 'react';
import { keep, Screen } from './ui.tsx';

const Chosen = createContext<Language>('en');
export const InLanguage = Chosen.Provider;

/** The texts in the chosen language. */
export function useWords() {
  const language = useContext(Chosen);
  return {
    language,
    say: (name: ScreenText, values?: Record<string, string>): string => screenText(name, language, values),
    fixed: (name: FixedText): string => keep(FIXED_TEXT[name][language]),
  };
}

/** Each language in its own script. The page gives it only reviewed languages (SPEC R12). */
export function ChooseLanguage({ languages, onChoose }: { languages: Language[]; onChoose: (language: Language) => void }) {
  return (
    <Screen title={languages.map((language) => SCREEN_TEXT['language.title'][language]).join(' / ')}>
      {languages.map((language) => (
        <button key={language} type="button" lang={language} className="button main-button" onClick={() => { onChoose(language); }}>
          <span>{SCREEN_TEXT['language.name'][language]}</span>
        </button>
      ))}
    </Screen>
  );
}
