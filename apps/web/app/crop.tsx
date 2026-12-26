'use client';

import { FIXED_TEXT } from 'label-core';
import { Listen } from './listen.tsx';
import type { Data, Go } from './state.ts';
import { Button, Call, Icon, keep, Screen } from './ui.tsx';
import { TakePhoto } from './take.tsx';

export function ChooseCrop({ data, go }: { data: Data; go: Go }) {
  const { rows = [], pack } = data.label ?? {};
  const choose = (row: number) => {
    const isBlocked = rows[row]?.isBlocked ?? true;
    go(isBlocked ? { name: 'caution' } : pack?.strengths.length ? { name: 'strength', at: 0, note: null } : { name: 'caution' }, { row, strengths: [], typings: [], typed: {}, isSecondTry: false, confirm: null, answers: {} });
  };
  return (
    <Screen title="Which crop will you spray?">
      <ul className="choices">
        {rows.map(({ crop, pest }, index) => (
          <li key={index}>
            <button type="button" className="button" onClick={() => { choose(index); }}>
              <span>
                <strong>{crop ?? 'A crop I could not read'}</strong>
                <br />
                {pest ?? 'pest not read'}
              </span>
              <Icon name="next" />
            </button>
          </li>
        ))}
      </ul>
      <Button icon="no" onClick={() => { go({ name: 'no crop' }); }}>
        My crop is not here
      </Button>
    </Screen>
  );
}

/** The approved words for a crop that was not read, or for a row that nobody can confirm. */
export function CannotSay({ title, text, onFile }: { title: string; text: 'cropNotFound' | 'caution'; onFile: (file: File) => void }) {
  return (
    <Screen title={title}>
      <p className="large">{keep(FIXED_TEXT[text].en)}</p>
      <Listen say={text} />
      <Call who="farming" />
      <TakePhoto label="Take the photo again" onFile={onFile} />
    </Screen>
  );
}
