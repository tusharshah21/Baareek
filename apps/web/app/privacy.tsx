'use client';

import { useWords } from './language.tsx';
import { Button, Screen } from './ui.tsx';

const TEXTS = ['name', 'photo', 'typed', 'voice', 'words', 'madeUp', 'sarvam', 'phone', 'address'] as const;
/** In practice mode the photo and the voice go to our server only, so the page says that first, and leaves out what only a live app does. */
const PRACTICE = ['practice', 'name', 'practicePhoto', 'typed', 'practiceVoice', 'sarvam', 'phone', 'address'] as const;

/** SPEC section 16, in plain words. */
export function PrivacyScreen({ isPractice }: { isPractice: boolean }) {
  const { say } = useWords();
  return (
    <Screen title={say('privacy.title')}>
      {(isPractice ? PRACTICE : TEXTS).map((text) => (
        <p key={text} className="large">
          {say(`privacy.${text}`)}
        </p>
      ))}
      <Button icon="again" onClick={() => { window.history.back(); }}>
        {say('common.back')}
      </Button>
    </Screen>
  );
}
