'use client';

import { asciiDigits } from 'label-core';
import { useId, useState, type ReactNode, type SubmitEvent } from 'react';
import { Button } from './ui.tsx';

/** Digits in any Indian script, with one decimal point. The server reads the number. */
export const isNumber = (text: string): boolean => /^\p{Nd}+(?:\.\p{Nd}+)?$/u.test(text.trim());
export const toNumber = (text: string): number => Number(asciiDigits(text.trim()) ?? NaN);
/** Null when the number can be used. */
export function wrongNumber(text: string): string | null {
  if (text.includes(',')) return 'Do not use a comma. Type 2.5 for two and a half, and 1000 for one thousand.';
  return isNumber(text) ? null : 'Type the number in the first box. Use only digits.';
}

export function Choices<T extends string>({ legend, options, value, onChange, picture }: { legend: string; options: Record<T, string>; value: T | null; onChange: (value: T) => void; picture?: (value: T) => ReactNode }) {
  const name = useId();
  return (
    <fieldset className="options">
      <legend>{legend}</legend>
      {(Object.keys(options) as T[]).map((option) => (
        <label key={option} className="option">
          <input type="radio" name={name} checked={value === option} onChange={() => { onChange(option); }} />
          {picture?.(option)}
          <span>{options[option]}</span>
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
export function Ask({ onNext, children, next = 'Next' }: { onNext: () => string | null; children: ReactNode; next?: string }) {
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
        {next}
      </Button>
    </form>
  );
}

const PRINTED = { number: 'A number', nothing: 'Nothing, or only a dash', words: 'Words, not a number' };
type Printed = keyof typeof PRINTED;
type Props<U extends string> = { units: Record<U, string>; canBeEmpty: boolean; onDone: (text: string) => void };

/** One printed amount, as text: "200-300 g", "nothing printed", or the printed words. */
export function Amount<U extends string>({ units, canBeEmpty, onDone }: Props<U>) {
  const all = Object.keys(units) as U[];
  const [printed, setPrinted] = useState<Printed>('number');
  const [first, setFirst] = useState('');
  const [second, setSecond] = useState('');
  const [words, setWords] = useState('');
  const [unit, setUnit] = useState<U | null>(all.length === 1 ? (all[0] ?? null) : null);

  const finish = (): string | null => {
    if (printed === 'nothing') onDone('nothing printed');
    else if (printed === 'words') {
      if (words.trim() === '') return 'Type the words that you see in the photo.';
      onDone(words);
    } else {
      const wrong = wrongNumber(first);
      if (wrong) return wrong;
      if (toNumber(first) === 0) return 'I cannot use 0. Look at the photo again. If 0 is printed, press "I can\'t read it".';
      if (second.trim() !== '' && !isNumber(second)) return 'Type only digits in the second box, or leave it empty.';
      if (second.trim() !== '' && toNumber(second) <= toNumber(first)) return 'The second number must be larger than the first. Look at the photo again.';
      if (!unit) return 'Choose what is printed after the number.';
      onDone(`${first.trim()}${second.trim() && `-${second.trim()}`} ${unit}`);
    }
    return null;
  };

  return (
    <Ask onNext={finish}>
      {canBeEmpty && <Choices legend="What is printed there?" options={PRINTED} value={printed} onChange={setPrinted} />}
      {printed === 'number' && (
        <>
          <div className="pair">
            <Box label="Number" value={first} onChange={setFirst} isNumeric />
            <Box label="Second number, if there is one" value={second} onChange={setSecond} isNumeric />
          </div>
          {all.length > 1 ? <Choices legend="Measured in" options={units} value={unit} onChange={setUnit} /> : <p>{units[all[0] as U]}</p>}
        </>
      )}
      {printed === 'words' && <Box label="Type the words" value={words} onChange={setWords} />}
    </Ask>
  );
}
