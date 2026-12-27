'use client';

import type { ScreenText } from 'label-core';
import { Call } from './call.tsx';
import { useWords } from './language.tsx';
import { Listen } from './listen.tsx';
import type { Data, Go } from './state.ts';
import { Button, Icon, Screen } from './ui.tsx';
import { TakePhoto } from './take.tsx';

export function ChooseCrop({ data, go }: { data: Data; go: Go }) {
  const { say } = useWords();
  const { rows = [], pack } = data.label ?? {};
  const choose = (row: number) => {
    const isBlocked = rows[row]?.isBlocked ?? true;
    go(isBlocked ? { name: 'caution' } : pack?.strengths.length ? { name: 'strength', at: 0, note: null } : { name: 'caution' }, { row, strengths: [], typings: [], typed: {}, isSecondTry: false, confirm: null, answers: {} });
  };
  return (
    <Screen title={say('crop.title')}>
      <ul className="choices">
        {rows.map(({ crop, pest, isBlocked }, index) => (
          <li key={index}>
            <button type="button" className="button" onClick={() => { choose(index); }}>
              <span>
                <strong>{crop ?? say('crop.notRead')}</strong>
                <br />
                {pest ?? say('crop.pestNotRead')}
                {isBlocked && (
                  <>
                    <br />
                    {say('crop.blocked')}
                  </>
                )}
              </span>
              <Icon name="next" />
            </button>
          </li>
        ))}
      </ul>
      <Button icon="no" onClick={() => { go({ name: 'no crop' }); }}>
        {say('crop.missing')}
      </Button>
    </Screen>
  );
}

/** The approved words for a crop that was not read, or for a row that nobody can confirm. */
export function CannotSay({ title, text, onFile, onBack }: { title: ScreenText; text: 'cropNotFound' | 'cropNotConfirmed' | 'caution'; onFile: (file: File) => void; onBack?: () => void }) {
  const { say, fixed } = useWords();
  return (
    <Screen title={say(title)}>
      <p className="large">{fixed(text)}</p>
      <Listen say={text} isAuto />
      <Call who="farming" />
      <TakePhoto label="photo.again" onFile={onFile} />
      {onBack && (
        <Button icon="again" onClick={onBack}>
          {say('common.back')}
        </Button>
      )}
    </Screen>
  );
}
