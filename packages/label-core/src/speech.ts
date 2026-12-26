import { Speakable } from './gate.ts';

const CAUTION =
  'I am not sure about this label yet. Treat it as dangerous, cover your skin, eyes, nose and mouth, and ask the shopkeeper.';

/** The only thing that may be turned into sound. Made from fixed text or from a confirmed label, never from a plain string. */
export class Speech {
  readonly #isReal = true;
  readonly text: string;

  private constructor(text: string) {
    this.text = text;
    Object.freeze(this);
  }

  /** The fixed caution unless a person confirmed the label (SPEC R3). */
  static aboutLabel(label: Speakable | null): Speech {
    return new Speech(Speakable.isReal(label) ? `This is ${label.brand ?? 'a pesticide'}.` : CAUTION);
  }

  /** False for a copy or a cast. Check it again before making audio. */
  static isReal(speech: unknown): speech is Speech {
    return typeof speech === 'object' && speech !== null && #isReal in speech;
  }
}
