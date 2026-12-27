'use client';

import { useWords } from './language.tsx';
import { Button, Screen } from './ui.tsx';

const TEXTS = ['name', 'photo', 'voice', 'sarvam', 'phone', 'address', 'practice'] as const;

/** SPEC section 16, in plain words. */
export function PrivacyScreen() {
  const { say } = useWords();
  return (
    <Screen title={say('privacy.title')}>
      {TEXTS.map((text) => (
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
