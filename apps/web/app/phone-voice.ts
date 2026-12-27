import { FIXED_TEXT, type Language } from 'label-core';

/** The two safety cards. The phone's own voice never reads anything else. */
export type Card = 'emergency' | 'distress';
/** What the Listen button needs from a sound. */
export type Player = EventTarget & { play: () => Promise<void>; pause: () => void; readonly paused: boolean; readonly ended: boolean; readonly src: string };

/** A phone that says nothing for this long after it was asked to speak will not speak. */
const LONGEST_SILENCE = 4000;

const inLanguage = (language: Language): SpeechSynthesisVoice | undefined =>
  // Only a voice that is on the phone: the others need internet, and send the words away.
  window.speechSynthesis.getVoices().find(({ lang, localService }) => localService && lang.toLowerCase().startsWith(language));

/** Some browsers fill their list of voices a moment after the first question. */
export async function ownVoice(language: Language): Promise<SpeechSynthesisVoice | null> {
  if (!('speechSynthesis' in window)) return null;
  if (window.speechSynthesis.getVoices().length === 0) {
    await new Promise<void>((resolve) => {
      window.speechSynthesis.addEventListener('voiceschanged', () => { resolve(); }, { once: true });
      setTimeout(resolve, 500);
    });
  }
  return inLanguage(language) ?? null;
}

/** A safety card in the phone's own voice, for when no other sound can be made. After a pause it begins again, because many phones cannot go on. */
export class PhoneVoice extends EventTarget implements Player {
  paused = true;
  ended = false;
  readonly src = '';
  readonly #card: Card;
  readonly #language: Language;
  readonly #voice: SpeechSynthesisVoice;
  /** Ends what is being said now, so that nothing the phone reports later counts. */
  #halt: () => void = () => undefined;

  constructor(card: Card, language: Language, voice: SpeechSynthesisVoice) {
    super();
    this.#card = card;
    this.#language = language;
    this.#voice = voice;
  }

  play(): Promise<void> {
    window.speechSynthesis.cancel();
    this.paused = false;
    this.ended = false;
    // New each time: some phones report the end of a stopped one late.
    const words = new SpeechSynthesisUtterance(FIXED_TEXT[this.#card][this.#language]);
    words.voice = this.#voice;
    words.lang = this.#voice.lang;
    return new Promise((resolve, reject) => {
      const once = new AbortController();
      const { signal } = once;
      const stop = (isEnd: boolean) => {
        once.abort();
        clearTimeout(silence);
        this.paused = true;
        this.ended = isEnd;
        if (isEnd) this.dispatchEvent(new Event('ended'));
      };
      const silence = setTimeout(() => {
        stop(false);
        window.speechSynthesis.cancel();
        reject(new Error('no sound'));
      }, LONGEST_SILENCE);
      this.#halt = () => {
        stop(false);
        reject(new DOMException('stopped', 'AbortError'));
      };
      let hasStarted = false;
      words.addEventListener('start', () => {
        hasStarted = true;
        clearTimeout(silence);
        this.dispatchEvent(new Event('playing'));
        resolve();
      }, { signal });
      words.addEventListener('end', () => { stop(true); }, { signal });
      words.addEventListener('error', ({ error }) => {
        // Broken off by the phone in the middle: it is over, so that what waits for the end goes on.
        stop(hasStarted);
        reject(error === 'not-allowed' ? new DOMException('needs a tap', 'NotAllowedError') : new Error('no sound'));
      }, { signal });
      window.speechSynthesis.speak(words);
    });
  }

  pause(): void {
    if (this.paused) return;
    this.#halt();
    window.speechSynthesis.cancel();
    // A moment later, like the sound of a browser: by then the card that stopped it is open.
    setTimeout(() => { if (this.paused) this.dispatchEvent(new Event('pause')); }, 0);
  }
}
