// Checked by types.safety.test.mjs. Every line that ends in "must not compile" has to be a type error, and no other line may be.
import type { BlindRow } from '../../src/blind.ts';
import { Label, Speakable } from '../../src/gate.ts';
import type { Reading, Row } from '../../src/label.ts';
import { Speech } from '../../src/speech.ts';
import { ReviewedLanguage } from '../../src/text.ts';

declare const reading: Reading;
declare const row: Row;
declare const typed: BlindRow;
declare const label: Label;
declare const confirmed: Speakable;
declare const language: ReviewedLanguage;
const ask = { row: 0, topic: 'dose', language } as const;
const tank = { litres: 15, perAcre: 13.5 };

Speech.answer({ ...ask, label: confirmed });
Speech.answer({ ...ask, label: label.speakable });
Speech.answer({ ...ask, label: null });

Speech.answer({ ...ask, label: reading }); // must not compile
Speech.answer({ ...ask, label: row }); // must not compile
Speech.answer({ ...ask, label: typed }); // must not compile
Speech.answer({ ...ask, label: label }); // must not compile
Speech.answer({ ...ask, label: '200 ml' }); // must not compile
Speech.answer({ ...ask, label: { ...confirmed } }); // must not compile
Speech.answer({ ...ask, label: { level: 'published', brand: 'Testkill', rows: [] } }); // must not compile
Speech.tank({ label: reading, row: 0, tank, language }); // must not compile
Speech.tank({ label: typed, row: 0, tank, language }); // must not compile
Speech.fixed('200 ml', language); // must not compile
Speech.fixed('emergency', 'hi'); // must not compile
Speech.fixed('emergency', { language: 'hi' }); // must not compile
new ReviewedLanguage('hi'); // must not compile
new Speakable(); // must not compile
new Speech('200 ml'); // must not compile
const spoken: Speech = { text: '200 ml' }; // must not compile
confirmed.brand = 'Other'; // must not compile
label.state = 'verified'; // must not compile
