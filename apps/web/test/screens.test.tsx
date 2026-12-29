import { offeredLanguages, type Language, type LanguageReview } from 'label-core';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { Amount } from '../app/amount.tsx';
import { AlarmScreen, AnswerScreen, AskScreen } from '../app/ask.tsx';
import { BackScreen } from '../app/back.tsx';
import { CardScreen } from '../app/card.tsx';
import { Confirm, type Question } from '../app/confirm.tsx';
import { CannotSay, ChooseCrop } from '../app/crop.tsx';
import { TopBar } from '../app/emergency.tsx';
import { JudgePanel, MadeUp, WhatHappened, workIn } from '../app/judge.tsx';
import { ChooseLanguage, ChooseVoice, InLanguage, InVoice, LanguageButton } from '../app/language.tsx';
import { Pictures } from '../app/pictures.tsx';
import { PrivacyScreen } from '../app/privacy.tsx';
import { ProblemScreen, type Problem } from '../app/problem.tsx';
import { ResultScreen } from '../app/result.tsx';
import { TypeField } from '../app/row.tsx';
import { NOTHING, type Back, type Data } from '../app/state.ts';
import { Strength } from '../app/strength.tsx';
import { TankAnswer, TankSize } from '../app/tank.tsx';

const nothing = () => undefined;
const EMPTY: Data = { ...NOTHING, label: { sealed: '', rows: [{ crop: null, pest: null, isBlocked: false }], pack: { brand: null, formulation: null, signalWord: null, colour: null, gear: [], storage: null, strengths: [{ name: null, text: null, mustType: false }] } } };
const QUESTIONS: Question[] = ['crop', 'pest', 'reentry', 'formulation', 'brand', 'signalWord', 'colour', 'isGearListComplete', 'storage'];
const PROBLEMS: Problem[] = ['blurry', 'dark', 'unclear', 'wrong side', 'partly read', 'no rows', 'no answer', 'not a photo', 'no credits', 'daily limit', 'busy'];
const TANK = { next: 'tank', text: '', needsHelp: false } as const;
const amount = { ...TANK, kind: 'amount', working: { byArea: 5, byWater: 6, unit: 'g' } } as unknown as Parameters<typeof TankAnswer>[0]['reply'];
const ask = { ...TANK, kind: 'ask', tanks: 13.5 } as unknown as Parameters<typeof TankAnswer>[0]['reply'];
const result = { next: 'result', sentences: ['product', 'danger', 'gear', 'dose', 'water', 'waiting', 'reentry', 'storage'].map((topic) => ({ topic, text: '', needsHelp: true })), colour: null, crop: '', pest: '' } as unknown as Parameters<typeof ResultScreen>[0]['result'];

const back = (change: Partial<Back>): Back => ({ asks: [{ topic: 'tank', text: '' }], at: 0, result, tank: { litres: 15, perAcre: null }, card: [], now: 'ask', isSecond: false, note: null, ...change });

const MIXED = workIn('clef;dur=1;desc="practice", extract;dur=1;desc="practice", bulbul;dur=1200');
const SCREENS: [string, ReactNode][] = [
  ['top', <TopBar key="1" />],
  ['crop', <ChooseCrop key="1" data={EMPTY} go={nothing} />],
  ['no crop', <CannotSay key="1" title="crop.missingTitle" text="cropNotFound" onFile={nothing} />],
  ['pictures', <Pictures key="1" pictures={{ table: 'x', front: 'y' }} first="table" isFixed />],
  ['strength', <Strength key="1" data={EMPTY} step={{ name: 'strength', at: 0, note: 'does not fit' }} onDone={nothing} />],
  ['amount', <Amount key="1" units={{ days: 'unit.days' }} canBeEmpty onDone={nothing} />],
  ['result', <ResultScreen key="1" result={result} go={nothing} isPractice isMadeUp={false} />],
  ['judge', <WhatHappened key="1" value={{ work: workIn('clef;dur=1, extract;dur=1, saaras;dur=1, prism;dur=1, translate;dur=1, words;dur=1, bulbul;dur=1;desc="practice"'), note: nothing }}><JudgePanel /></WhatHappened>],
  ['judge live', <WhatHappened key="1" value={{ work: MIXED, note: nothing, isLive: true }}><JudgePanel /></WhatHappened>],
  ...[{ isPractice: true, hasLabel: false }, { isPractice: true, hasLabel: true }, { isPractice: false, hasLabel: true }].map((props, at): [string, ReactNode] => [`made up ${String(at)}`, <MadeUp key="1" {...props} />]),
  ...(['ask.notHeard', 'ask.notChecked', 'ask.noAnswer'] as const).map((note): [string, ReactNode] => [note, <AskScreen key="1" result={result} note={note} go={nothing} onClip={nothing} isPractice={note === 'ask.noAnswer'} />]),
  ['answer', <AnswerScreen key="1" result={result} answer={{ say: 'dose', text: '', needsHelp: true, heard: '...' }} go={nothing} />],
  ['privacy', <PrivacyScreen key="1" isPractice />],
  ['privacy live', <PrivacyScreen key="1" isPractice={false} />],
  ...([{ note: 'back.notHeard' }, { note: 'back.notChecked' }, { asks: [{ topic: 'gear', text: '' }] }, { asks: [{ topic: 'waiting', text: '' }] }, { now: 'right' }, { now: 'once more' }, { now: 'shopkeeper' }] satisfies Partial<Back>[]).map((change, at): [string, ReactNode] => [`back ${String(at)}`, <BackScreen key="1" back={back(change)} go={nothing} onClip={nothing} onPick={nothing} isPractice={at === 0} />]),
  ['card', <CardScreen key="1" result={result} card={(['danger', 'gear', 'tank', 'dose', 'waiting'] as const).map((topic) => ({ topic, big: null, text: '', needsHelp: true }))} go={nothing} />],
  ['alarm', <AlarmScreen key="1" alarm="both" />],
  ['tank size', <TankSize key="1" onDone={nothing} />],
  ['tank', <TankAnswer key="1" tank={{ litres: 15, perAcre: null }} reply={amount} dose="" onTank={nothing} onChange={nothing} onBack={nothing} onLabel={nothing} />],
  ['tanks', <TankAnswer key="1" tank={{ litres: 15, perAcre: null }} reply={ask} dose="" onTank={nothing} onChange={nothing} onBack={nothing} onLabel={nothing} />],
  ...QUESTIONS.map((question): [string, ReactNode] => [question, <Confirm key="1" question={question} data={EMPTY} onDone={nothing} />]),
  ...(['dose', 'basis', 'water', 'waiting'] as const).map((field): [string, ReactNode] => [field, <TypeField basis="per 10 litres" key="1" field={field} row={{ crop: null, pest: null }} note="again" onDone={nothing} onCannot={nothing} />]),
  ...PROBLEMS.flatMap((problem): [string, ReactNode][] => [
    [problem, <ProblemScreen key="1" problem={problem} onFile={nothing} onRetry={nothing} onSkip={null} />],
    [`${problem} (front)`, <ProblemScreen key="1" problem={problem} onFile={nothing} onRetry={nothing} onSkip={nothing} />],
  ]),
];

/** What a person sees or a screen reader says, without the tags. */
const wordsOf = (html: string) => `${[...html.matchAll(/(?:aria-label|alt)="([^"]*)"/g)].map(([, text]) => text).join(' ')} ${html.replaceAll(/<[^>]*>/g, ' ')}`.replaceAll(/&[a-z#0-9]+;/g, ' ');
/** Printed on the pack or the sprayer, the name of the app, or "AI", which the drafts keep as it is. */
const PRINTED = /Baareek|Formulation|Product|A\.I\.|Water|Dilution|Waiting period|Re-entry period|Clef|Document AI Extract|Saaras|Prism|Translate|Sarvam(?: 105B)?|Bulbul|\b(?:AI|POISON|DANGER|CAUTION|SG|SC|EC|HA|ml|kg|g)\b/g;

describe.each<[Language, RegExp]>([['hi', /\p{Script=Devanagari}/u], ['te', /\p{Script=Telugu}/u]])('the screens in %s', (language, script) => {
  it.each(SCREENS)('%s has no English left in it', (_, screen) => {
    const text = wordsOf(renderToStaticMarkup(<InLanguage value={language}>{screen}</InLanguage>));
    expect(text).toMatch(script);
    expect(text.replaceAll(PRINTED, '').match(/\p{Script=Latin}+/gu)).toBeNull();
  });
});

it('the language screen shows each language in its own script, and only what it is given', () => {
  const page = (languages: Language[]) => renderToStaticMarkup(<ChooseLanguage languages={languages} onChoose={nothing} />);
  expect(page(['en', 'hi'])).toContain('हिन्दी');
  expect(page(['en', 'hi'])).not.toMatch(/\p{Script=Telugu}/u);
});

describe('judge mode when the app is live', () => {
  const panel = (isLive: boolean, work = MIXED) => wordsOf(renderToStaticMarkup(<WhatHappened value={{ work, note: nothing, isLive }}><JudgePanel /></WhatHappened>));

  it('says that only the label is made up, and shows the real times', () => {
    expect(panel(true)).toContain('Bulbul made the voice. 1.2 seconds.');
    expect(panel(true)).toContain('No AI read this label, because it is made up.');
    expect(panel(true)).not.toMatch(/practice|Clef|Extract/i);
    expect(panel(true, MIXED.slice(0, 2))).not.toMatch(/practice|No Sarvam product was called/i);
    expect(panel(true, MIXED.slice(2))).not.toContain('made up');
  });

  it('says it above every screen too, and never calls a real voice practice', () => {
    const words = (isPractice: boolean) => wordsOf(renderToStaticMarkup(<MadeUp isPractice={isPractice} hasLabel />));
    expect(words(false)).toContain('Made-up label. Never use these numbers. The voice is real.');
    expect(words(true)).toContain('Practice. This is a made-up label, not your photo.');
  });
});

it('the voice is chosen apart from the screens, and there is no choice while only one is checked', () => {
  const page = (voices: Language[]) => renderToStaticMarkup(<InVoice value={{ voice: 'hi', voices, choose: nothing }}><ChooseVoice /></InVoice>);
  expect(page(['en'])).toBe('');
  expect(wordsOf(page(['en', 'hi']))).toMatch(/Language of the voice.*English.*हिन्दी/);
  expect(page(['en', 'hi'])).not.toMatch(/\p{Script=Telugu}/u);
});

it('the language button offers the Hindi voice as soon as a review of it is recorded, and says that the screens stay in English', () => {
  // Made up for this test. No review of Hindi is recorded.
  const hindi: LanguageReview = { language: 'hi', reviewer: 'Test', date: '2026-12-29', emergency: true, distress: true, templates: true };
  const page = (extra: LanguageReview[]) => {
    const voices = [...offeredLanguages(), ...offeredLanguages(extra)].map(({ language }) => language);
    return wordsOf(renderToStaticMarkup(<InVoice value={{ voice: null, voices, choose: nothing }}><LanguageButton /></InVoice>)).replaceAll(/\s+/g, ' ');
  };
  for (const none of [page([]), page([{ ...hindi, templates: false }])]) {
    expect(none).toContain('Hindi is being checked by a native speaker.');
    expect(none).not.toMatch(/\p{Script=Devanagari}|The screens stay/u);
  }
  expect(page([hindi])).toMatch(/Language: English \/ हिन्दी.*Language of the voice.*This changes only the voice\. The screens stay in English\./);
  expect(page([hindi])).not.toMatch(/being checked|only English/);
});

it('the privacy page says what goes to Sarvam when the app is live, and speaks of practice only in practice', () => {
  const words = (isPractice: boolean) => wordsOf(renderToStaticMarkup(<PrivacyScreen isPractice={isPractice} />));
  expect(words(true)).toContain('In practice mode nothing goes to Sarvam.');
  expect(words(true)).not.toMatch(/to Sarvam, whose/);
  expect(words(true)).toContain('your voice goes only to our server.');
  for (const isPractice of [true, false]) expect(words(isPractice)).toContain('What you type and choose goes to our server');
  expect(words(false)).not.toMatch(/practice/i);
  expect(words(false)).toContain('The words that the app reads aloud go to Sarvam, whose AI makes the voice.');
  expect(words(false)).toContain('The made-up label has no photo to send. Its words and your questions about it go to Sarvam in the same way.');
  for (const text of ['Your photo is made smaller on your phone', 'your voice goes to our server and to Sarvam', 'Sarvam is another company.']) expect(words(false)).toContain(text);
});

describe('what the screens say while a label is checked', () => {
  const words = (screen: ReactNode) => wordsOf(renderToStaticMarkup(screen)).replaceAll(/\s+/g, ' ');
  const row = { crop: 'Brinjal', pest: 'Borer' };

  it('says why a number is asked a second time, and only then', () => {
    const field = (note: 'again' | 'not read' | null) => words(<TypeField basis={undefined} field="dose" row={row} note={note} onDone={nothing} onCannot={nothing} />);
    expect(field('again')).toContain('We ask twice to catch mistakes.');
    expect(field('not read')).toContain('We ask twice to catch mistakes.');
    expect(field(null)).not.toContain('We ask twice');
  });

  it('says why the crop is asked after the person picked it', () => {
    const data: Data = { ...EMPTY, label: { sealed: '', rows: [{ ...row, isBlocked: false }], pack: { brand: null, formulation: null, signalWord: null, colour: null, gear: [], storage: null, strengths: [] } } };
    expect(words(<Confirm question="crop" data={data} onDone={nothing} />)).toContain('You chose this crop from what the AI read, and the AI can be wrong. Look at the photo.');
    expect(words(<Confirm question="pest" data={data} onDone={nothing} />)).not.toContain('You chose this crop');
  });

  it('a blocked row says so in the list, before anyone picks it', () => {
    const data: Data = { ...EMPTY, label: { sealed: '', rows: [{ ...row, isBlocked: false }, { crop: 'Citrus', pest: 'Mites', isBlocked: true }], pack: { brand: null, formulation: null, signalWord: null, colour: null, gear: [], storage: null, strengths: [] } } };
    const html = renderToStaticMarkup(<ChooseCrop data={data} go={nothing} />).split('<li>');
    expect(html[1]).not.toContain('Not safe to read out');
    expect(html[2]).toContain('Citrus');
    expect(html[2]).toContain('Not safe to read out. Ask an expert.');
  });
});
