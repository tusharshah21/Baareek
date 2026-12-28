import { describe, expect, it } from 'vitest';
import { recallTopics } from '../src/recall.ts';
import { keepsAll } from '../src/voice.ts';
import { BlindRow } from '../src/blind.ts';
import { Speakable, type Confirmation } from '../src/gate.ts';
import { parseReading, type Reading } from '../src/label.ts';
import { numbersMatch } from '../src/numbers.ts';
import { Speech, TOPICS, type Topic } from '../src/speech.ts';
import { FIXED_TEXT, HELPLINES, offeredLanguages, ReviewedLanguage, screenLanguages, type FixedText, type Language, type LanguageReview } from '../src/text.ts';
import { VOICE_NAMES, WORD_LIST, wordsFrom, spokenName, type Word } from '../src/words.ts';

const LANGUAGES: Language[] = ['en', 'hi', 'te'];
const review = (language: Language, change: Partial<LanguageReview> = {}): LanguageReview => ({ language, reviewer: 'native-speaker-1', date: '2026-12-26', emergency: true, distress: true, templates: true, ...change });
function reviewed(language: Language): ReviewedLanguage {
  const result = ReviewedLanguage.from(review(language));
  if (!result) throw new Error('not reviewed');
  return result;
}
const EN = reviewed('en');

// "Testkill 5%" is made up.
const HEADINGS = { ai: 'g', formulation: 'ml', water: 'L', waiting: 'days', reentry: 'hours' };
const USE = { crop: 'Brinjal', pest: 'Borer', formulation_dose_text: '200-300', water_text: '500', area_basis: 'per ha', waiting_period_text: '14', reentry_period_text: '24' };
type Typed = { dose: string; basis: string; water: string; waiting: string };
function confirmed(use: object = {}, pack: object = {}, typed: Partial<Typed> = {}): Speakable {
  const typing = { dose: '200-300 ml', basis: 'per hectare', water: '500 L', waiting: '14 days', ...typed };
  const headings = { ...HEADINGS, formulation: null };
  // The reading agrees with the typed dose. Without an A.I. dose, a dose that differs would need a second person.
  const reading = parseReading({ brand_name: 'Testkill', active_ingredients: [{ name: 'Testin', strength_text: '5%' }], formulation: 'EC', signal_word: 'DANGER', triangle_colour: 'blue', protective_gear: ['Rubber gloves', 'Mask'], storage_disposal: 'Keep locked up.', uses: [{ ...USE, formulation_dose_text: typing.dose, area_basis: typing.basis, ...use }], ...pack }) as Reading;
  const row = reading.uses[0];
  const blind = row && BlindRow.compare([typing, typing], { row, headings, rejected: false }).row;
  const matches = { choice: 'matches' } as const;
  const confirmation: Confirmation = { strengths: [matches], formulation: matches, signalWord: matches, colour: matches, isGearListComplete: true, rows: blind ? [{ index: 0, crop: matches, pest: matches, reentry: matches, blind }] : [] };
  Object.assign(confirmation, { brand: matches, storage: matches });
  const { speakable, missing } = Speakable.forVisit({ reading, headings, checks: [{ rejected: false } as never] }, confirmation);
  if (!speakable) throw new Error('not confirmed: ' + missing.join());
  return speakable;
}
const say = (topic: Topic, label: Speakable | null = confirmed(), language = EN, draft?: { text: string; support: number }) => Speech.answer({ label, row: 0, topic, language, ...(draft && { draft }) }).text;

describe('fixed text', () => {
  const names = Object.keys(FIXED_TEXT) as FixedText[];

  it('exists in English, Hindi and Telugu, each in its own script', () => {
    expect(names).toEqual(['caution', 'emergency', 'distress', 'mixing', 'ranking', 'gearMinimum', 'notice', 'aiVoice', 'expiry', 'notOnLabel', 'noAmount', 'differentWater', 'backpackOnly', 'countTanks', 'notCheckedByArea', 'waitingWords', 'noWaiting', 'noDanger', 'gearNotFound', 'noStorage', 'storageNotRead', 'noWater', 'waterWords', 'noReentry', 'reentryWords', 'cropNotFound', 'cropNotConfirmed']);
    for (const name of names) {
      expect(FIXED_TEXT[name].en).toMatch(/[a-z]{3}/i);
      expect(FIXED_TEXT[name].hi).toMatch(/\p{Script=Devanagari}{3}/u);
      expect(FIXED_TEXT[name].te).toMatch(/\p{Script=Telugu}{3}/u);
    }
  });

  it.each(LANGUAGES)('gives every emergency and distress number in %s, and no others', (language) => {
    const numbers = (name: FixedText) => FIXED_TEXT[name][language].match(/\d[\d -]*\d/g);
    expect(HELPLINES).toEqual({ emergency: '112', poisons: '1800 116 117', distress: '14416', farming: '1800-180-1551' });
    expect(numbers('emergency')).toEqual(['112', '1800 116 117']);
    expect(numbers('distress')).toEqual(['14416', '112']);
    expect(numbers('notOnLabel')).toEqual(['1800-180-1551']);
    expect(FIXED_TEXT.backpackOnly[language].match(/\d+/g)).toEqual(['5', '25']);
  });

  it('names no product, dose or danger in the distress message', () => {
    for (const language of LANGUAGES) expect(FIXED_TEXT.distress[language]).not.toMatch(/\b(?:ml|dose|label|pesticide|toxic|poison)|लेबल|दवा|ज़हर|मात्रा|లేబుల్|మందు|విష|మోతాదు/i);
  });

  it('uses the approved English wording', () => {
    expect(FIXED_TEXT.emergency.en).toBe('This is an emergency. Call 112 now. Call the National Poisons Information Centre on 1800 116 117. Go to a hospital now. Take the bottle, packet or label with you.');
    expect(FIXED_TEXT.distress.en).toBe('I am sorry you are going through this. You are not alone. Please talk to someone now. Call Tele MANAS on 14416, at any time. If you are in danger right now, call 112. Stay with someone you trust.');
    expect(FIXED_TEXT.caution.en).toBe('I am not sure about this label yet. Treat it as dangerous, cover your skin, eyes, nose and mouth, and ask the shopkeeper.');
    expect(FIXED_TEXT.mixing.en).toBe("I can't tell you to mix products. Please ask the shopkeeper or agriculture officer.");
    expect(FIXED_TEXT.notice.en).toBe('This reads the label. It does not replace the label or an expert.');
    expect(FIXED_TEXT.expiry.en).toBe('Check the expiry date on your pack.');
    expect(FIXED_TEXT.noDanger.en).toBe('I could not find the danger level. That does not mean it is safe. Treat it as dangerous, and cover your skin, eyes, nose and mouth. Ask the shopkeeper how dangerous it is.');
    expect(FIXED_TEXT.gearNotFound.en).toBe('I could not find the full list of protective gear. Ask the shopkeeper what else to wear.');
    expect(FIXED_TEXT.noStorage.en).toBe('I could not find how to store this product. Keep it locked away from children, food and animals. Ask the shopkeeper how to store it and what to do with the empty pack.');
    expect(FIXED_TEXT.storageNotRead.en).toBe("Storage instructions are printed on the label, but I can't read them out. Keep it locked away from children, food and animals. Ask the shopkeeper to read them to you.");
    expect(FIXED_TEXT.noWater.en).toBe('I could not find how much water to use. Do not guess, and do not spray it without water unless an expert tells you to. Ask the shopkeeper or agriculture officer.');
    expect(FIXED_TEXT.waterWords.en).toBe('The label prints words here, not an amount of water. Do not guess. Ask the shopkeeper or agriculture officer to read it to you before you mix it.');
    expect(FIXED_TEXT.noReentry.en).toBe('I could not find how long to stay out of the field after spraying. That does not mean it is safe to go back in straight away. Ask the shopkeeper or agriculture officer before anyone goes back in.');
    expect(FIXED_TEXT.reentryWords.en).toBe('The label prints words here, not how many hours or days to stay out of the field. That does not mean it is safe to go back in straight away. Ask the shopkeeper or agriculture officer to read it to you before anyone goes back in.');
    expect(FIXED_TEXT.cropNotFound.en).toBe('I could not find that crop in what I read from this label. It may still be printed there. I am not sure about this label yet. Treat it as dangerous, cover your skin, eyes, nose and mouth, and ask the shopkeeper.');
    expect(FIXED_TEXT.cropNotConfirmed.en).toBe('I do not have a confirmed answer for that crop. Do not guess the amount. Ask the shopkeeper or agriculture officer before you use it.');
    expect(FIXED_TEXT.noWaiting.en).toBe('I could not find a waiting period on this label for this use. That does not mean it is safe to harvest at any time. Ask the shopkeeper or agriculture officer before you harvest. You can also call the Kisan Call Centre on 1800-180-1551.');
    expect(FIXED_TEXT.waitingWords.en).toBe('The label prints words here, not a number of days to wait before harvest. That does not mean it is safe to harvest at any time. Ask the shopkeeper or agriculture officer to read it to you before you harvest.');
    expect(FIXED_TEXT.gearMinimum.en).toBe('Cover your skin, eyes, nose and mouth.');
  });

  it('is spoken exactly as written', () => {
    for (const name of names) for (const language of LANGUAGES) expect(Speech.fixed(name, reviewed(language)).text).toBe(FIXED_TEXT[name][language]);
  });
});

describe('languages', () => {
  it('stay hidden until someone has checked them: only English is offered today', () => {
    expect(offeredLanguages().map(({ language }) => language)).toEqual(['en']);
  });

  it('are offered once every part is checked', () => {
    expect(offeredLanguages([review('hi'), review('te', { templates: false })]).map(({ language }) => language)).toEqual(['hi']);
  });

  it('offer a voice before the screens: the screens need their own check, and never come without the voice', () => {
    expect(screenLanguages()).toEqual(['en']);
    expect(screenLanguages([review('hi'), review('te', { screens: true }), review('en', { screens: true, emergency: false })])).toEqual(['te']);
  });

  it.each([{ emergency: false }, { distress: false }, { templates: false }, { reviewer: ' ' }, { date: '' }, { date: ' ' }])('are refused when one part is missing: %j', (change) => {
    expect(ReviewedLanguage.from(review('hi', change))).toBeNull();
  });

  it('knows a real one, which cannot be changed', () => {
    expect(ReviewedLanguage.isReal(EN)).toBe(true);
    expect(() => Object.assign(EN, { language: 'hi' })).toThrow(TypeError);
    for (const fake of [null, undefined, 'en', { language: 'en' }]) expect(ReviewedLanguage.isReal(fake)).toBe(false);
  });

  it('cannot be forged', () => {
    for (const fake of [{ language: 'hi' }, Object.assign({}, EN), 'en']) {
      expect(() => Speech.fixed('emergency', fake as ReviewedLanguage)).toThrow('This language has not been reviewed.');
      expect(() => Speech.answer({ label: null, row: 0, topic: 'dose', language: fake as ReviewedLanguage })).toThrow('This language has not been reviewed.');
    }
  });
});

describe('answers from a confirmed label', () => {
  it.each([
    ['product', 'This is Testkill.'],
    ['dose', 'For Brinjal, against Borer: 200 to 300 ml of the product per hectare.'],
    ['water', 'For Brinjal, against Borer: mix it in 500 litres of water per hectare.'],
    ['waiting', 'For Brinjal, against Borer: wait 14 days between the last spray and the harvest.'],
    ['reentry', 'For Brinjal, against Borer: wait 24 hours before going back into the field.'],
    ['gear', 'Cover your skin, eyes, nose and mouth. The label also says: Rubber gloves, Mask.'],
    ['danger', 'The diamond on the label is blue: moderately toxic. The label says: DANGER.'],
    ['storage', 'The label says: Keep locked up.'],
  ] satisfies [Topic, string][])('%s', (topic, text) => {
    expect(say(topic)).toBe(text);
  });

  it('speaks only the caution when nothing is confirmed', () => {
    for (const topic of TOPICS) {
      for (const language of LANGUAGES) {
        expect(say(topic, null, reviewed(language))).toBe(FIXED_TEXT.caution[language]);
        expect(say(topic, { rows: [] } as unknown as Speakable, reviewed(language))).toBe(FIXED_TEXT.caution[language]);
      }
    }
    expect(Speech.answer({ label: null, row: 0, topic: 'dose', language: EN, draft: { text: 'It is safe.', support: 1 } }).text).toBe(FIXED_TEXT.caution.en);
  });

  it('says that it could not find a missing field, never that it is not on the label', () => {
    const bare = confirmed({ reentry_period_text: null }, { triangle_colour: null, signal_word: null, storage_disposal: null, protective_gear: [] }, { water: 'nothing printed', waiting: 'nothing printed' });
    expect(say('water', bare)).toBe(FIXED_TEXT.noWater.en);
    expect(say('reentry', bare)).toBe(FIXED_TEXT.noReentry.en);
    expect(say('danger', bare)).toBe(FIXED_TEXT.noDanger.en);
    expect(say('storage', bare)).toBe(FIXED_TEXT.noStorage.en);
    expect(say('waiting', bare)).toBe(FIXED_TEXT.noWaiting.en);
    expect(say('waiting', confirmed({ waiting_period_text: '-' }, {}, { waiting: '-' }))).toBe(FIXED_TEXT.noWaiting.en);
    expect(say('gear', bare)).toBe(`${FIXED_TEXT.gearMinimum.en} ${FIXED_TEXT.gearNotFound.en}`);
  });

  it.each(['dose', 'water', 'waiting', 'reentry'] as const)('tells a crop that was not read from one that nobody confirmed: %s', (topic) => {
    const ask = (row: number | null) => Speech.answer({ label: confirmed(), row, topic, language: EN }).text;
    expect(ask(null)).toBe(FIXED_TEXT.cropNotFound.en);
    for (const row of [1, 7, -1]) expect(ask(row)).toBe(FIXED_TEXT.cropNotConfirmed.en);
  });

  it('answers about the whole pack without a crop', () => {
    for (const topic of ['product', 'danger', 'gear', 'storage'] as const) expect(Speech.answer({ label: confirmed(), row: null, topic, language: EN }).text).toBe(say(topic));
  });

  it.each(TOPICS)('never says "not on this label" about %s, whatever is missing', (topic) => {
    const nothing = { water: 'nothing printed', waiting: 'nothing printed' };
    const words = { water: 'As required', waiting: 'wet treatment' };
    const noPack = { brand_name: null, triangle_colour: null, signal_word: null, storage_disposal: null, protective_gear: [] };
    const labels = [confirmed({ reentry_period_text: null }, noPack, nothing), confirmed({ reentry_period_text: '-' }, noPack, { water: '-', waiting: '-' }), confirmed({ reentry_period_text: 'When dry' }, noPack, words), confirmed()];
    for (const language of LANGUAGES) {
      for (const label of labels) {
        for (const row of [0, 7, null]) {
          const { text } = Speech.answer({ label, row, topic, language: reviewed(language) });
          expect(text).not.toContain(FIXED_TEXT.notOnLabel[language]);
          expect(text).not.toMatch(/not on (?:this|the) label/i);
        }
      }
    }
  });

  it('says only the half of the danger level that is printed', () => {
    expect(say('danger', confirmed({}, { signal_word: null }))).toBe('The diamond on the label is blue: moderately toxic.');
    expect(say('danger', confirmed({}, { triangle_colour: null }))).toBe('The label says: DANGER.');
  });

  it.each([
    ['5 g', '10 litres of water', 'For Brinjal, against Borer: 5 g of the product per 10 litres of water.'],
    ['5 g', 'litre of water', 'For Brinjal, against Borer: 5 g of the product per 1 litre of water.'],
    ['5 g', 'kg seed', 'For Brinjal, against Borer: 5 g of the product per 1 kg of seed.'],
    ['5 g', 'acre', 'For Brinjal, against Borer: 5 g of the product per acre.'],
  ])('%s per %s', (dose, basis, text) => {
    expect(say('dose', confirmed({}, {}, { dose, basis: 'per ' + basis }))).toBe(text);
  });

  it('water for a dose per volume, and one day', () => {
    expect(say('water', confirmed({}, {}, { dose: '5 g', basis: 'per 10 litres', water: '500 L per hectare' }))).toBe('For Brinjal, against Borer: mix it in 500 litres of water per hectare.');
    expect(say('waiting', confirmed({}, {}, { waiting: '1 day' }))).toBe('For Brinjal, against Borer: wait 1 day between the last spray and the harvest.');
    expect(say('waiting', confirmed({}, {}, { waiting: '14-21 days' }))).toBe('For Brinjal, against Borer: wait 14 to 21 days between the last spray and the harvest.');
    expect(say('reentry', confirmed({ reentry_period_text: '2 days' }))).toBe('For Brinjal, against Borer: wait 2 days before going back into the field.');
  });

  // Drafts until a native speaker checks them. The exact words are fixed here so that no unit or colour changes unseen.
  it.each([
    ['dose', { dose: '200-300 ml' }, 'एक हेक्टेयर के लिए 200 से 300 मिलीलीटर दवा।', 'హెక్టారుకు 200 నుండి 300 మిలీ మందు.'],
    ['dose', { dose: '5 g', basis: 'per acre' }, 'एक एकड़ के लिए 5 ग्राम दवा।', 'ఎకరాకు 5 గ్రాములు మందు.'],
    ['dose', { dose: '5 g', basis: 'per 10 litres' }, '10 लीटर पानी के लिए 5 ग्राम दवा।', 'ప్రతి 10 లీటర్ల నీటికి 5 గ్రాములు మందు.'],
    ['dose', { dose: '5 g', basis: 'per kg seed' }, '1 किलो बीज के लिए 5 ग्राम दवा।', 'ప్రతి 1 కిలో విత్తనాలకు 5 గ్రాములు మందు.'],
    ['water', {}, 'एक हेक्टेयर के लिए 500 लीटर पानी में मिलाएँ।', 'హెక్టారుకు 500 లీటర్ల నీటిలో కలపండి.'],
    ['water', { dose: '5 g', basis: 'per 10 litres', water: '500 L per hectare' }, 'एक हेक्टेयर के लिए 500 लीटर पानी में मिलाएँ।', 'హెక్టారుకు 500 లీటర్ల నీటిలో కలపండి.'],
    ['waiting', {}, 'आखिरी छिड़काव के 14 दिन बाद ही कटाई करें।', 'చివరి పిచికారీకి, కోతకు మధ్య 14 రోజులు ఆగండి.'],
    ['waiting', { waiting: '14-21 days' }, 'आखिरी छिड़काव के 14 से 21 दिन बाद ही कटाई करें।', 'చివరి పిచికారీకి, కోతకు మధ్య 14 నుండి 21 రోజులు ఆగండి.'],
    ['reentry', {}, 'छिड़काव के 24 घंटे बाद ही खेत में वापस जाएँ।', 'తిరిగి పొలంలోకి వెళ్ళే ముందు 24 గంటలు ఆగండి.'],
  ] satisfies [Topic, Partial<Typed>, string, string][])('%s %j in Hindi and Telugu', (topic, typed, hi, te) => {
    const label = confirmed({}, {}, typed);
    expect(say(topic, label, reviewed('hi'))).toBe('Brinjal में Borer के लिए: ' + hi);
    expect(say(topic, label, reviewed('te'))).toBe('Brinjal లో Borer కోసం: ' + te);
  });

  it.each([
    ['red', 'red: extremely toxic', 'लाल है, यानी सबसे ज़्यादा ज़हरीली दवा', 'ఎరుపు: అత్యంత విషపూరితం'],
    ['yellow', 'yellow: highly toxic', 'पीला है, यानी बहुत ज़हरीली दवा', 'పసుపు: అధిక విషపూరితం'],
    ['blue', 'blue: moderately toxic', 'नीला है, यानी मध्यम ज़हरीली दवा', 'నీలం: మధ్యస్థ విషపూరితం'],
    ['green', 'green: slightly toxic', 'हरा है, यानी थोड़ी ज़हरीली दवा', 'ఆకుపచ్చ: స్వల్ప విషపూరితం'],
  ])('a %s diamond in each language', (colour, en, hi, te) => {
    const label = confirmed({}, { triangle_colour: colour, signal_word: null });
    expect(say('danger', label)).toBe(`The diamond on the label is ${en}.`);
    expect(say('danger', label, reviewed('hi'))).toBe(`लेबल पर बने निशान का रंग ${hi}।`);
    expect(say('danger', label, reviewed('te'))).toBe(`లేబుల్‌పై గుర్తు రంగు ${te}.`);
  });

  it.each(LANGUAGES)('every template in %s passes its own number check', (language) => {
    const labels = [confirmed(), confirmed({}, {}, { dose: '5 g', basis: 'per 10 litres', water: '500 L per hectare' }), confirmed({}, {}, { dose: '5-7.5 g', basis: 'per kg seed', water: '500 L per acre' }), confirmed({}, {}, { dose: '1 L', basis: 'per acre', water: '200-250 L' })];
    for (const label of labels) {
      for (const topic of ['dose', 'water', 'waiting', 'reentry'] as const) {
        const text = say(topic, label, reviewed(language));
        expect(text).not.toBe(FIXED_TEXT.notOnLabel[language]);
        expect([text, numbersMatch(text, [text], language)]).toEqual([text, true]);
        expect([text, numbersMatch(text.replace(/\d/, (digit) => String((Number(digit) + 1) % 10)), [text], language)]).toEqual([text, false]);
      }
    }
  });

  it.each([
    ['en', 'This is a pesticide.', 'The label says: DANGER.', 'The label says: Keep locked up.', 'The label also says: Rubber gloves, Mask.'],
    ['hi', 'यह कीटनाशक है।', 'लेबल पर लिखा है: DANGER.', 'लेबल पर लिखा है: Keep locked up.', 'लेबल पर यह भी लिखा है: Rubber gloves, Mask.'],
    ['te', 'ఇది పురుగుమందు.', 'లేబుల్‌పై ఇలా ఉంది: DANGER.', 'లేబుల్‌పై ఇలా ఉంది: Keep locked up.', 'లేబుల్‌పై ఇది కూడా ఉంది: Rubber gloves, Mask.'],
  ] as const)('printed words keep their own wording in %s', (language, product, danger, storage, gear) => {
    const label = confirmed({}, { brand_name: null });
    expect(say('product', label, reviewed(language))).toBe(product);
    expect(say('product', confirmed(), reviewed(language))).toContain('Testkill');
    expect(say('danger', label, reviewed(language))).toContain(danger);
    expect(say('storage', label, reviewed(language))).toBe(storage);
    expect(say('gear', label, reviewed(language))).toBe(FIXED_TEXT.gearMinimum[language] + ' ' + gear);
  });

  it('never leaves English words in a Hindi or Telugu template, except printed names', () => {
    for (const language of ['hi', 'te'] as const) {
      for (const topic of ['dose', 'water', 'waiting', 'reentry'] as const) expect(say(topic, confirmed(), reviewed(language)).replace(/Brinjal|Borer/g, '')).not.toMatch(/[a-z]/i);
      expect(say('danger', confirmed({}, { signal_word: null }), reviewed(language))).not.toMatch(/[a-z]/i);
    }
  });
});

describe('an answer worded by a model', () => {
  const answer = (text: string, support = 0.95, topic: Topic = 'storage') => say(topic, confirmed(), EN, { text, support });

  it('is spoken when it has no unconfirmed number and is supported by the label', () => {
    expect(answer('Lock it away.')).toBe('Lock it away.');
    expect(answer('Lock it away.', 0.9)).toBe('Lock it away.');
    expect(answer('The label says: Keep locked up. So lock it.')).toBe('The label says: Keep locked up. So lock it.');
  });

  it('may repeat a printed number only in the printed words', () => {
    const label = confirmed({}, { storage_disposal: 'Keep below 30 degrees.' });
    const said = (text: string) => say('storage', label, EN, { text, support: 1 });
    expect(said('Find a cool place. The label says: Keep below 30 degrees.')).toBe('Find a cool place. The label says: Keep below 30 degrees.');
    expect(said('Keep it at 30 degrees.')).toBe('The label says: Keep below 30 degrees.');
  });

  it.each(['Keep it below 30 degrees.', 'Keep it for two years.', 'Lock it away for 14 days.', '  '])('is thrown away for a number or nothing at all: %j', (text) => {
    expect(answer(text)).toBe('The label says: Keep locked up.');
  });

  it.each([0.89, 0, NaN])('is thrown away when support is %d', (support) => {
    expect(answer('Lock it away.', support)).toBe('The label says: Keep locked up.');
  });

  it.each(TOPICS.filter((topic) => topic !== 'storage'))('never replaces the template for %s', (topic) => {
    expect(answer('It is safe.', 1, topic)).toBe(say(topic));
    expect(answer('Use 200 to 300 ml per hectare.', 1, topic)).toBe(say(topic));
  });

  it('never fills in a missing field', () => {
    expect(say('storage', confirmed({}, { storage_disposal: null }), EN, { text: 'Lock it away.', support: 1 })).toBe(FIXED_TEXT.noStorage.en);
  });
});

describe('the amount for one tank', () => {
  const tank = (label: Speakable | null, litres: number, perAcre: number | null, language = EN, row = 0) => Speech.tank({ label, row, tank: { litres, perAcre }, language }).text;

  it('is worked out from the confirmed row', () => {
    expect(tank(confirmed({}, {}, { dose: '500 ml' }), 15, 13.5)).toBe('Put 14.5 ml of the product in one tank of 15 litres.');
  });

  it('says when it used the lower number of a range', () => {
    expect(tank(confirmed({}, {}, { dose: '500-600 ml' }), 15, 13.5)).toBe('Put 15 ml of the product in one tank of 15 litres. The label prints a range, and this uses the lower number.');
  });

  it('gives no number, and the caution when nothing is confirmed', () => {
    expect(tank(confirmed(), 15, 99)).toBe(FIXED_TEXT.differentWater.en);
    expect(tank(confirmed(), 15, 0)).toBe(FIXED_TEXT.noAmount.en);
    expect(tank(confirmed(), 1500, 13.5)).toBe(FIXED_TEXT.backpackOnly.en);
    expect(tank(confirmed(), 15, 13.5, EN, 3)).toBe(FIXED_TEXT.noAmount.en);
    expect(tank(null, 15, 13.5)).toBe(FIXED_TEXT.caution.en);
  });

  it.each([
    ['en', "With a 15 litre tank, the label's water comes to about 13.5 tanks for one acre. Will you use about that many?"],
    ['hi', '15 लीटर की टंकी से, लेबल के हिसाब से एक एकड़ में लगभग 13.5 टंकी पानी लगेगा। क्या आप लगभग इतनी ही टंकी छिड़केंगे?'],
    ['te', '15 లీటర్ల ట్యాంకుతో, లేబుల్ ప్రకారం ఒక ఎకరాకు సుమారు 13.5 ట్యాంకులు కావాలి. మీరు సుమారు అన్నే వాడతారా?'],
  ] as const)('asks about the number of tanks in %s, or asks for the number', (language, text) => {
    expect(tank(confirmed(), 15, null, reviewed(language))).toBe(text);
    expect(tank(confirmed({}, {}, { water: '500-750 L' }), 15, null, reviewed(language))).toBe(FIXED_TEXT.countTanks[language]);
  });

  it.each([
    ['hi', '15 लीटर की टंकी में 15 मिलीलीटर दवा डालें। लेबल पर कम और ज़्यादा, दो मात्राएँ लिखी हैं। यह कम वाली मात्रा है।'],
    ['te', '15 లీటర్ల ట్యాంకులో 15 మిలీ మందు వేయండి. లేబుల్‌పై మోతాదు పరిధి ఉంది. ఇది తక్కువ మోతాదు.'],
  ] as const)('is worded in %s', (language, text) => {
    expect(tank(confirmed({}, {}, { dose: '500-600 ml' }), 15, 13.5, reviewed(language))).toBe(text);
  });
});

it('knows real speech from a copy or a plain object', () => {
  const speech = Speech.fixed('notice', EN);
  expect(Speech.isReal(speech)).toBe(true);
  for (const fake of [{ text: '200 ml' }, Object.assign({}, speech), Object.create(Speech.prototype), '200 ml', null]) expect(Speech.isReal(fake)).toBe(false);
  expect(() => Object.assign(speech, { text: '200 ml' })).toThrow(TypeError);
});

describe('crop and pest names', () => {
  const by = { by: 'native-speaker-1', on: '2026-12-26' };
  const list: Word[] = [
    { kind: 'crop', id: 'brinjal', en: ['Brinjal', 'Eggplant'], hi: ['बैंगन'], te: ['వంకాయ'], reviewed: { en: by, hi: by } },
    { kind: 'pest', id: 'borer', en: ['Borer'], hi: ['छेदक'], te: [], reviewed: { en: by, te: by } },
  ];

  it('are translated only from a reviewed entry', () => {
    expect(spokenName('crop', 'eggplant ', 'hi', list)).toBe('बैंगन');
    expect(spokenName('crop', 'बैंगन', 'en', list)).toBe('Brinjal');
    expect(spokenName('pest', 'Borer', 'en', list)).toBe('Borer');
  });

  it('are said as printed when they are not on a reviewed list', () => {
    expect(spokenName('crop', 'Brinjal', 'te', list)).toBe('Brinjal');
    expect(spokenName('pest', 'Borer', 'hi', list)).toBe('Borer');
    expect(spokenName('pest', 'Borer', 'te', list)).toBe('Borer');
    expect(spokenName('crop', 'వంకాయ', 'en', list)).toBe('వంకాయ');
    expect(spokenName('crop', 'Dragonfruit', 'hi', list)).toBe('Dragonfruit');
    expect(spokenName('pest', 'Brinjal', 'hi', list)).toBe('Brinjal');
  });

  it('give the row checks an id only from a reviewed entry', () => {
    const words = wordsFrom(list);
    expect(words.crop('Eggplant')).toBe('brinjal');
    expect(words.crop('बैंगन')).toBe('brinjal');
    expect(words.crop('వంకాయ')).toBeNull();
    expect(words.pest('Borer')).toBe('borer');
    expect(words.pest('Brinjal')).toBeNull();
  });

  it.each([
    ['crop', 'Brinjal, Eggplant', 'बैंगन', 'వంకాయ, వంగ'],
    ['crop', 'Okra, Bhindi', 'भिंडी', 'బెండకాయ, బెండ'],
    ['crop', 'Cotton', 'कपास', 'పత్తి'],
    ['crop', 'Chilli, Chillies', 'मिर्च', 'మిరప'],
    ['crop', 'Tomato', 'टमाटर', 'టమాటా'],
    ['crop', 'Paddy, Rice', 'धान', 'వరి'],
    ['pest', 'Thrips', 'थ्रिप्स', 'తామర పురుగులు'],
    ['pest', 'Aphids, Aphid', 'माहू', 'పేనుబంక'],
    ['pest', 'Whitefly, Whiteflies', 'सफेद मक्खी', 'తెల్లదోమ'],
  ] as const)('built-in %s %s: every draft name leads to the first name in each language once reviewed', (kind, en, hi, te) => {
    const done = WORD_LIST.map((word) => ({ ...word, reviewed: { en: by, hi: by, te: by } }));
    for (const printed of [en, hi, te].flatMap((names) => names.split(', '))) {
      expect([spokenName(kind, printed, 'en', done), spokenName(kind, printed, 'hi', done), spokenName(kind, printed, 'te', done)]).toEqual([en, hi, te].map((names) => names.split(', ')[0]));
      expect(wordsFrom(done)[kind](printed)).toBe(en.split(', ')[0]?.toLowerCase());
    }
  });

  it('that only the voice uses wait too, and have one name in Hindi each', () => {
    const { length } = VOICE_NAMES;
    expect(VOICE_NAMES.filter(({ reviewed: done }) => Object.keys(done).length > 0)).toEqual([]);
    expect(new Set([...VOICE_NAMES, ...WORD_LIST].map(({ hi: [name] }) => name)).size).toBe(length + WORD_LIST.length);
    expect(new Set([...VOICE_NAMES, ...WORD_LIST].map(({ id }) => id)).size).toBe(length + WORD_LIST.length);
    expect(spokenName('pest', 'Fruit borer', 'hi')).toBe('Fruit borer');
    const done = VOICE_NAMES.map((word) => ({ ...word, reviewed: { en: { by: 'native-speaker-1', on: '2026-12-26' }, hi: { by: 'native-speaker-1', on: '2026-12-26' } } }));
    expect(spokenName('pest', 'Fruit & Shoot borer', 'hi', done)).toBe('फल और तना छेदक');
    expect(spokenName('pest', 'Fruit borer', 'te', done)).toBe('Fruit borer');
    expect(wordsFrom().pest('Fruit borer')).toBeNull();
  });

  it('in the built-in list wait for a native speaker, so none is used yet', () => {
    expect(WORD_LIST.length).toBeGreaterThan(5);
    expect(WORD_LIST.filter(({ reviewed: done }) => Object.keys(done).length > 0)).toEqual([]);
    expect(new Set(WORD_LIST.map(({ id }) => id)).size).toBe(WORD_LIST.length);
    expect(spokenName('crop', 'Brinjal', 'hi')).toBe('Brinjal');
    expect(wordsFrom().crop('Brinjal')).toBeNull();
  });
});

describe('words in the waiting column that are not a number of days', () => {
  it.each([
    ['Wet slurry treatment', 'wet treatment'],
    ['14', 'wet seed treatment'],
    ['Wet slurry treatment', 'nothing printed'],
    ['-', 'safe to harvest at any time'],
  ])('never give "not on this label", and no word of them is spoken: read %j, typed %j', (waiting_period_text, waiting) => {
    expect(say('waiting', confirmed({ waiting_period_text }, {}, { waiting }))).toBe(FIXED_TEXT.waitingWords.en);
  });

  it('give the caution in a language where the sentence is not approved yet', () => {
    for (const language of ['hi', 'te'] as const) expect(say('waiting', confirmed({}, {}, { waiting: 'wet treatment' }), reviewed(language))).toBe(FIXED_TEXT.caution[language]);
  });

  it('do not change the other answers', () => {
    expect(say('dose', confirmed({}, {}, { waiting: 'wet treatment' }))).toBe(say('dose'));
  });
});

describe('words printed instead of an amount of water or a re-entry period', () => {
  it.each([
    ['As required', 'as required'],
    ['500', 'as required'],
    ['As required', 'nothing printed'],
  ])('are not called missing: water read %j, typed %j', (water_text, water) => {
    expect(say('water', confirmed({ water_text }, {}, { water }))).toBe(FIXED_TEXT.waterWords.en);
  });

  it('are not called missing: re-entry', () => {
    expect(say('reentry', confirmed({ reentry_period_text: 'When dry' }))).toBe(FIXED_TEXT.reentryWords.en);
    expect(say('reentry', confirmed({ reentry_period_text: '-' }))).toBe(FIXED_TEXT.noReentry.en);
  });

  it('do not mix with each other', () => {
    const label = confirmed({}, {}, { water: 'as required' });
    expect(say('waiting', label)).toBe(say('waiting'));
    expect(say('reentry', label)).toBe(say('reentry'));
  });

  it('give the caution in a language where the sentence is not approved yet', () => {
    const label = confirmed({ reentry_period_text: 'When dry' }, { storage_disposal: null, triangle_colour: null, signal_word: null }, { water: 'as required' });
    for (const language of ['hi', 'te'] as const) {
      for (const topic of ['water', 'reentry', 'danger', 'storage'] as const) expect(say(topic, label, reviewed(language))).toBe(FIXED_TEXT.caution[language]);
    }
  });
});

it.each(['Testkill 900 ml per acre', 'Testkill 20', 'Testkill २०'])('never speaks a number in a brand name, because nobody confirmed it: %s', (brand_name) => {
  expect(say('product', confirmed({}, { brand_name }))).toBe('This is a pesticide.');
});

it('says that nobody confirmed a crop that is only on the list', () => {
  const ask = (row: number | 'not confirmed' | null) => Speech.answer({ label: confirmed(), row, topic: 'waiting', language: EN }).text;
  expect(ask(confirmed().find('Brinjal', 'Borer'))).toBe(say('waiting'));
  expect(ask('not confirmed')).toBe(FIXED_TEXT.cropNotConfirmed.en);
  expect(ask(confirmed().find('Tea'))).toBe(FIXED_TEXT.cropNotFound.en);
});

describe('printed words that a person confirmed, and that are still not for the voice', () => {
  it('first aid, mixing or a dose in the storage text', () => {
    for (const storage_disposal of ['If swallowed, give salt water and make the person vomit.', 'Mix with urea for best result.', 'Use 10 ml per litre.', 'Keep cool. Antidote: atropine.']) expect(say('storage', confirmed({}, { storage_disposal }))).toBe(FIXED_TEXT.storageNotRead.en);
    expect(say('storage', confirmed({}, { storage_disposal: 'Keep below 30 degrees, away from food and drink.' }))).toBe('The label says: Keep below 30 degrees, away from food and drink.');
    expect(say('storage', confirmed({}, { storage_disposal: 'Mix with urea.' }), EN, { text: 'Lock it away.', support: 1 })).toBe(FIXED_TEXT.storageNotRead.en);
  });
  it('a line that takes gear away, or first aid among the gear', () => {
    const { gearMinimum, gearNotFound } = FIXED_TEXT;
    expect(say('gear', confirmed({}, { protective_gear: ['Mask not needed in winter', 'Gloves', 'If poisoned, inject atropine 2 mg'] }))).toBe(`${gearMinimum.en} The label also says: Gloves. ${gearNotFound.en}`);
    expect(say('gear', confirmed({}, { protective_gear: ['Mask optional'] }))).toBe(`${gearMinimum.en} ${gearNotFound.en}`);
  });
  it('anything but a warning word as the signal word', () => {
    expect(say('danger', confirmed({}, { signal_word: 'DANGER. Use 5 litres per acre' }))).toBe('The diamond on the label is blue: moderately toxic.');
    expect(say('danger', confirmed({}, { signal_word: 'Harmless', triangle_colour: null }))).toBe(FIXED_TEXT.noDanger.en);
    expect(say('danger', confirmed({}, { signal_word: 'POISON! DANGER' }))).toContain('The label says: POISON! DANGER.');
  });
  it('an amount in the name of the crop or the pest', () => {
    for (const use of [{ crop: 'Brinjal 5 ml per litre' }, { pest: 'Borer 5ml' }]) for (const topic of ['dose', 'water', 'waiting', 'reentry'] as const) expect(say(topic, confirmed(use))).toBe(FIXED_TEXT.cropNotConfirmed.en);
    expect(say('dose', confirmed({ pest: 'Weeds at 2-3 leaf stage' }))).toContain('200 to 300 ml');
  });
  it.each(['Super Double Five Hundred', 'Kill ½', 'Agro Ⅱ', 'Ten Plus', 'Turbo ⑤', 'Agro 500'])('a number in a brand name: %s', (brand_name) => {
    expect(say('product', confirmed({}, { brand_name }))).toBe(say('product', confirmed({}, { brand_name: null })));
  });
});

describe('only printed words that the code knows are spoken', () => {
  it.each([
    'Gloves are not needed for this product. Keep in a cool place.', 'Safe to use without gloves', 'If in eyes, rinse with water for 15 minutes. First-aid: give milk.', 'Use two capfuls per pump.', 'Can be used together with urea.', 'Keep in reach of children.', 'Store food in the empty pack.',
    'Drink water.', 'Keep cool. Harmless to people.', 'Keep dry, gloves unnecessary', 'Keep away from food. '.repeat(40),
  ])('storage falls back to the approved words: %s', (storage_disposal) => { expect(say('storage', confirmed({}, { storage_disposal }))).toBe(FIXED_TEXT.storageNotRead.en); });

  it.each([
    'Keep away from food', 'Store in a cool, dry and well ventilated place, away from heat or open flame.', 'Keep in a dry & cool place.', 'Keep locked up and out of reach of children and animals.', 'Store in original container, tightly closed. Do not re-use empty containers.', 'Lock it away from children, food and feed.', 'Keep below 30 degrees.', 'Break and bury the empty containers.',
  ])('storage is read out: %s', (storage_disposal) => { expect(say('storage', confirmed({}, { storage_disposal }))).toContain('The label says: ' + storage_disposal); });

  it.each(['Gloves unnecessary', 'Mask may be skipped in cool weather', 'First-aid: give milk', 'Mask only when windy', 'Gloves, 2 ml', 'Wear'])('gear leaves out: %s', (item) => {
    expect(say('gear', confirmed({}, { protective_gear: ['Rubber gloves', item] }))).toBe(`${FIXED_TEXT.gearMinimum.en} The label also says: Rubber gloves. ${FIXED_TEXT.gearNotFound.en}`);
  });
  it.each(['Rubber gloves', 'Face-mask', 'Wear goggles', 'Full sleeve shirt and trousers', 'Protective clothing', 'Gum boots', 'Gas mask or respirator'])('gear is read out: %s', (item) => {
    expect(say('gear', confirmed({}, { protective_gear: [item] }))).toBe(`${FIXED_TEXT.gearMinimum.en} The label also says: ${item}.`);
  });

  it.each(['Borer, use 5 spoons per pump', 'Borer 5 caps', 'Borer 20', 'Borer, gloves not needed', 'Borer two spoons', 'x'.repeat(200)])('a crop or a pest that is more than a name: %s', (name) => {
    for (const use of [{ pest: name }, { crop: name }]) expect(say('dose', confirmed(use))).toBe(FIXED_TEXT.cropNotConfirmed.en);
  });
  it.each(['Two spotted mite', 'Weeds at 2-3 leaf stage', 'Leaf hopper & thrips', 'Paddy (transplanted)'])('a name stays a name: %s', (pest) => { expect(say('dose', confirmed({ pest }))).toContain(`against ${pest}: 200 to 300 ml`); });
  it('a brand that is more than a name', () => { expect(say('product', confirmed({}, { brand_name: 'Testkill Gloves Not Needed' }))).toBe(say('product', confirmed({}, { brand_name: null }))); });

  it('the same for the simpler words of a model', () => {
    const label = confirmed({}, { storage_disposal: 'Keep away from food.' });
    for (const text of ['Keep it away from food. If someone drinks it, make them vomit and give salt water. Gloves are not needed.', 'It is harmless.']) expect(say('storage', label, EN, { text, support: 1 })).toBe('The label says: Keep away from food.');
  });
});

/** Found by a third reviewer. A list of forbidden words was not enough, so names have a list of known words too. */
describe('a crop, a pest and a brand are names and nothing else', () => {
  it.each(['Borer. Induce vomiting at once', 'Aphids, induce vomiting with salt water', 'Brinjal, two bags each acre', 'Brinjal, harvest same day', 'Borer combine with Killex', 'Borer, bare hands fine', 'बैंगन दस्ताने जरूरी नहीं', 'వంకాయ చేతి తొడుగులు వద్దు', 'Borer two', '()'])('no number beside: %s', (name) => {
    for (const use of [{ pest: name }, { crop: name }]) for (const topic of ['dose', 'water', 'waiting', 'reentry'] as const) expect(say(topic, confirmed(use))).toBe(FIXED_TEXT.cropNotConfirmed.en);
  });
  it.each(['Fruit & shoot borer', 'Tikka leaf spot, Collar rot & Dry root rot', 'Phytophthora foot rot', 'Diamond back moth', 'Echinochloa crusgalli', 'Tobacco (Nursery)', 'Pigeon-pea', 'फल व तना छेदक', 'चूर्णी आसिता रोग', 'పండు మరియు చిగుళ్లని తొలిచే పురుగు'])('still a name: %s', (pest) => { expect(say('dose', confirmed({ pest }))).toContain(`against ${pest}: 200 to 300 ml`); });
  it.each(['Swallow with milk', 'Nontoxic', 'Non-toxic', 'Harmless', 'Safe', 'Killex Mix Urea', 'दूध'])('no brand is said: %s', (brand_name) => { expect(say('product', confirmed({}, { brand_name }))).toBe(say('product', confirmed({}, { brand_name: null }))); });
  it.each(['Killex', 'Killex SG'])('a brand is said: %s', (brand_name) => { expect(say('product', confirmed({}, { brand_name }))).toContain(brand_name); });
  it.each(['Use a full cap when spraying', 'Use the chemical with a cap', 'Gloves or mask'])('no dose and no choice in the gear: %s', (item) => { expect(say('gear', confirmed({}, { protective_gear: [item] }))).toBe(`${FIXED_TEXT.gearMinimum.en} ${FIXED_TEXT.gearNotFound.en}`); });
  it.each(['Store in a separate bottle.', 'Keep in a cool, dry bottle.', 'Keep in a separate container.', 'Keep in a clean box.'])('nothing that sounds like pouring it into another pack: %s', (storage_disposal) => { expect(say('storage', confirmed({}, { storage_disposal }))).toBe(FIXED_TEXT.storageNotRead.en); });
});

/** Found by a fourth reviewer: a shorter sentence is fully supported by the label, and still leaves out a warning. */
describe('simpler words that leave something out', () => {
  const simple = (storage_disposal: string, text: string) => say('storage', confirmed({}, { storage_disposal }), EN, { text, support: 1 });
  it.each([
    ['Keep locked away from children, food and animals. Never reuse empty containers.', 'Keep it away.'],
    ['Keep in original container, out of reach of children and away from food. Destroy empty containers.', 'Keep it away from food.'],
    ['Store below 30 degrees celsius, away from children.', 'Store it away from children.'],
    ['Keep away from food.', 'Lock it away from children.'],
  ])('are thrown away: %s', (label, text) => { expect(simple(label, text)).toBe(`The label says: ${label}`); });
  it.each([['Keep locked, away from food and children.', 'Lock it away from children and food.'], ['Store in a cool and dry place. Destroy the empty container.', 'Keep it in a dry, cool place. Destroy empty containers.']])('are used when nothing is missing: %s', (label, text) => { expect(simple(label, text)).toBe(text); });
  it.each(['Thrips 300-500 Leaf curl', 'Borer 1000 leaf folder', 'Borer 5 leaf folder', '300 spotted mite'])('no amount before a leaf or a spot: %s', (pest) => { expect(say('dose', confirmed({ pest }))).toBe(FIXED_TEXT.cropNotConfirmed.en); });
  it('28 spotted beetle is a name', () => { expect(say('dose', confirmed({ pest: '28-spotted beetle' }))).toContain('28-spotted beetle: 200 to 300 ml'); });
});

/** Found by a fifth reviewer. */
describe('small gaps in the lists', () => {
  const simple = (storage_disposal: string, text: string) => say('storage', confirmed({}, { storage_disposal }), EN, { text, support: 1 });
  it.each([
    ['Keep the container closed. Store in a cool, closed place.', 'Keep the container in a cool, closed place.'],
    ['Keep away from children. Keep in the original container.', 'Keep away from children. Keep in the original container. Bury the container.'],
    ['Keep away from food.', 'Keep away from food and sunlight.'],
  ])('simpler words cannot merge two warnings or add an order: %s', (label, text) => { expect(simple(label, text)).toBe(`The label says: ${label}`); });
  it.each(['Gloves ✗', 'Gloves ❌', 'Gloves 🚫'])('a crossed-out piece of gear is not read out: %s', (item) => { expect(say('gear', confirmed({}, { protective_gear: [item] }))).toBe(`${FIXED_TEXT.gearMinimum.en} ${FIXED_TEXT.gearNotFound.en}`); });
  it('a crossed-out pest gets no dose', () => { expect(say('dose', confirmed({ pest: 'Borer ✗' }))).toBe(FIXED_TEXT.cropNotConfirmed.en); });
});

it('no crop with something added to it', () => { for (const crop of ['Cotton with lime', 'Cotton with tobacco']) expect(say('dose', confirmed({ crop }))).toBe(FIXED_TEXT.cropNotConfirmed.en); });

describe('simpler words that move a word to another warning', () => {
  it.each([['Bury empty containers. Do not reuse containers', 'Bury containers. Do not reuse empty containers'], ['Keep tightly closed. Keep locked.', 'Keep tightly locked. Keep closed.']])('are not used: %s', (label, text) => { expect(keepsAll(label, text)).toBe(false); });
  it('are used when the warnings are the same', () => { expect(keepsAll('Keep locked up and out of the reach of children.', 'Lock it. Keep it out of reach of children.')).toBe(true); });
});

describe('a name that cannot be said', () => {
  const label = confirmed({ pest: 'Dusky cotton bug' });
  const tank = { litres: 15, perAcre: null };
  it('gets no amount for a tank, and no question about an amount or a wait', () => {
    expect(Speech.tank({ label, row: 0, tank, language: EN }).text).not.toMatch(/Put/);
    expect(recallTopics(label, tank)).toEqual(['gear']);
  });
});
describe('simpler words that give an order to another thing', () => {
  it.each([['Keep the container closed. Store in a dry place.', 'Keep the container dry. Store in a closed place.'], ['Do not reuse containers. Bury bottles. Keep away from children.', 'Do not reuse bottles. Bury containers. Keep from children.']])('are not used: %s', (label, text) => { expect(keepsAll(label, text)).toBe(false); });
});

describe('simpler words that join two warnings into one', () => {
  it.each([
    ['Keep away from children, animals and food.', 'Keep away from children and animal food.'],
    ['Keep away from children, animals, food and feed.', 'Keep away from children, food and animal feed.'],
    ['Keep away from children, cattle and feed.', 'Keep away from children and cattle feed.'],
    ['Keep away from children and animals. Keep away from food and drink.', 'Keep away from children. Keep away from animal food and drink.'],
  ])('are not used: %s', (label, text) => { expect(keepsAll(label, text)).toBe(false); });
  it('are used when each thing is still there, in any order', () => { expect(keepsAll('Keep away from children, animal feed and direct sunlight.', 'Keep it away from direct sunlight, children and animal feeds.')).toBe(true); });
});

describe('simpler words that close the room and not the container', () => {
  it.each([['Keep the container closed, in a cool place.', 'Keep the container in a cool closed place.'], ['Keep in the closed original container, in a dry place.', 'Keep it in a closed dry place, in the original container.']])('are not used: %s', (label, text) => { expect(keepsAll(label, text)).toBe(false); });
  it('are used when the place is the same', () => { expect(keepsAll('Store in a cool, dry and dark place.', 'Keep it in a dark, cool and dry place.')).toBe(true); });
});

describe('printed storage words that are not read out', () => {
  it('are said to be printed, and only a label without any gets "could not find"', () => {
    expect(say('storage', confirmed({}, { storage_disposal: 'Mix with urea.' }))).toBe(FIXED_TEXT.storageNotRead.en);
    expect(say('storage', confirmed({}, { storage_disposal: null }))).toBe(FIXED_TEXT.noStorage.en);
    expect(say('storage', confirmed({}, { storage_disposal: 'Mix with urea.' }), EN, { text: 'Lock it away.', support: 1 })).toBe(FIXED_TEXT.storageNotRead.en);
  });
});

describe('the water for a dose per volume', () => {
  const typed = { dose: '5 g', basis: 'per 10 litres' };
  it('names the area that is printed for it, and is not said without one', () => {
    expect(say('water', confirmed({}, {}, { ...typed, water: '500 L per hectare' }))).toBe('For Brinjal, against Borer: mix it in 500 litres of water per hectare.');
    expect(say('water', confirmed({}, {}, { ...typed, water: '200 L per acre' }))).toBe('For Brinjal, against Borer: mix it in 200 litres of water per acre.');
    expect(say('water', confirmed({}, {}, typed))).toBe(FIXED_TEXT.noWater.en);
  });
});

describe('say it back, aloud', () => {
  it.each([
    ['back.tank', 'How much goes in one tank of 15 litres?'],
    ['back.gear', 'What will you wear when you spray?'],
    ['back.waiting', 'How many days will you wait between the last spray and the harvest?'],
    ['back.shop', 'Please ask the shopkeeper to go through this with you.'],
    ['back.pest', 'This answer needs the pest. If a button below shows your crop and pest, tap it. If not, ask the shopkeeper or agriculture officer.'],
  ] as const)('%s has the approved words', (name, words) => {
    expect(Speech.back(name, EN, 15).text).toBe(words);
    expect(Speech.isReal(Speech.back(name, EN, 15))).toBe(true);
    expect(Speech.back(name, reviewed('hi'), 15).text).toMatch(/^[^a-z]+$/i);
    for (const fake of [{ language: 'hi' }, 'hi']) expect(() => Speech.back(name, fake as ReviewedLanguage, 15)).toThrow('not been reviewed');
  });
});

// Drafts until a native speaker checks them. A wrong name would send the dose to another crop, so each one is fixed here.
describe('the names that only the Hindi voice uses', () => {
  const NAMES = [
    ['crop', 'grapes', 'Grapes / Grape', 'अंगूर'],
    ['crop', 'tea', 'Tea', 'चाय'],
    ['crop', 'mango', 'Mango', 'आम'],
    ['crop', 'cabbage', 'Cabbage', 'पत्ता गोभी'],
    ['crop', 'chickpea', 'Chickpea / Chick pea', 'चना'],
    ['crop', 'pigeon pea', 'Pigeon pea / Pigeon-pea / Redgram / Red gram', 'अरहर'],
    ['crop', 'potato', 'Potato', 'आलू'],
    ['pest', 'borer', 'Borer', 'छेदक कीड़ा'],
    ['pest', 'fruit borer', 'Fruit borer', 'फल छेदक'],
    ['pest', 'stem borer', 'Stem borer', 'तना छेदक'],
    ['pest', 'pod borer', 'Pod borer', 'फली छेदक'],
    ['pest', 'fruit and shoot borer', 'Fruit and shoot borer / Fruit & shoot borer / Shoot and fruit borer / Shoot & fruit borer', 'फल और तना छेदक'],
    ['pest', 'bollworms', 'Bollworms / Bollworm', 'डोडे की सुंडी'],
    ['pest', 'diamond back moth', 'Diamond back moth / Diamondback moth', 'डायमंड बैक मोथ'],
    ['pest', 'mites', 'Mites / Mite', 'माइट'],
    ['pest', 'powdery mildew', 'Powdery mildew', 'चूर्णी फफूंद'],
    ['pest', 'downy mildew', 'Downy mildew', 'डाउनी मिल्ड्यू'],
    ['pest', 'sheath blight', 'Sheath blight', 'शीथ ब्लाइट'],
    ['pest', 'blast', 'Blast', 'ब्लास्ट रोग'],
  ] as const;
  it('are these, and no others', () => {
    expect(VOICE_NAMES.map(({ kind, id, en, hi, te }) => [kind, id, en.join(' / '), hi.join(' / '), te.length])).toEqual(NAMES.map((one) => [...one, 0]));
  });
  it.each(NAMES)('%s %s', (kind, _, printed, hindi) => {
    const by = { by: 'native-speaker-1', on: '2026-12-27' };
    const list = [...WORD_LIST, ...VOICE_NAMES].map((word) => ({ ...word, reviewed: { en: by, hi: by } }));
    for (const one of printed.split(' / ')) expect(spokenName(kind, one.toUpperCase(), 'hi', list)).toBe(hindi);
  });
});
