'use client';

import { offeredLanguages, screenLanguages, type Alarm, type Language, type StrengthAnswer, type Tank, type Typing } from 'label-core';
import { useEffect, useRef, useState } from 'react';
import type { AskReply } from '../server/ask.ts';
import type { BackReply } from '../server/back.ts';
import type { Read } from '../server/read.ts';
import type { Sample } from '../server/sample.ts';
import type { VisitReply } from '../server/visit.ts';
import { AlarmScreen, AnswerScreen, AskScreen } from './ask.tsx';
import { BackScreen, startBack } from './back.tsx';
import { CardScreen } from './card.tsx';
import { answeredAlready, areComplete, Confirm, nextQuestion } from './confirm.tsx';
import { CannotSay, ChooseCrop } from './crop.tsx';
import { useScreens } from './history.ts';
import { prepare, type Picture } from './photo.ts';
import { MadeUp, WhatHappened, workIn } from './judge.tsx';
import { ChooseLanguage, InLanguage, InVoice, LanguageButton, useWords } from './language.tsx';
import { EMERGENCY_OPENS, Heard, Opened } from './listen.tsx';
import { Pictures } from './pictures.tsx';
import { PrivacyScreen } from './privacy.tsx';
import { ProblemScreen, problemFrom } from './problem.tsx';
import { ResultScreen } from './result.tsx';
import { TypeField } from './row.tsx';
import { NOTHING, type Answers, type Back, type Data, type Result, type Side, type Step } from './state.ts';
import { Strength } from './strength.tsx';
import { TankAnswer, TankSize } from './tank.tsx';
import { TakePhoto } from './take.tsx';
import { TakenPhotos, TopBar } from './emergency.tsx';
import { Button, Screen } from './ui.tsx';

const ALL_FIELDS = ['dose', 'basis', 'water', 'waiting'] as const;
/** Fields to look for on the front of the pack first. */
const ON_FRONT = new Set<keyof Answers>(['formulation', 'brand', 'signalWord', 'colour']);

const madeUp = (side: Side): string => `/made-up-${side}.svg`;

/** What the server works everything out from again. */
const sent = ({ label, row, strengths, typings, isSecondTry, answers }: Data, tank?: Tank) => ({
  sealed: label?.sealed,
  visit: { row, strengths, typings, isSecondTry, ...(areComplete(answers) && { answers }), ...(tank && { tank }) },
});

/** Only reviewed languages (SPEC R12). With one, there is nothing to ask. */
const OFFERED = screenLanguages();
const VOICES = offeredLanguages().map(({ language }) => language);

/** Not while the emergency card is open: loading the page again would close it. */
function reload(): void {
  if (document.querySelector('dialog[open]')) document.addEventListener('close', reload, { capture: true, once: true });
  else window.location.reload();
}

export function Visit({ isPractice, hasSaved }: { isPractice: boolean; /** A real checked label opens instead of the made-up one. */ hasSaved: boolean }) {
  const [language, setLanguage] = useState<Language | null>(OFFERED.length === 1 ? (OFFERED[0] ?? null) : null);
  const [voice, setVoice] = useState<Language | null>(null);
  useEffect(() => {
    if (language) document.documentElement.lang = language;
  }, [language]);
  return (
    <InLanguage value={language ?? OFFERED[0] ?? 'en'}>
      <InVoice value={{ voice, voices: VOICES, choose: setVoice }}>
        {language ? (
          <Flow isPractice={isPractice} hasSaved={hasSaved} />
        ) : (
          <>
            <TopBar />
            <ChooseLanguage languages={OFFERED} onChoose={setLanguage} />
          </>
        )}
      </InVoice>
    </InLanguage>
  );
}

/** One visit: photo, typing, checked sentences. Nothing is saved, so closing the page loses it. */
function Flow({ isPractice, hasSaved }: { isPractice: boolean; hasSaved: boolean }) {
  const { language, say } = useWords();
  const { step, data, at, isNew, go } = useScreens();
  const [busy, setBusy] = useState<Picture | 'checking' | null>(null);
  /** The screen where the connection was lost. The note belongs to that screen only. */
  const [offlineAt, setOfflineAt] = useState<number | null>(null);
  const [work, setWork] = useState<ReturnType<typeof workIn>>([]);
  const note = (response: Response) => { setWork((before) => [...before, ...workIn(response.headers.get('Server-Timing'))]); };
  const running = useRef<{ control: AbortController; isQuestion: boolean; hasLeft: boolean; /** The server was there, so a missing answer is not a lost connection. */ hasReached: boolean } | null>(null);
  const shown = useRef(step);
  useEffect(() => { shown.current = step; }, [step]);
  /** Goes up with each alarm, so that what was started before it cannot cover it. */
  const alarms = useRef(0);
  const raise = (alarm: NonNullable<Alarm>) => {
    alarms.current += 1;
    go({ name: 'alarm', alarm });
  };

  useEffect(() => {
    // Only on https or this computer. Without it the app still works, but not from the start in flight mode.
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    // Back during a request stops it, so a late answer cannot move the person forward.
    const onBack = () => {
      if (running.current?.isQuestion) onEmergency();
      else running.current?.control.abort('back');
    };
    // A question goes on behind the card, and after Back, only to find an alarm in it. Reading a photo goes on too, because it is paid for.
    const onEmergency = () => {
      if (!running.current?.isQuestion) return;
      running.current.hasLeft = true;
      setBusy(null);
    };
    window.addEventListener('popstate', onBack);
    window.addEventListener(EMERGENCY_OPENS, onEmergency);
    return () => {
      window.removeEventListener('popstate', onBack);
      window.removeEventListener(EMERGENCY_OPENS, onEmergency);
    };
  }, []);

  /** Null when there was no answer in time, and `back` when the person went back. An alarm comes through also then. */
  const ask = async <T,>(url: string, body: BodyInit, seconds: number): Promise<T | 'back' | null> => {
    const control = new AbortController();
    const request = { control, isQuestion: url === '/api/ask', hasLeft: false, hasReached: false };
    running.current = request;
    const timer = setTimeout(() => {
      request.hasReached = true;
      control.abort('slow');
    }, seconds * 1000);
    try {
      const response = await fetch(url, { method: 'POST', body, signal: control.signal });
      request.hasReached = true;
      note(response);
      const reply = (await response.json()) as T;
      if ((reply as { next?: string }).next !== 'alarm') return request.hasLeft ? 'back' : reply;
      // An alarm ends whatever else runs, so no later reply can cover it. Another question goes on, because it can hold an alarm too.
      if (running.current !== request) {
        if (running.current.isQuestion) running.current.hasLeft = true;
        else running.current.control.abort('back');
      }
      setBusy(null);
      return reply;
    } catch {
      return request.hasLeft || control.signal.reason === 'back' ? 'back' : null;
    } finally {
      clearTimeout(timer);
      if (running.current === request && !request.hasLeft) setBusy(null);
    }
  };

  const look = async (side: Side, file: File) => {
    const before = alarms.current;
    const picture = await prepare(file);
    // A large photo takes a while on a slow phone. By then the person can be on another screen.
    if (before !== alarms.current || shown.current !== step) return;
    // A new photo of the table clears the old reading and everything that was typed.
    // The photo itself is for the doctor from now on, whether or not it can be read.
    const change = side === 'table' ? NOTHING : {};
    const kept = side === 'table' ? {} : data.taken;
    go(picture ? { name: 'look', side, picture } : { name: 'problem', side, problem: 'not a photo', picture }, { ...change, taken: picture ? { ...kept, [side]: picture.url } : data.taken });
  };

  const openSample = async () => {
    setBusy('checking');
    setOfflineAt(null);
    setWork([]);
    const sample = await ask<Sample | { problem: string }>('/api/sample', JSON.stringify({ language }), 30);
    if (sample === 'back') return;
    if (!sample || 'problem' in sample) setOfflineAt(at);
    else go({ name: 'result', result: sample.result }, { ...NOTHING, ...sample.visit, label: sample.label, isMadeUp: sample.isMadeUp, pictures: sample.isMadeUp ? { table: madeUp('table'), front: madeUp('front') } : {} });
  };

  const read = async (side: Side, picture: Picture) => {
    setBusy(picture);
    if (side === 'table') setWork([]);
    const form = new FormData();
    form.set('photo', picture.blob);
    form.set('side', side);
    form.set('mode', isPractice ? 'practice' : 'live');
    if (side === 'front' && data.label) form.set('sealed', data.label.sealed);
    const reply = (await ask<Read | { problem: string }>('/api/read', form, 300)) ?? { problem: 'no answer' };
    if (reply === 'back') return;
    if ('problem' in reply) {
      if (reply.problem === 'reload') {
        reload();
        return;
      }
      if (reply.problem === 'start again') go({ name: 'too old' }, { ...NOTHING, taken: data.taken });
      else go({ name: 'problem', side, problem: problemFrom(reply.problem), picture });
      return;
    }
    const url = isPractice ? madeUp(side) : picture.url;
    go(side === 'table' ? { name: 'front' } : { name: 'crop' }, { label: reply, pictures: { ...data.pictures, [side]: url } });
  };

  /** Sends the visit so far, and goes where the server says. */
  const send = async (change: Partial<Data>, tank?: { tank: Tank; result: Result }) => {
    const { typings, isSecondTry } = { ...data, ...change };
    setBusy('checking');
    setOfflineAt(null);
    const body = JSON.stringify({ ...sent({ ...data, ...change }, tank?.tank), language });
    const reply = await ask<VisitReply>('/api/visit', body, 30);
    if (reply === 'back') return;
    if (!reply) {
      setOfflineAt(at);
      return;
    }
    if (reply.next === 'type again') go({ name: 'type', fields: reply.fields, isAgain: typings.length > 0, ...(reply.notRead && { notRead: reply.notRead }) }, { ...change, typed: {}, answers: {} });
    else if (reply.next === 'strength again') go({ name: 'strength', at: 0, note: reply.why }, { ...change, strengths: [], typed: {}, isSecondTry: isSecondTry || reply.why === 'does not fit' });
    else if (reply.next === 'confirm') go({ name: 'confirm' }, { ...change, confirm: reply, answers: answeredAlready(data) });
    else if (reply.next === 'tank' && tank) go({ name: 'tank', ...tank, reply });
    else if (reply.next === 'result') go({ name: 'result', result: reply }, change);
    else if (reply.next === 'start again') go({ name: 'too old' }, { ...NOTHING, taken: data.taken });
    else go({ name: 'caution' }, change);
  };

  /** The clip is sent once and not kept. */
  const askAloud = async (clip: Blob, result: Result) => {
    setBusy('checking');
    setOfflineAt(null);
    const form = new FormData();
    form.set('clip', clip);
    form.set('about', JSON.stringify({ ...sent(data), language }));
    form.set('mode', isPractice ? 'practice' : 'live');
    const reply = await ask<AskReply | { problem: string }>('/api/ask', form, 60);
    if (reply === 'back') return;
    // Too slow, or an error page, is not offline: the note must point to Emergency.
    if (!reply && !running.current?.hasReached) setOfflineAt(at);
    else if (!reply || 'problem' in reply) {
      if (reply?.problem === 'reload') reload();
      else go({ name: 'ask', result, note: 'ask.notChecked' });
    } else if (reply.next === 'alarm') raise(reply.alarm);
    else if (reply.next === 'answer') go({ name: 'answer', result, answer: reply });
    else if (reply.next === 'start again') go({ name: 'too old' }, { ...NOTHING, taken: data.taken });
    else go({ name: 'ask', result, note: ({ 'not heard': 'ask.notHeard', 'not checked': 'ask.notChecked', 'no answer': 'ask.noAnswer' } as const)[reply.next] });
  };

  const sayBack = async (clip: Blob, back: Back) => {
    setBusy('checking');
    setOfflineAt(null);
    const form = new FormData();
    form.set('clip', clip);
    form.set('about', JSON.stringify({ ...sent(data, back.tank), language, back: back.asks[back.at]?.topic }));
    form.set('mode', isPractice ? 'practice' : 'live');
    showBack(await ask<BackReply | { problem: string }>('/api/ask', form, 60), back);
  };
  const pickBack = async (pick: string, back: Back) => {
    setBusy('checking');
    setOfflineAt(null);
    const body = JSON.stringify({ ...sent(data, back.tank), language, back: back.asks[back.at]?.topic, pick });
    showBack(await ask<BackReply | { problem: string }>('/api/visit', body, 30), back);
  };

  const showBack = (reply: BackReply | { problem: string } | 'back' | null, back: Back) => {
    if (reply === 'back') return;
    if (!reply && !running.current?.hasReached) setOfflineAt(at);
    else if (!reply || 'problem' in reply) {
      if (reply?.problem === 'reload') reload();
      else go({ ...back, name: 'back', note: 'back.notChecked' });
    } else if (reply.next === 'alarm') raise(reply.alarm);
    else if (reply.next === 'start again') go({ name: 'too old' }, { ...NOTHING, taken: data.taken });
    else if (reply.next === 'understood') go({ ...back, name: 'back', now: 'right' });
    else if (reply.next === 'once more') go({ ...back, name: 'back', now: back.isSecond ? 'shopkeeper' : 'once more' });
    else go({ ...back, name: 'back', note: reply.next === 'not heard' ? 'back.notHeard' : 'back.notChecked' });
  };

  const answerStrength = (answer: StrengthAnswer, index: number) => {
    const strengths = [...data.strengths.slice(0, index), answer];
    if (index + 1 < (data.label?.pack.strengths.length ?? 0)) go({ name: 'strength', at: index + 1, note: null }, { strengths });
    else go({ name: 'type', fields: [...ALL_FIELDS], isAgain: data.isSecondTry }, { strengths, typed: {} });
  };
  const answerField = (value: Partial<Typing>, { fields: [, ...rest], ...step }: Extract<Step, { name: 'type' }>) => {
    const typed = { ...data.typed, ...value };
    if (rest.length > 0) {
      go({ ...step, fields: rest }, { typed });
      return;
    }
    const last = data.typings.at(-1) ?? { dose: '', basis: '', water: '', waiting: '' };
    void send({ typings: [...data.typings, { ...last, ...typed }], typed: {} });
  };

  const answerQuestion = (answer: Partial<Answers>) => {
    const answers = { ...data.answers, ...answer };
    if (areComplete(answers)) void send({ answers });
    else go({ name: 'confirm' }, { answers });
  };

  const again = (file: File) => void look('table', file);
  const row = data.label?.rows[data.row] ?? { crop: null, pest: null };
  const question = step.name === 'confirm' ? nextQuestion(data.answers) : null;
  const [field] = step.name === 'type' ? step.fields : [];

  return (
    <WhatHappened value={{ work, note, isLive: !isPractice }}>
      <TakenPhotos value={Object.values(data.taken)}>
        <TopBar />
        {(isPractice || data.isMadeUp) && <MadeUp isPractice={isPractice} hasLabel={data.label !== null} />}
        {busy ? (
          <Screen title={say(busy === 'checking' ? 'common.checking' : 'reading.title')}>
            <p className="large" role="status">
              {say(busy === 'checking' ? 'common.moment' : 'reading.help')}
            </p>
            {busy !== 'checking' && <img className="photo" src={busy.url} alt={say('photo.yours')} />}
          </Screen>
        ) : (
          <Opened value={isNew}>
          <Heard key={at} value={{ ...sent(data, 'tank' in step ? step.tank : undefined), ...(step.name === 'answer' && { draft: step.answer.draft }) }}>
            <div className="step">
              {Object.keys(data.pictures).length > 0 && (step.name === 'strength' || step.name === 'type' || ('result' in step && step.name !== 'ask' && step.name !== 'card' && !(step.name === 'back' && step.now === 'ask')) || question) && (
                <Pictures pictures={data.pictures} first={step.name === 'strength' || (question && ON_FRONT.has(question)) ? 'front' : 'table'} isFixed={!('result' in step)} />
              )}
              {offlineAt === at && (
                <p role="alert" className="note">
                  {/* Nobody checked the words, and they may hold an emergency. */}
                  {step.name === 'ask' && `${say('ask.notChecked')} `}
                  {step.name === 'back' && `${say('back.notChecked')} `}
                  {say('common.offline')}
                </p>
              )}
              {step.name === 'privacy' && <PrivacyScreen isPractice={isPractice} />}
              {step.name === 'ask' && <AskScreen result={step.result} note={step.note} go={go} onClip={(clip) => void askAloud(clip, step.result)} isPractice={isPractice} />}
              {step.name === 'answer' && <AnswerScreen result={step.result} answer={step.answer} go={go} />}
              {step.name === 'back' && <BackScreen back={step} go={go} onClip={(clip) => void sayBack(clip, step)} onPick={(pick) => void pickBack(pick, step)} isPractice={isPractice} />}
              {step.name === 'card' && <CardScreen result={step.result} card={step.card} go={go} />}
              {/* A second alarm begins again, so that its sound is the only one. */}
              {step.name === 'alarm' && <AlarmScreen key={step.alarm} alarm={step.alarm} />}
              {step.name === 'start' && (
                <Screen title={say('start.title')}>
                  <LanguageButton />
                  <p>
                    <strong>{say('start.tagline')}</strong> {say('start.what')}
                  </p>
                  <TakePhoto label="photo.table" onFile={again} />
                  <Button icon="next" onClick={() => void openSample()}>
                    {say(hasSaved ? 'judge.openChecked' : 'judge.open')}
                  </Button>
                  <Button icon="lock" onClick={() => { go({ name: 'privacy' }); }}>
                    {say('privacy.open')}
                  </Button>
                  <p>{say('start.help')}</p>
                </Screen>
              )}
              {step.name === 'look' && (
                <Screen title={say(step.side === 'table' ? 'look.table' : 'look.front')}>
                  <img className="photo" src={step.picture.url} alt={say('photo.yours')} />
                  <Button icon="yes" isMain onClick={() => void read(step.side, step.picture)}>
                    {say('look.yes')}
                  </Button>
                  <Button icon="again" onClick={() => { window.history.back(); }}>
                    {say('look.no')}
                  </Button>
                </Screen>
              )}
              {step.name === 'problem' && (
                <ProblemScreen problem={step.problem} onFile={(file) => void look(step.side, file)} onRetry={() => { if (step.picture) void read(step.side, step.picture); }} onSkip={step.side === 'front' ? () => { go({ name: 'crop' }); } : null} />
              )}
              {step.name === 'front' && (
                <Screen title={say('front.title')}>
                  <p className="large">{say('front.help')}</p>
                  <TakePhoto label="photo.front" onFile={(file) => void look('front', file)} />
                  <Button icon="next" onClick={() => { go({ name: 'crop' }); }}>
                    {say('front.missing')}
                  </Button>
                </Screen>
              )}
              {step.name === 'crop' && <ChooseCrop data={data} go={go} />}
              {step.name === 'no crop' && <CannotSay title="crop.missingTitle" text={data.label?.hasOtherRows ? 'cropNotConfirmed' : 'cropNotFound'} onFile={again} onBack={() => { window.history.back(); }} />}
              {step.name === 'caution' && <CannotSay title="caution.title" text="caution" onFile={again} />}
              {step.name === 'too old' && (
                <Screen title={say('old.title')}>
                  <p className="large">{say('old.help')}</p>
                  <TakePhoto label="photo.table" onFile={again} />
                </Screen>
              )}
              {step.name === 'strength' && <Strength data={data} step={step} onDone={(answer) => { answerStrength(answer, step.at); }} />}
              {step.name === 'type' && field && <TypeField field={field} basis={data.typed.basis ?? data.typings.at(-1)?.basis} row={row} note={step.notRead?.includes(field) ? 'not read' : step.isAgain ? 'again' : null} onDone={(typed) => { answerField(typed, step); }} onCannot={() => { go({ name: 'caution' }); }} />}
              {question && <Confirm question={question} data={data} onDone={answerQuestion} />}
              {step.name === 'result' && <ResultScreen result={step.result} go={go} isPractice={isPractice} isMadeUp={data.isMadeUp} />}
              {step.name === 'tank size' && <TankSize onDone={(litres) => void send({}, { tank: { litres, perAcre: null }, result: step.result })} />}
              {step.name === 'tank' && (
                <TankAnswer
                  tank={step.tank}
                  reply={step.reply}
                  dose={step.result.sentences.find(({ topic }) => topic === 'dose')?.text ?? ''}
                  onTank={(tank) => void send({}, { tank, result: step.result })}
                  onChange={() => { go({ name: 'tank size', result: step.result }); }}
                  onBack={() => { go({ name: 'back', ...startBack(step.result, step) }); }}
                  onLabel={() => { go({ name: 'result', result: step.result }); }}
                />
              )}
            </div>
          </Heard>
          </Opened>
        )}
      </TakenPhotos>
    </WhatHappened>
  );
}
