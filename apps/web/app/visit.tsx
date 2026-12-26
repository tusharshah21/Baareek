'use client';

import type { StrengthAnswer, Typing } from 'label-core';
import { useState } from 'react';
import type { Read } from '../server/read.ts';
import type { VisitReply } from '../server/visit.ts';
import { CannotSay, ChooseCrop } from './crop.tsx';
import { useScreens } from './history.ts';
import { prepare, type Picture } from './photo.ts';
import { Pictures } from './pictures.tsx';
import { ProblemScreen, problemFrom } from './problem.tsx';
import { TypeField } from './row.tsx';
import { NOTHING, type Data, type Side } from './state.ts';
import { Strength } from './strength.tsx';
import { TakePhoto } from './take.tsx';
import { Button, Screen, TopBar } from './ui.tsx';

const ALL_FIELDS = ['dose', 'basis', 'water', 'waiting'] as const;

/** One visit: photo, typing, checked sentences. Nothing is saved, so closing the page loses it. */
export function Visit({ isPractice }: { isPractice: boolean }) {
  const { step, data, at, go } = useScreens();
  const [busy, setBusy] = useState<Picture | 'checking' | null>(null);
  const [isOffline, setIsOffline] = useState(false);

  const look = async (side: Side, file: File) => {
    const picture = await prepare(file);
    // A new photo of the table clears the old reading and everything that was typed.
    const change = side === 'table' ? NOTHING : {};
    go(picture ? { name: 'look', side, picture } : { name: 'problem', side, problem: 'not a photo', picture }, change);
  };

  const read = async (side: Side, picture: Picture) => {
    setBusy(picture);
    const form = new FormData();
    form.set('photo', picture.blob);
    form.set('side', side);
    if (side === 'front' && data.label) form.set('sealed', data.label.sealed);
    const reply = await fetch('/api/read', { method: 'POST', body: form })
      .then((response) => response.json() as Promise<Read | { problem: string }>)
      .catch(() => ({ problem: 'no answer' }));
    setBusy(null);
    if ('problem' in reply) {
      if (reply.problem === 'start again') go({ name: 'too old' }, NOTHING);
      else go({ name: 'problem', side, problem: problemFrom(reply.problem), picture });
      return;
    }
    const url = isPractice ? `/made-up-${side}.svg` : picture.url;
    go(side === 'table' ? { name: 'front' } : { name: 'crop' }, { label: reply, pictures: { ...data.pictures, [side]: url } });
  };

  /** Sends the visit so far, and goes where the server says. */
  const send = async (change: Partial<Data>) => {
    const { label, row, strengths, typings, isSecondTry } = { ...data, ...change };
    setBusy('checking');
    setIsOffline(false);
    const reply = await fetch('/api/visit', { method: 'POST', body: JSON.stringify({ sealed: label?.sealed, visit: { row, strengths, typings, isSecondTry } }) })
      .then((response) => response.json() as Promise<VisitReply>)
      .catch(() => null);
    setBusy(null);
    if (!reply) {
      setIsOffline(true);
      return;
    }
    if (reply.next === 'type again') go({ name: 'type', fields: reply.fields, isAgain: typings.length > 0 }, { ...change, typed: {} });
    else if (reply.next === 'strength again') go({ name: 'strength', at: 0, note: reply.why }, { ...change, strengths: [], typed: {}, isSecondTry: isSecondTry || reply.why === 'does not fit' });
    else if (reply.next === 'confirm') go({ name: 'confirm', at: 0 }, { ...change, confirm: reply, answers: {} });
    else if (reply.next === 'start again') go({ name: 'too old' }, NOTHING);
    else go({ name: 'caution' }, change);
  };

  const answerStrength = (answer: StrengthAnswer, index: number) => {
    const strengths = [...data.strengths.slice(0, index), answer];
    if (index + 1 < (data.label?.pack.strengths.length ?? 0)) go({ name: 'strength', at: index + 1, note: null }, { strengths });
    else go({ name: 'type', fields: [...ALL_FIELDS], isAgain: data.isSecondTry }, { strengths, typed: {} });
  };
  const answerField = (value: Partial<Typing>, [, ...rest]: (typeof ALL_FIELDS)[number][], isAgain: boolean) => {
    const typed = { ...data.typed, ...value };
    if (rest.length > 0) {
      go({ name: 'type', fields: rest, isAgain }, { typed });
      return;
    }
    const last = data.typings.at(-1) ?? { dose: '', basis: '', water: '', waiting: '' };
    void send({ typings: [...data.typings, { ...last, ...typed }], typed: {} });
  };

  const again = (file: File) => void look('table', file);
  const row = data.label?.rows[data.row] ?? { crop: null, pest: null };
  const [field] = step.name === 'type' ? step.fields : [];

  return (
    <>
      <TopBar />
      {isPractice && <p className="practice">{data.label ? 'Practice. This is a made-up label, not your photo.' : 'Practice. Your photo is not read. You will use a made-up label.'}</p>}
      {busy ? (
        <Screen title={busy === 'checking' ? 'Checking' : 'Reading the label'}>
          <p className="large" role="status">
            {busy === 'checking' ? 'One moment.' : 'This can take one minute. Keep this page open.'}
          </p>
          {busy !== 'checking' && <img className="photo" src={busy.url} alt="Your photo" />}
        </Screen>
      ) : (
        <div key={at}>
          {(step.name === 'strength' || step.name === 'type') && <Pictures pictures={data.pictures} first={step.name === 'strength' ? 'front' : 'table'} />}
          {isOffline && (
            <p role="alert" className="note">
              There is no connection. Go where the signal is better, then press Next again.
            </p>
          )}
          {step.name === 'start' && (
            <Screen title="Read a pesticide label">
              <p className="large">Find the English table of crops and doses. It is on the pack, or on the paper inside.</p>
              <TakePhoto label="Take a photo of the table" onFile={again} />
            </Screen>
          )}
          {step.name === 'look' && (
            <Screen title={step.side === 'table' ? 'Can you read the small print?' : 'Is this the front of the same pack?'}>
              <img className="photo" src={step.picture.url} alt="Your photo" />
              <Button icon="yes" isMain onClick={() => void read(step.side, step.picture)}>
                Yes, use this photo
              </Button>
              <Button icon="again" onClick={() => { window.history.back(); }}>
                No, take it again
              </Button>
            </Screen>
          )}
          {step.name === 'problem' && (
            <ProblemScreen problem={step.problem} onFile={(file) => void look(step.side, file)} onRetry={() => { if (step.picture) void read(step.side, step.picture); }} />
          )}
          {step.name === 'front' && (
            <Screen title="Now the front of the pack">
              <p className="large">Look for the product name and the coloured diamond.</p>
              <TakePhoto label="Take a photo of the front" onFile={(file) => void look('front', file)} />
              <Button icon="next" onClick={() => { go({ name: 'crop' }); }}>
                I do not have the front
              </Button>
            </Screen>
          )}
          {step.name === 'crop' && <ChooseCrop data={data} go={go} />}
          {step.name === 'no crop' && <CannotSay title="Your crop is not on the list" text="cropNotFound" onFile={again} />}
          {step.name === 'caution' && <CannotSay title="I cannot tell you this one" text="caution" onFile={again} />}
          {step.name === 'too old' && (
            <Screen title="Please start again">
              <p className="large">This visit was open for too long.</p>
              <TakePhoto label="Take a photo of the table" onFile={again} />
            </Screen>
          )}
          {step.name === 'strength' && <Strength data={data} step={step} onDone={(answer) => { answerStrength(answer, step.at); }} />}
          {step.name === 'type' && field && <TypeField field={field} row={row} isAgain={step.isAgain} onDone={(typed) => { answerField(typed, step.fields, step.isAgain); }} />}
          {step.name === 'confirm' && <Screen title="Now check the rest">{null}</Screen>}
        </div>
      )}
    </>
  );
}
