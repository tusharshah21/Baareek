// Checked by types.safety.test.mjs. Every line that ends in "must not compile" has to be a type error, and no other line may be.
import type { BlindRow } from '../../src/blind.ts';
import { Label, Speakable } from '../../src/gate.ts';
import type { Reading, Row } from '../../src/label.ts';
import { Speech } from '../../src/speech.ts';

declare const reading: Reading;
declare const row: Row;
declare const typed: BlindRow;
declare const label: Label;
declare const confirmed: Speakable;

Speech.aboutLabel(confirmed);
Speech.aboutLabel(label.speakable);
Speech.aboutLabel(null);

Speech.aboutLabel(reading); // must not compile
Speech.aboutLabel(row); // must not compile
Speech.aboutLabel(typed); // must not compile
Speech.aboutLabel(label); // must not compile
Speech.aboutLabel('200 ml'); // must not compile
Speech.aboutLabel({ ...confirmed }); // must not compile
Speech.aboutLabel({ level: 'published', brand: 'Testkill', rows: [] }); // must not compile
new Speakable(); // must not compile
new Speech('200 ml'); // must not compile
const spoken: Speech = { text: '200 ml' }; // must not compile
confirmed.brand = 'Other'; // must not compile
label.state = 'verified'; // must not compile
