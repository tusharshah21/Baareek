'use client';

import type { Answer } from 'label-core';
import { useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { Ask, Box } from './amount.tsx';
import { useWords } from './language.tsx';
import { Button, Screen } from './ui.tsx';

type Props = {
  title: string;
  /** What the AI read. Null when it read nothing, or when it must not be shown. */
  read: string | null;
  mustType?: boolean;
  /** Without this answer the visit cannot go on, so there is no "I can't read it". */
  isNeeded?: boolean;
  hint?: string;
  example?: string;
  /** Beside what was read. */
  picture?: ReactNode;
  editor?: (done: (text: string) => void) => ReactNode;
  children?: ReactNode;
  onDone: (answer: Answer) => void;
};

function Typed({ example, onDone }: { example: string | undefined; onDone: (text: string) => void }) {
  const { say } = useWords();
  const [text, setText] = useState('');
  const finish = (): string | null => {
    if (text.trim() === '') return say('check.empty');
    onDone(text.trim());
    return null;
  };
  return (
    <Ask onNext={finish}>
      <Box label={example ? say('check.typeSuch', { example }) : say('check.type')} value={text} onChange={setText} />
    </Ask>
  );
}

/** One field against the photo: it matches, fix it, or I can't read it (SPEC 7.2). */
export function Check({ title, read, mustType = false, isNeeded = false, hint, example, picture, editor, children, onDone }: Props) {
  const { say } = useWords();
  const [isFixing, setIsFixing] = useState(mustType || (read === null && isNeeded));
  const editing = useRef<HTMLDivElement>(null);
  /** The button that had the focus goes away, so the first box gets it. */
  const fix = () => {
    flushSync(() => { setIsFixing(true); });
    editing.current?.querySelector('input')?.focus();
  };
  const fixed = (text: string) => { onDone({ choice: 'fixed', text }); };
  return (
    <Screen title={title}>
      {hint && <p>{hint}</p>}
      {!isFixing && read !== null && (
        <p className="read">
          {picture}
          {read}
        </p>
      )}
      {!isFixing && read === null && <p>{say('check.notFound')}</p>}
      {isFixing ? (
        <div ref={editing}>{editor?.(fixed) ?? <Typed example={example} onDone={fixed} />}</div>
      ) : read === null ? (
        <Button icon="pencil" isMain onClick={fix}>
          {say('check.typeIt')}
        </Button>
      ) : (
        <>
          <Button icon="yes" isMain onClick={() => { onDone({ choice: 'matches' }); }}>
            {say('check.matches')}
          </Button>
          <Button icon="pencil" onClick={fix}>
            {say('check.fix')}
          </Button>
        </>
      )}
      {!isNeeded && (
        <Button icon="no" onClick={() => { onDone({ choice: 'cannot read' }); }}>
          {say(read === null && !mustType ? 'check.notThere' : 'common.cannotRead')}
        </Button>
      )}
      {children}
    </Screen>
  );
}
