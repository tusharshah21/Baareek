'use client';

import { useState } from 'react';
import type { ScreenText } from 'label-core';
import { Call } from './call.tsx';
import { DistressCard, EmergencyCard, Talk } from './emergency.tsx';
import { JudgePanel } from './judge.tsx';
import { useWords } from './language.tsx';
import { Listen } from './listen.tsx';
import { Mic } from './mic.tsx';
import type { Answered, Go, Result, Step } from './state.ts';
import { Button, keep, Screen } from './ui.tsx';

const COMMON = ['dose', 'water', 'gear', 'waiting', 'reentry', 'storage'] as const;

/** Ask aloud, or choose a common question. The answers to those are here already, so they also work without a connection. */
export function AskScreen({ result, note, go, onClip, isPractice }: { result: Result; note: ScreenText | null; go: Go; onClip: (clip: Blob) => void; isPractice: boolean }) {
  const { say, fixed } = useWords();
  const show = (answer: Answered) => { go({ name: 'answer', result, answer }); };
  return (
    <Screen title={say('ask.title')}>
      {note && (
        <p role="alert" className="note">
          {say(note)}
        </p>
      )}
      <p className="large">{say('ask.help')}</p>
      <Mic onClip={onClip} />
      <p>{say(isPractice ? 'ask.practice' : 'ask.privacy')}</p>
      <h2>{say('ask.common')}</h2>
      {COMMON.map((topic) => {
        const sentence = result.sentences.find((one) => one.topic === topic);
        return (
          sentence && (
            <Button key={topic} icon="talk" onClick={() => { show({ say: topic, text: sentence.text, needsHelp: sentence.needsHelp }); }}>
              {say(`ask.${topic}`)}
            </Button>
          )
        );
      })}
      <Button icon="talk" onClick={() => { show({ say: 'mixing', text: fixed('mixing'), needsHelp: false }); }}>
        {say('ask.mixing')}
      </Button>
    </Screen>
  );
}

/** The answer is played at once, because the person may not read. */
export function AnswerScreen({ result, answer, go }: { result: Result; answer: Answered; go: Go }) {
  const { say, fixed } = useWords();
  /** A checked label of a visit holds one confirmed row, so there is one button. */
  const own = answer.topic && result.sentences.find(({ topic }) => topic === answer.topic);
  return (
    <Screen title={say('ask.answer')}>
      {answer.heard && <p>{say('ask.heard', { words: answer.heard })}</p>}
      <p className="large">{keep(answer.text)}</p>
      <Listen say={answer.say} isMain isAuto />
      <p>{fixed('aiVoice')}</p>
      {own && (
        <Button icon="yes" onClick={() => { go({ name: 'answer', result, answer: { say: own.topic, text: own.text, needsHelp: own.needsHelp } }); }}>
          {`${result.crop}, ${result.pest}`}
        </Button>
      )}
      {answer.needsHelp && <Call who="farming" />}
      <Button icon="talk" onClick={() => { go({ name: 'ask', result, note: null }); }}>
        {say('ask.another')}
      </Button>
      <p className="note">{fixed('notice')}</p>
      <JudgePanel />
    </Screen>
  );
}

/** Opened by a question that sounds like an emergency or distress. It says nothing about the product (SPEC R6, R7). */
export function AlarmScreen({ alarm }: { alarm: Extract<Step, { name: 'alarm' }>['alarm'] }) {
  const { say } = useWords();
  /** With both, the kind words follow each time the emergency words have ended. */
  const [ends, setEnds] = useState(0);
  return (
    <Screen title={say(alarm === 'distress' ? 'emergency.talkTitle' : 'emergency.button')}>
      {alarm !== 'distress' && <EmergencyCard isAuto onEnd={() => { setEnds((times) => times + 1); }} />}
      {alarm === 'emergency' && <Talk />}
      {alarm === 'both' && <h2>{say('emergency.talkTitle')}</h2>}
      {alarm !== 'emergency' && <DistressCard key={ends} isAuto={alarm === 'distress' || ends > 0} />}
      <Button icon="again" onClick={() => { window.history.back(); }}>
        {say('common.back')}
      </Button>
    </Screen>
  );
}
