import { describe, expect, it } from 'vitest';
import { numbersMatch as match } from '../src/numbers.ts';

/** The language of the answer, taken from its script. */
const numbersMatch = (text: string, sentences: string[] = []): boolean =>
  match(text, sentences, /\p{Script=Telugu}/u.test(text) ? 'te' : /\p{Script=Devanagari}/u.test(text) ? 'hi' : 'en');

const DOSE = 'For Brinjal, against Borer: 200 to 300 ml of the product per hectare.';
const WAIT = 'For Brinjal, against Borer: wait 14 days between the last spray and the harvest.';
const WAIT_HI = 'Brinjal में Borer के लिए: आखिरी छिड़काव और कटाई के बीच 14 दिन रुकें।';
const WAIT_TE = 'Brinjal లో Borer కోసం: చివరి పిచికారీకి, కోతకు మధ్య 14 రోజులు ఆగండి.';
const SENTENCES = [DOSE, WAIT, WAIT_HI, WAIT_TE];

describe('accepts', () => {
  it.each([
    DOSE,
    `${DOSE} ${WAIT}`,
    `Listen carefully. ${WAIT} Keep children away.`,
    `Ready?\n${WAIT}`,
    `ध्यान से सुनें। ${WAIT_HI} बच्चों को दूर रखें।`,
    `జాగ్రత్తగా వినండి. ${WAIT_TE}`,
  ])('a whole sentence that code built: %j', (text) => {
    expect(numbersMatch(text, SENTENCES)).toBe(true);
  });

  it.each([
    'Keep it locked away from children.', 'Don\u{2019}t store it near food, seed (or feed)!', "You'll find it on the label.", 'Mix it well.', 'I cannot find that on the label.', 'Wash hands and/or gloves.', '', '?!',
    'इसे ताले में रखें।', 'विष के लक्षण दिखें तो डॉक्टर के पास जाएँ।',
    'దీన్ని పిల్లలకు దూరంగా, తాళం వేసి ఉంచండి.', 'విష లక్షణాలు కనిపిస్తే డాక్టర్‌ను కలవండి.', 'ఈ పదార్థం విషపూరితం. ఇది సరైన పద్ధతి కాదు.', 'అరటి పంటకు అర్థం', 'ఆరుబయట ఉంచండి.', 'వారు లేబుల్ చదవాలి.',
  ])('words with no number: %j', (text) => {
    expect(numbersMatch(text)).toBe(true);
  });
});

describe('refuses', () => {
  it.each([
    WAIT.replace('14', '4'), WAIT.replace('14', '114'), WAIT.replace('days', 'hours'), DOSE.replace('hectare', 'acre'), DOSE.replace('300', '3000'), DOSE.replace('200 to ', ''), DOSE.replace('product', 'water'),
    `Do not ${WAIT}`, `1${DOSE}`, `${DOSE}5`, `${DOSE}, for each plant`, WAIT.slice(0, -1), `${WAIT} And 14 more.`, `${WAIT} Then double it.`,
    'Harvest before 14 days.', 'Use 500 litres of the product per hectare.', 'Use 14.5 ml', '14', '5%', 'Wait 14 days.', '14 दिन रुकें', '14 రోజులు ఆగండి', 'Call 112',
  ])('a number outside such a sentence, or a changed sentence: %j', (text) => {
    expect(numbersMatch(text, SENTENCES)).toBe(false);
  });

  it('a sentence that belongs to another answer', () => {
    expect(numbersMatch(WAIT, [DOSE])).toBe(false);
    expect(numbersMatch(WAIT)).toBe(false);
  });

  it.each(['Use ½ litre', 'Use ½ of it', 'Wait 1４ days', 'Wait 1४ days', 'Wait १4 days', '⑭', 'Ⅳ', 'x²', '१४', '௧௪', '١٤', '❷', '౹ మూత', '5+5', '#', '~', '='])('any numeral or sign: %j', (text) => {
    expect(numbersMatch(text)).toBe(false);
  });

  it.each([
    'Wait two weeks', 'Wait fourteen days', 'Use twenty-five ml', 'Use half a litre', 'Use double', 'Use it twice', 'Use three times as much', 'a dozen', 'ONE cap', 'Use a quarter more', 'Use tenfold',
    'दो ढक्कन डालें', 'पच्चीस मिली', 'आधा लीटर', 'दुगुना डालें', 'डेढ़ लीटर', 'ढाई सौ', 'सत्तर', 'निन्यानवे',
    'రెండు మూతలు', 'పద్నాలుగు రోజులు', 'అర లీటరు', 'రెట్టింపు వేయండి', 'ఇరవైఐదు', 'వందకు', 'రెండింతలు',
    'a tenth', 'a fifth', 'both caps', 'a second capful', 'a single cap', 'quadruple', 'treble', 'tripled', 'halve it', 'dozens of caps', 'tens of caps', 'a billion', 'twentyfive caps', 'forteen caps', 'keep doubling it', 'a bit more', 'a little extra', 'the same again',
    'दुगने डालें', 'दोगुने', 'तिगुने', 'चौगुनी', 'दोहरा डालें', 'दोबारा डालें', 'पाव बोतल', 'डेढ ढक्कन', 'साढे', 'दसवां हिस्सा', 'तीनों ढक्कन', 'सैकड़ों', 'दर्जनों', 'दूसरा ढक्कन', 'चौथा', 'छे ढक्कन', 'पंदरह', 'सतरह', 'पच्चिस', 'पाँच गुना',
    'పంతొమ్మిది మూతలు', 'పందొమ్మిది మూతలు', 'పాతిక మూతలు', 'ముక్కాలు మూత', 'ఏబై మూతలు', 'డెభ్భై మూతలు', 'డెభై మూతలు', 'ముప్ఫై మూతలు', 'నాల్గు మూతలు', 'ఓ మూత', 'ఆరవ', 'ఏడవ',
    'डबल डालें', 'हाफ ढक्कन', 'टू ढक्कन', 'टेन ढक्कन', 'డబుల్ వేయండి', 'హాఫ్ మూత', 'టెన్ మూతలు', 'Do dhakkan डालें', 'rendu మూతలు',
    'Spray weekly', 'Spray daily', 'Wait a year', 'Wait a minute', 'Wait fortnightly', 'Use a kilogram', 'Use a millilitre', 'Use a pint', 'रोज़ डालें', 'हफ़्ता रुकें', 'माह रुकें', 'ప్రతిరోజూ వేయండి', 'సంవత్సరం ఆగండి',
    'Use nought', 'quintuple', 'sextuple', 'octuple', 'a dual dose', 'Use twain', 'Use LX caps', 'Spray hourly', 'Spray nightly', 'Spray annually', 'Repeat it', 'Use a tonne', 'Use a quintal', 'Use a cc', "Use caps'two", 'Use capfultwo', 'Use caps.ten', 'Use teen dhakkan', 'Use paanch caps', 'Use aadha cap', 'Use rendu caps', 'Spray an acre', 'Spray the hectares',
    'दुबारा डालें', 'दुहरा डालें', 'पांचगुणा', 'ट्रिपल डालें', 'अर्ध ढक्कन', 'अद्धा', 'क्वार्टर ढक्कन', 'बीसवां हिस्सा', 'पाँचवाँ हिस्सा', 'पांचों', 'पहला', 'जोड़ी', 'एकाध ढक्कन', 'पाच ढक्कन', 'पंद्रा', 'अठ्ठाईस', 'छब्बिस', 'उन्तीस', 'चौंतिस', 'ग्यारा', 'दोढक्कन', 'तिहरा', 'सिक्स ढक्कन', 'नाइन ढक्कन', 'ट्वेंटी ढक्कन', 'दैनिक', 'साप्ताहिक', 'मासिक', 'पखवाड़ा रुकें', 'एकड में',
    'ఎనమిది మూతలు', 'ఎన్మిది మూతలు', 'తొమ్మది మూతలు', 'ఇరువది మూతలు', 'నల్భై మూతలు', 'మరొక మూత', 'ఇంకొక మూత', 'ఇంకో మూత', 'జత మూతలు', 'మళ్లీ వేయండి', 'సిక్స్ మూతలు', 'సెవెన్ మూతలు', 'నైన్ మూతలు', 'ట్వెంటీ మూతలు', 'డబల్ వేయండి', 'క్వార్టర్ మూత', 'మాసం ఆగండి', 'నిముషం ఆగండి', 'దినం ఆగండి', 'వారం ఆగండి', 'ఇద్దరు', 'ముగ్గురు', 'ద్విగుణం', 'మొదటి', 'శతం', 'అర్థ మూత వేయండి', 'అరటిపది', '౹ మూత',
    't\u{AD}wo caps', 't\u{2060}wo caps', 'tw\u{43E} caps', '\u{FF54}\u{FF57}\u{FF4F} caps', 't w o caps', '十四 caps', 'XV caps', 'II caps', 'Take IX',
    'Use fo\'ur caps', 'Use fo"ur caps', 'Use fo\u{2019}ur caps', 'दि\'न', 'తొ\'మ్మిది', "वि'ष",
    'Use a capful', 'Use a few', 'several', 'Use a spoonful', 'a metre away', 'a foot away', 'keep for a season', 'per litre', 'ml', 'a percent',
    'ढक्कन भर डालें', 'चम्मच', 'वर्ष', 'कई', 'घंटों तक', 'कुछ फुट दूर', 'लीटर', 'दिन',
    'మూతనిండా వేయండి', 'చెంచా వేయండి', 'సార్లు వేయండి', 'ఏళ్ల పాటు', 'మీటరు దూరంలో', 'లీటరుకు', 'ఎకరాలో',
  ])('words that may hide a number or a measure: %j', (text) => {
    expect(numbersMatch(text)).toBe(false);
    expect(numbersMatch(`${WAIT} ${text}`, SENTENCES)).toBe(false);
  });

  it('Latin letters in a Hindi or Telugu answer', () => {
    expect(match('Keep it locked.', [], 'en')).toBe(true);
    expect(match('Keep it locked.', [], 'hi')).toBe(false);
    expect(match('Keep it locked.', [], 'te')).toBe(false);
  });

  it('text that is too long to be an answer', () => {
    expect(numbersMatch('a'.repeat(2500))).toBe(true);
    expect(numbersMatch('a'.repeat(2501))).toBe(false);
  });
});
