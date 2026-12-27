'use client';

import { useContext, useState } from 'react';
import { useWords } from './language.tsx';
import { Heard } from './listen.tsx';
import { Button } from './ui.tsx';

/** For the project owner, on the computer that runs the app. The server refuses it anywhere else too. */
export function SaveLabel() {
  const visit = useContext(Heard);
  const { say } = useWords();
  const [hasFailed, setHasFailed] = useState(false);
  if (typeof window === 'undefined' || !['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)) return null;
  const save = async () => {
    setHasFailed(false);
    try {
      const response = await fetch('/api/save', { method: 'POST', body: JSON.stringify(visit) });
      if (!response.ok) throw new Error('not saved');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(await response.json(), null, 2)], { type: 'application/json' }));
      link.download = 'checked-label.json';
      link.click();
      setTimeout(() => { URL.revokeObjectURL(link.href); }, 1000);
    } catch {
      setHasFailed(true);
    }
  };
  return (
    <>
      <Button icon="yes" onClick={() => void save()}>
        {say('save.button')}
      </Button>
      {hasFailed && (
        <p role="alert" className="note">
          {say('save.failed')}
        </p>
      )}
    </>
  );
}
