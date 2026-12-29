'use client';

import { FIXED_TEXT, SCREEN_TEXT, screenLanguages, screenText, type FixedText, type Language, type ScreenText } from 'label-core';
import { createContext, Fragment, useContext } from 'react';
import { Icon, keep, Screen } from './ui.tsx';

const Chosen = createContext<Language>('en');
export const InLanguage = Chosen.Provider;

type Voice = { /** Null while it is the language of the screens. */ voice: Language | null; voices: Language[]; choose: (voice: Language) => void };
const ChosenVoice = createContext<Voice>({ voice: null, voices: [], choose: () => undefined });
export const InVoice = ChosenVoice.Provider;

/** The texts in the chosen language, and the language of the voice. */
export function useWords() {
  const language = useContext(Chosen);
  const { voice } = useContext(ChosenVoice);
  return {
    language,
    voice: voice ?? language,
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

/** The voice can be in another language than the screens, once a native speaker has checked everything that is spoken (SPEC R12). */
export function ChooseVoice() {
  const { voices, choose } = useContext(ChosenVoice);
  const { voice, say } = useWords();
  if (voices.length < 2) return null;
  return (
    <fieldset className="options">
      <legend>{say('voice.title')}</legend>
      {voices.map((one) => (
        <label key={one} className="option" lang={one}>
          <input type="radio" name="voice" checked={one === voice} onChange={() => { choose(one); }} />
          <span>{SCREEN_TEXT['language.name'][one]}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** On the first screen. It names only reviewed languages, and offers a voice as soon as its review is recorded (SPEC R12). */
export function LanguageButton() {
  const { voices } = useContext(ChosenVoice);
  const { say } = useWords();
  const isVoiceOnly = voices.some((one) => !screenLanguages().includes(one));
  return (
    <div className="language">
      <details>
        <summary className="button">
          <Icon name="globe" />
          <span>
            {say('language.button')}:{' '}
            {voices.map((one, index) => (
              <Fragment key={one}>
                {index > 0 && ' / '}
                <span lang={one}>{SCREEN_TEXT['language.name'][one]}</span>
              </Fragment>
            ))}
          </span>
        </summary>
        {voices.length < 2 ? <p>{say('language.englishToday')}</p> : <ChooseVoice />}
      </details>
      {isVoiceOnly && <p>{say('language.voiceOnly')}</p>}
      {!voices.includes('hi') && <p>{say('language.soon')}</p>}
    </div>
  );
}
