'use client';

import { asciiDigits, type ScreenText } from 'label-core';
import { useId, useState, type ReactNode, type SubmitEvent } from 'react';
import { useWords } from './language.tsx';
import { Button } from './ui.tsx';

/** Digits in any Indian script, with one decimal point. The server reads the number. */
export const isNumber = (text: string): boolean => /^\p{Nd}+(?:\.\p{Nd}+)?$/u.test(text.trim());
export const toNumber = (text: string): number => Number(asciiDigits(text.trim()) ?? NaN);
/** Null when the number can be used. */
export function wrongNumber(text: string): ScreenText | null {
  if (text.includes(',')) return 'amount.comma';
  return isNumber(text) ? null : 'amount.digits';
}

export function Choices<T extends string>({ legend, options, value, onChange, picture, valuesOf }: { legend: string; options: Record<T, ScreenText>; value: T | null; onChange: (value: T) => void; picture?: (value: T) => ReactNode; valuesOf?: (value: T) => Record<string, string> }) {
  const { say } = useWords();
  const name = useId();
  return (
    <fieldset className="options">
      <legend>{legend}</legend>
      {(Object.keys(options) as T[]).map((option) => (
        <label key={option} className="option">
          <input type="radio" name={name} checked={value === option} onChange={() => { onChange(option); }} />
          {picture?.(option)}
          <span>{say(options[option], valuesOf?.(option))}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function Box({ label, value, onChange, isNumeric = false }: { label: string; value: string; onChange: (value: string) => void; isNumeric?: boolean }) {
  const id = useId();
  return (
    <div className="box">
      <label htmlFor={id}>{label}</label>
      <input id={id} value={value} maxLength={150} autoComplete="off" autoCapitalize="off" spellCheck={false} {...(isNumeric && { inputMode: 'decimal' as const })} onChange={({ target }) => { onChange(target.value); }} />
    </div>
  );
}

/** A form with one main button. What is wrong is said beside it, with what to do. */
export function Ask({ onNext, children }: { onNext: () => string | null; children: ReactNode }) {
  const { say } = useWords();
  const [wrong, setWrong] = useState<string | null>(null);
  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    setWrong(onNext());
  };
  return (
    <form onSubmit={submit}>
      {children}
      <p role="alert" className="wrong">
        {wrong}
      </p>
      <Button icon="next" isMain type="submit">
        {say('common.next')}
      </Button>
    </form>
  );
}

const PRINTED = { number: 'amount.number', nothing: 'amount.nothing', words: 'amount.words' } as const;
type Printed = keyof typeof PRINTED;
type Props<U extends string> = { units: Record<U, ScreenText>; canBeEmpty: boolean; onDone: (text: string) => void };

/** One printed amount, as text: "200-300 g", "nothing printed", or the printed words. */
export function Amount<U extends string>({ units, canBeEmpty, onDone }: Props<U>) {
  const { say } = useWords();
  const all = Object.keys(units) as U[];
  const [printed, setPrinted] = useState<Printed>('number');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [words, setWords] = useState('');
  const [unit, setUnit] = useState<U | null>(all.length === 1 ? (all[0] ?? null) : null);

  const finish = (): string | null => {
    if (printed === 'nothing') onDone('nothing printed');
    else if (printed === 'words') {
      if (words.trim() === '') return say('amount.noWords');
      onDone(words);
    } else {
      const wrong = wrongNumber(first);
      if (wrong) return say(wrong);
      if (toNumber(first) === 0) return say('amount.zero');
      if (second.trim() !== '' && !isNumber(second)) return say('amount.secondDigits');
      if (second.trim() !== '' && toNumber(second) <= toNumber(first)) return say('amount.larger');
      if (!unit) return say('amount.unit');
      onDone(`${first.trim()}${second.trim() && `-${second.trim()}`} ${unit}`);
    }
    return null;
  };

  return (
    <Ask onNext={finish}>
      {canBeEmpty && <Choices legend={say('amount.printed')} options={PRINTED} value={printed} onChange={setPrinted} />}
      {printed === 'number' && (
        <>
          <div className="pair">
            <Box label={say('amount.first')} value={first} onChange={setFirst} isNumeric />
            <Box label={say('amount.second')} value={second} onChange={setSecond} isNumeric />
          </div>
          {all.length > 1 ? <Choices legend={say('amount.measured')} options={units} value={unit} onChange={setUnit} /> : <p>{say(units[all[0] as U])}</p>}
        </>
      )}
      {printed === 'words' && <Box label={say('amount.typeWords')} value={words} onChange={setWords} />}
    </Ask>
  );
}
