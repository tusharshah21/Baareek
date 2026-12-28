import type { BlindField, CardPoint, RecallTopic, ScreenText, StrengthAnswer, Tank, Typing, Visit } from 'label-core';
import type { AskReply } from '../server/ask.ts';
import type { Read } from '../server/read.ts';
import type { VisitReply } from '../server/visit.ts';
import type { Picture } from './photo.ts';
import type { Problem } from './problem.tsx';

/** Is there a real checked label in server/sample.ts? The screens may not read that file, so a test fails when the two differ. */
export const HAS_SAVED: boolean = false;

export type Side = 'table' | 'front';
export type Answers = NonNullable<Visit['answers']>;
type Confirm = Extract<VisitReply, { next: 'confirm' }>;
export type Result = Extract<VisitReply, { next: 'result' }>;

/** Everything about this visit. Each screen keeps its own copy, so going back also takes back what was typed after it. */
export type Data = {
  /** What is shown beside each question. In practice mode it is the made-up label. */
  pictures: Partial<Record<Side, string>>;
  /** The photos that the person took. */
  taken: Partial<Record<Side, string>>;
  label: Read | null;
  row: number;
  strengths: StrengthAnswer[];
  typings: Typing[];
  isSecondTry: boolean;
  typed: Partial<Typing>;
  confirm: Confirm | null;
  answers: Partial<Answers>;
  /** The made-up label of judge mode, also when the app is live. */
  isMadeUp: boolean;
};
export const NOTHING: Data = { pictures: {}, taken: {}, label: null, row: 0, strengths: [], typings: [], isSecondTry: false, typed: {}, confirm: null, answers: {}, isMadeUp: false };

/** `heard` is missing when the person chose a common question. */
export type Answered = Omit<Extract<AskReply, { next: 'answer' }>, 'next' | 'heard'> & { heard?: string };

/** One tank, as it was worked out. */
export type TankShown = { tank: Tank; reply: Extract<VisitReply, { next: 'tank' }> };
/** Say it back (SPEC section 13): the questions with their right answers, and how far the person is. */
export type Back = {
  asks: { topic: RecallTopic; text: string; /** Answers to tap. Nothing says which one is right. */ picks?: string[] | undefined }[];
  at: number;
  result: Result;
  card: CardPoint[];
  tank?: Tank;
  /** `ask` waits for an answer. The others show the right answer again. */
  now: 'ask' | 'right' | 'once more' | 'shopkeeper';
  isSecond: boolean;
  note: ScreenText | null;
};

export type Step =
  | { name: 'start' | 'privacy' | 'front' | 'crop' | 'no crop' | 'caution' | 'too old' }
  | { name: 'look'; side: Side; picture: Picture }
  | { name: 'problem'; side: Side; problem: Problem; picture: Picture | null }
  | { name: 'strength'; at: number; note: 'wrong place' | 'does not fit' | null }
  | { name: 'type'; fields: BlindField[]; isAgain: boolean; notRead?: BlindField[] }
  | { name: 'confirm' }
  | { name: 'result' | 'tank size'; result: Result }
  | { name: 'ask'; result: Result; note: ScreenText | null }
  | { name: 'answer'; result: Result; answer: Answered }
  | ({ name: 'back' } & Back)
  | { name: 'card'; result: Result; card: CardPoint[]; tank?: Tank }
  | { name: 'alarm'; alarm: Extract<AskReply, { next: 'alarm' }>['alarm'] }
  | ({ name: 'tank'; result: Result } & TankShown);

/** What to do with one answer: the next screen, and what it changes. */
export type Go = (step: Step, change?: Partial<Data>) => void;
