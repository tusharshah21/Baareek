import { TANK_LITRES } from './calculator.ts';
import type { AreaBasis, Basis, DoseUnit, Range, Time } from './values.ts';

export type Language = 'en' | 'hi' | 'te';
type InEachLanguage = Record<Language, string>;

/** Checked December 2026 (SPEC section 5). Dial each one before release. */
export const HELPLINES = { emergency: '112', poisons: '1800 116 117', distress: '14416', farming: '1800-180-1551' } as const;
const { emergency, poisons, distress, farming } = HELPLINES;

const caution = {
  en: 'I am not sure about this label yet. Treat it as dangerous, cover your skin, eyes, nose and mouth, and ask the shopkeeper.',
  hi: 'इस लेबल के बारे में अभी पक्का नहीं है। इसे खतरनाक मानें। त्वचा, आँखें, नाक और मुँह ढकें। दुकानदार से पूछें।',
  te: 'ఈ లేబుల్ గురించి నాకు ఇంకా ఖచ్చితంగా తెలియదు. దీన్ని ప్రమాదకరంగా భావించండి. మీ చర్మం, కళ్ళు, ముక్కు, నోరు కప్పుకోండి. దుకాణదారుని అడగండి.',
} as const;

/**
 * Safety text. Ask the project owner before changing a word.
 * The Hindi and Telugu are drafts. Nobody hears them until a native speaker is recorded in REVIEWS.
 */
export const FIXED_TEXT = {
  caution,
  emergency: {
    en: `This is an emergency. Call ${emergency} now. Call the National Poisons Information Centre on ${poisons}. Go to a hospital now. Take the bottle, packet or label with you.`,
    hi: `यह इमरजेंसी है। अभी ${emergency} पर फ़ोन करें। ज़हर की राष्ट्रीय हेल्पलाइन ${poisons} पर फ़ोन करें। अभी अस्पताल जाएँ। दवा की बोतल, पैकेट या लेबल साथ ले जाएँ।`,
    te: `ఇది అత్యవసర పరిస్థితి. వెంటనే ${emergency} కు ఫోన్ చేయండి. జాతీయ విష సమాచార కేంద్రానికి ${poisons} కు ఫోన్ చేయండి. వెంటనే ఆసుపత్రికి వెళ్ళండి. సీసా, ప్యాకెట్ లేదా లేబుల్ వెంట తీసుకెళ్ళండి.`,
  },
  distress: {
    en: `I am sorry you are going through this. You are not alone. Please talk to someone now. Call Tele MANAS on ${distress}, at any time. If you are in danger right now, call ${emergency}. Stay with someone you trust.`,
    hi: `आप पर जो बीत रही है, उसका मुझे दुख है। आप अकेले नहीं हैं। अभी किसी से बात करें। टेली मानस को ${distress} पर फ़ोन करें, दिन हो या रात। अगर अभी जान का खतरा है, तो ${emergency} पर फ़ोन करें। किसी भरोसे वाले इंसान के साथ रहें।`,
    te: `మీరు ఈ బాధను అనుభవిస్తున్నందుకు నాకు బాధగా ఉంది. మీరు ఒంటరిగా లేరు. దయచేసి ఇప్పుడే ఎవరితోనైనా మాట్లాడండి. టెలీ మానస్ ${distress} కు ఎప్పుడైనా ఫోన్ చేయండి. మీరు ఇప్పుడే ప్రమాదంలో ఉంటే, ${emergency} కు ఫోన్ చేయండి. మీరు నమ్మే వ్యక్తితో ఉండండి.`,
  },
  mixing: {
    en: "I can't tell you to mix products. Please ask the shopkeeper or agriculture officer.",
    hi: 'दवाएँ आपस में मिलाने की सलाह यहाँ नहीं दी जा सकती। दुकानदार या कृषि अधिकारी से पूछें।',
    te: 'మందులను కలపమని నేను చెప్పలేను. దయచేసి దుకాణదారుని లేదా వ్యవసాయ అధికారిని అడగండి.',
  },
  ranking: {
    en: "I can't say which product is more dangerous, or how much is harmful. Treat every pesticide as dangerous.",
    hi: 'कौन सी दवा ज़्यादा खतरनाक है, या कितनी मात्रा नुकसान करती है, यह यहाँ नहीं बताया जा सकता। हर कीटनाशक को खतरनाक मानें।',
    te: 'ఏది ఎక్కువ ప్రమాదకరమో, ఎంత మోతాదు హాని చేస్తుందో నేను చెప్పలేను. ప్రతి పురుగుమందును ప్రమాదకరంగా భావించండి.',
  },
  gearMinimum: {
    en: 'Cover your skin, eyes, nose and mouth.',
    hi: 'त्वचा, आँखें, नाक और मुँह ढकें।',
    te: 'మీ చర్మం, కళ్ళు, ముక్కు, నోరు కప్పుకోండి.',
  },
  notice: {
    en: 'This reads the label. It does not replace the label or an expert.',
    hi: 'यह लेबल पढ़कर सुनाता है। यह लेबल या विशेषज्ञ की जगह नहीं लेता।',
    te: 'ఇది లేబుల్‌ను చదువుతుంది. ఇది లేబుల్‌కు లేదా నిపుణునికి ప్రత్యామ్నాయం కాదు.',
  },
  aiVoice: {
    en: 'This voice is made by AI.',
    hi: 'यह आवाज़ AI से बनी है।',
    te: 'ఈ స్వరం AI తో తయారైంది.',
  },
  expiry: {
    en: 'Check the expiry date on your pack.',
    hi: 'पैक पर एक्सपायरी की तारीख ज़रूर देखें।',
    te: 'మీ ప్యాక్‌పై గడువు తేదీని చూడండి.',
  },
  /** No topic says this any more (SPEC R1). The safety tests look for it. */
  notOnLabel: {
    en: `That is not on this label. You can ask the Kisan Call Centre on ${farming}.`,
    hi: `यह जानकारी इस लेबल पर नहीं है। आप किसान कॉल सेंटर से ${farming} पर पूछ सकते हैं।`,
    te: `ఆ సమాచారం ఈ లేబుల్‌పై లేదు. కిసాన్ కాల్ సెంటర్‌ను ${farming} లో అడగవచ్చు.`,
  },
  noAmount: {
    en: "I can't work out an amount for your tank. Use the measure supplied with the pack, or ask the shopkeeper.",
    hi: 'आपकी टंकी की मात्रा नहीं निकल पाई। पैक के साथ आए नाप से डालें, या दुकानदार से पूछें।',
    te: 'మీ ట్యాంకుకు మోతాదు లెక్కించలేకపోయాను. ప్యాక్‌తో వచ్చిన కొలతను వాడండి, లేదా దుకాణదారుని అడగండి.',
  },
  differentWater: {
    en: "The label asks for a different amount of water than you use, so I can't give an amount. Please ask the shopkeeper.",
    hi: 'लेबल पर पानी की मात्रा आपके पानी से अलग है। इसलिए दवा की मात्रा नहीं बताई जा सकती। दुकानदार से पूछें।',
    te: 'లేబుల్‌లో ఉన్న నీటి పరిమాణం మీరు వాడే దానికి భిన్నంగా ఉంది, కాబట్టి మోతాదు చెప్పలేను. దయచేసి దుకాణదారుని అడగండి.',
  },
  backpackOnly: {
    en: `This works for backpack sprayers only, with a tank of ${TANK_LITRES.least} to ${TANK_LITRES.most} litres.`,
    hi: `यह सिर्फ़ पीठ पर टाँगने वाले स्प्रेयर के लिए है, जिसकी टंकी ${TANK_LITRES.least} से ${TANK_LITRES.most} लीटर की हो।`,
    te: `ఇది వీపుకు తగిలించుకునే స్ప్రేయర్లకు మాత్రమే. ట్యాంకు ${TANK_LITRES.least} నుండి ${TANK_LITRES.most} లీటర్లు ఉండాలి.`,
  },
  countTanks: {
    en: 'How many tanks do you spray on one acre?',
    hi: 'आप एक एकड़ में कितनी टंकी छिड़कते हैं?',
    te: 'మీరు ఒక ఎకరాకు ఎన్ని ట్యాంకులు పిచికారీ చేస్తారు?',
  },
  /** Shown beside an amount worked out from a dose per volume of water. */
  notCheckedByArea: {
    en: 'Not checked by area.',
    hi: 'क्षेत्र के हिसाब से जाँचा नहीं गया।',
    te: 'విస్తీర్ణం ప్రకారం తనిఖీ చేయలేదు.',
  },
  // What to say when something was not found. Never "not on this label": that can be heard as "no danger".
  // Approved in English only. The other languages say the caution until these are translated and reviewed.
  waitingWords: {
    ...caution,
    en: 'The label prints words here, not a number of days to wait before harvest. That does not mean it is safe to harvest at any time. Ask the shopkeeper or agriculture officer to read it to you before you harvest.',
  },
  noWaiting: {
    ...caution,
    en: `I could not find a waiting period on this label for this use. That does not mean it is safe to harvest at any time. Ask the shopkeeper or agriculture officer before you harvest. You can also call the Kisan Call Centre on ${farming}.`,
  },
  noDanger: {
    ...caution,
    en: 'I could not find the danger level. That does not mean it is safe. Treat it as dangerous, and cover your skin, eyes, nose and mouth. Ask the shopkeeper how dangerous it is.',
  },
  gearNotFound: {
    ...caution,
    en: 'I could not find the full list of protective gear. Ask the shopkeeper what else to wear.',
  },
  noStorage: {
    ...caution,
    en: 'I could not find how to store this product. Keep it locked away from children, food and animals. Ask the shopkeeper how to store it and what to do with the empty pack.',
  },
  storageNotRead: {
    ...caution,
    en: "Storage instructions are printed on the label, but I can't read them out. Keep it locked away from children, food and animals. Ask the shopkeeper to read them to you.",
  },
  noWater: {
    ...caution,
    en: 'I could not find how much water to use. Do not guess, and do not spray it without water unless an expert tells you to. Ask the shopkeeper or agriculture officer.',
  },
  waterWords: {
    ...caution,
    en: 'The label prints words here, not an amount of water. Do not guess. Ask the shopkeeper or agriculture officer to read it to you before you mix it.',
  },
  noReentry: {
    ...caution,
    en: 'I could not find how long to stay out of the field after spraying. That does not mean it is safe to go back in straight away. Ask the shopkeeper or agriculture officer before anyone goes back in.',
  },
  reentryWords: {
    ...caution,
    en: 'The label prints words here, not how many hours or days to stay out of the field. That does not mean it is safe to go back in straight away. Ask the shopkeeper or agriculture officer to read it to you before anyone goes back in.',
  },
  cropNotFound: {
    ...caution,
    en: `I could not find that crop in what I read from this label. It may still be printed there. ${caution.en}`,
  },
  cropNotConfirmed: {
    ...caution,
    en: 'I do not have a confirmed answer for that crop. Do not guess the amount. Ask the shopkeeper or agriculture officer before you use it.',
  },
} satisfies Record<string, InEachLanguage>;
export type FixedText = keyof typeof FIXED_TEXT;

/** Drafts for the texts above that still say the caution in Hindi and Telugu. The app never uses these. Move one into FIXED_TEXT only after a native speaker has approved it. */
export const UNREVIEWED: Partial<Record<FixedText, Record<'hi' | 'te', string>>> = {
  waitingWords: {
    hi: 'लेबल पर यहाँ दिन नहीं, शब्द छपे हैं। इसका मतलब यह नहीं कि जब चाहें कटाई कर लें। कटाई से पहले दुकानदार या कृषि अधिकारी से यह पढ़वा लें।',
    te: 'లేబుల్‌పై ఇక్కడ పదాలు ఉన్నాయి, కోతకు ముందు ఎన్ని రోజులు ఆగాలో సంఖ్య లేదు. అంటే ఎప్పుడైనా కోయడం సురక్షితం అని కాదు. కోతకు ముందు దుకాణదారుని లేదా వ్యవసాయ అధికారిని చదివి వినిపించమని అడగండి.',
  },
  noWaiting: {
    hi: `कटाई से पहले कितने दिन रुकना है, यह मुझे इस लेबल पर नहीं मिला। इसका मतलब यह नहीं कि जब चाहें कटाई कर लें। पहले दुकानदार या कृषि अधिकारी से पूछें। किसान कॉल सेंटर को ${farming} पर भी फ़ोन कर सकते हैं।`,
    te: `ఈ వాడకానికి కోతకు ముందు ఎన్ని రోజులు ఆగాలో ఈ లేబుల్‌పై నాకు కనిపించలేదు. అంటే ఎప్పుడైనా కోయడం సురక్షితం అని కాదు. కోతకు ముందు దుకాణదారుని లేదా వ్యవసాయ అధికారిని అడగండి. కిసాన్ కాల్ సెంటర్‌కు ${farming} లో కూడా ఫోన్ చేయవచ్చు.`,
  },
  noDanger: {
    hi: 'यह दवा कितनी खतरनाक है, यह मुझे नहीं मिला। इसका मतलब यह नहीं कि यह सुरक्षित है। इसे खतरनाक मानें। त्वचा, आँखें, नाक और मुँह ढकें। दुकानदार से पूछें कि यह कितनी खतरनाक है।',
    te: 'ఇది ఎంత ప్రమాదకరమో నాకు కనిపించలేదు. అంటే ఇది సురక్షితం అని కాదు. దీన్ని ప్రమాదకరంగా భావించండి. మీ చర్మం, కళ్ళు, ముక్కు, నోరు కప్పుకోండి. ఇది ఎంత ప్రమాదకరమో దుకాణదారుని అడగండి.',
  },
  gearNotFound: {
    hi: 'बचाव के सामान की पूरी सूची मुझे नहीं मिली। दुकानदार से पूछें कि और क्या पहनना है।',
    te: 'రక్షణ సామగ్రి పూర్తి జాబితా నాకు కనిపించలేదు. ఇంకా ఏమి ధరించాలో దుకాణదారుని అడగండి.',
  },
  noStorage: {
    hi: 'यह दवा कैसे रखनी है, यह मुझे नहीं मिला। इसे ताले में रखें, बच्चों, खाने और जानवरों से दूर। इसे कैसे रखें और खाली पैक का क्या करें, यह दुकानदार से पूछें।',
    te: 'ఈ మందును ఎలా నిల్వ చేయాలో నాకు కనిపించలేదు. దీన్ని పిల్లలకు, ఆహారానికి, జంతువులకు దూరంగా తాళం వేసి ఉంచండి. ఎలా నిల్వ చేయాలో, ఖాళీ ప్యాక్‌ను ఏమి చేయాలో దుకాణదారుని అడగండి.',
  },
  storageNotRead: {
    hi: 'इसे कैसे रखना है, यह लेबल पर छपा है, पर यहाँ पढ़कर नहीं सुनाया जा सकता। इसे ताले में रखें, बच्चों, खाने और जानवरों से दूर। दुकानदार से इसे पढ़वा लें।',
    te: 'నిల్వ సూచనలు లేబుల్‌పై ముద్రించి ఉన్నాయి, కానీ నేను వాటిని చదివి వినిపించలేను. దీన్ని పిల్లలకు, ఆహారానికి, జంతువులకు దూరంగా తాళం వేసి ఉంచండి. వాటిని చదివి వినిపించమని దుకాణదారుని అడగండి.',
  },
  noWater: {
    hi: 'कितना पानी लेना है, यह मुझे नहीं मिला। अंदाज़े से न मिलाएँ। जब तक कोई जानकार न कहे, बिना पानी के छिड़काव न करें। दुकानदार या कृषि अधिकारी से पूछें।',
    te: 'ఎంత నీరు వాడాలో నాకు కనిపించలేదు. ఊహించి వాడవద్దు. నిపుణుడు చెబితే తప్ప నీరు లేకుండా పిచికారీ చేయవద్దు. దుకాణదారుని లేదా వ్యవసాయ అధికారిని అడగండి.',
  },
  waterWords: {
    hi: 'लेबल पर यहाँ पानी की मात्रा नहीं, शब्द छपे हैं। अंदाज़े से न मिलाएँ। मिलाने से पहले दुकानदार या कृषि अधिकारी से यह पढ़वा लें।',
    te: 'లేబుల్‌పై ఇక్కడ పదాలు ఉన్నాయి, నీటి పరిమాణం లేదు. ఊహించి వాడవద్దు. మందు కలపడానికి ముందు దుకాణదారుని లేదా వ్యవసాయ అధికారిని చదివి వినిపించమని అడగండి.',
  },
  noReentry: {
    hi: 'छिड़काव के बाद खेत से कितनी देर दूर रहना है, यह मुझे नहीं मिला। इसका मतलब यह नहीं कि तुरंत खेत में जाना सुरक्षित है। किसी के भी खेत में जाने से पहले दुकानदार या कृषि अधिकारी से पूछें।',
    te: 'పిచికారీ తర్వాత పొలానికి ఎంతసేపు దూరంగా ఉండాలో నాకు కనిపించలేదు. అంటే వెంటనే తిరిగి వెళ్ళడం సురక్షితం అని కాదు. ఎవరైనా తిరిగి వెళ్ళే ముందు దుకాణదారుని లేదా వ్యవసాయ అధికారిని అడగండి.',
  },
  reentryWords: {
    hi: 'लेबल पर यहाँ घंटे या दिन नहीं, शब्द छपे हैं। इसका मतलब यह नहीं कि तुरंत खेत में जाना सुरक्षित है। किसी के भी खेत में जाने से पहले दुकानदार या कृषि अधिकारी से यह पढ़वा लें।',
    te: 'లేబుల్‌పై ఇక్కడ పదాలు ఉన్నాయి, పొలానికి ఎన్ని గంటలు లేదా రోజులు దూరంగా ఉండాలో లేదు. అంటే వెంటనే తిరిగి వెళ్ళడం సురక్షితం అని కాదు. ఎవరైనా తిరిగి వెళ్ళే ముందు దుకాణదారుని లేదా వ్యవసాయ అధికారిని చదివి వినిపించమని అడగండి.',
  },
  cropNotFound: {
    hi: `वह फ़सल मुझे इस लेबल में नहीं मिली। हो सकता है वह लेबल पर छपी हो। ${caution.hi}`,
    te: `ఈ లేబుల్‌లో చదివిన దానిలో ఆ పంట నాకు కనిపించలేదు. అది లేబుల్‌పై ముద్రించి ఉండవచ్చు. ${caution.te}`,
  },
  cropNotConfirmed: {
    hi: 'उस फ़सल के लिए मेरे पास जाँचा हुआ जवाब नहीं है। मात्रा का अंदाज़ा न लगाएँ। इस्तेमाल से पहले दुकानदार या कृषि अधिकारी से पूछें।',
    te: 'ఆ పంటకు నా దగ్గర నిర్ధారించిన సమాధానం లేదు. మోతాదును ఊహించి వాడవద్దు. వాడే ముందు దుకాణదారుని లేదా వ్యవసాయ అధికారిని అడగండి.',
  },
};

/** Who checked a language, when, and which parts (SPEC R12). */
export type LanguageReview = { language: Language; reviewer: string; date: string; emergency: boolean; distress: boolean; templates: boolean; /** Also every text in SCREEN_TEXT. Without it the language is only a voice. */ screens?: boolean };
/** Add a row only after a native speaker has read every text above, every sentence in WORDING, the crop and pest names in words.ts, and `back.tank`, `back.gear`, `back.waiting`, `back.shop` and `back.pest` in SCREEN_TEXT, which are spoken too. */
const REVIEWS: LanguageReview[] = [
  { language: 'en', reviewer: 'Tushar Shah', date: '2026-12-26', emergency: true, distress: true, templates: true, screens: true },
];

/** A language that may be used. Only a full review can make one, so an unreviewed language cannot be spoken. */
export class ReviewedLanguage {
  readonly #isReal = true;
  readonly language: Language;

  private constructor(language: Language) {
    this.language = language;
    Object.freeze(this);
  }

  static from(review: LanguageReview): ReviewedLanguage | null {
    const isDone = review.emergency && review.distress && review.templates && review.reviewer.trim() !== '' && review.date.trim() !== '';
    return isDone ? new ReviewedLanguage(review.language) : null;
  }

  static isReal(language: unknown): boolean {
    return typeof language === 'object' && language !== null && #isReal in language;
  }
}

/** The languages a user may hear. Every spoken text has been checked. */
export const offeredLanguages = (reviews = REVIEWS): ReviewedLanguage[] => reviews.flatMap((review) => ReviewedLanguage.from(review) ?? []);
/** The languages of the screens, a part of those above. */
export const screenLanguages = (reviews = REVIEWS): Language[] => offeredLanguages(reviews.filter(({ screens }) => screens)).map(({ language }) => language);

type Colour = 'red' | 'yellow' | 'blue' | 'green';
type Wording = {
  range: (range: Range) => string;
  unit: Record<DoseUnit, string>;
  time: (time: Time) => string;
  per: (basis: Basis) => string;
  forUse: (crop: string, pest: string) => string;
  product: (brand: string | null) => string;
  dose: (amount: string, per: string) => string;
  water: (litres: string, per: string) => string;
  waiting: (time: string) => string;
  reentry: (time: string) => string;
  colours: Record<Colour, string>;
  diamond: (colour: string) => string;
  labelSays: (text: string) => string;
  labelAlsoSays: (text: string) => string;
  tank: (amount: string, litres: number) => string;
  lowerNumber: string;
  askTanks: (litres: number, count: number) => string;
};

const perArea = (names: Record<AreaBasis['per'], string>, water: (litres: number) => string, seed: (kg: number) => string) => (basis: Basis): string =>
  basis.per === 'water' ? water(basis.litres) : basis.per === 'seed' ? seed(basis.kg) : names[basis.per];
const joinRange = (to: string) => ({ min, max }: Range): string => (min === max ? String(min) : `${min} ${to} ${max}`);
const plural = (count: number, word: string): string => (count === 1 ? word : word + 's');

/** Sentences around confirmed values. Code fills in every number. */
export const WORDING: Record<Language, Wording> = {
  en: {
    range: joinRange('to'),
    unit: { ml: 'ml', g: 'g' },
    time: (time) => `${joinRange('to')(time)} ${plural(time.max, time.unit)}`,
    per: perArea({ hectare: 'per hectare', acre: 'per acre' }, (litres) => `per ${litres} ${plural(litres, 'litre')} of water`, (kg) => `per ${kg} kg of seed`),
    forUse: (crop, pest) => `For ${crop}, against ${pest}: `,
    product: (brand) => `This is ${brand ?? 'a pesticide'}.`,
    dose: (amount, per) => `${amount} of the product ${per}.`,
    water: (litres, per) => `mix it in ${litres} litres of water${per && ' '}${per}.`,
    waiting: (time) => `wait ${time} between the last spray and the harvest.`,
    reentry: (time) => `wait ${time} before going back into the field.`,
    colours: { red: 'red: extremely toxic', yellow: 'yellow: highly toxic', blue: 'blue: moderately toxic', green: 'green: slightly toxic' },
    diamond: (colour) => `The diamond on the label is ${colour}.`,
    labelSays: (text) => `The label says: ${text}`,
    labelAlsoSays: (text) => `The label also says: ${text}`,
    tank: (amount, litres) => `Put ${amount} of the product in one tank of ${litres} litres.`,
    lowerNumber: 'The label prints a range, and this uses the lower number.',
    askTanks: (litres, count) => `With a ${litres} litre tank, the label's water comes to about ${count} ${plural(count, 'tank')} for one acre. Will you use about that many?`,
  },
  hi: {
    range: joinRange('से'),
    unit: { ml: 'मिलीलीटर', g: 'ग्राम' },
    time: (time) => `${joinRange('से')(time)} ${time.unit === 'day' ? 'दिन' : 'घंटे'}`,
    per: perArea({ hectare: 'एक हेक्टेयर के लिए', acre: 'एक एकड़ के लिए' }, (litres) => `${litres} लीटर पानी के लिए`, (kg) => `${kg} किलो बीज के लिए`),
    forUse: (crop, pest) => `${crop} में ${pest} के लिए: `,
    product: (brand) => `यह ${brand ?? 'कीटनाशक'} है।`,
    dose: (amount, per) => `${per} ${amount} दवा।`,
    water: (litres, per) => `${per}${per && ' '}${litres} लीटर पानी में मिलाएँ।`,
    waiting: (time) => `आखिरी छिड़काव के ${time} बाद ही कटाई करें।`,
    reentry: (time) => `छिड़काव के ${time} बाद ही खेत में वापस जाएँ।`,
    colours: { red: 'लाल है, यानी सबसे ज़्यादा ज़हरीली दवा', yellow: 'पीला है, यानी बहुत ज़हरीली दवा', blue: 'नीला है, यानी मध्यम ज़हरीली दवा', green: 'हरा है, यानी थोड़ी ज़हरीली दवा' },
    diamond: (colour) => `लेबल पर बने निशान का रंग ${colour}।`,
    labelSays: (text) => `लेबल पर लिखा है: ${text}`,
    labelAlsoSays: (text) => `लेबल पर यह भी लिखा है: ${text}`,
    tank: (amount, litres) => `${litres} लीटर की टंकी में ${amount} दवा डालें।`,
    lowerNumber: 'लेबल पर कम और ज़्यादा, दो मात्राएँ लिखी हैं। यह कम वाली मात्रा है।',
    askTanks: (litres, count) => `${litres} लीटर की टंकी से, लेबल के हिसाब से एक एकड़ में लगभग ${count} टंकी पानी लगेगा। क्या आप लगभग इतनी ही टंकी छिड़केंगे?`,
  },
  te: {
    range: joinRange('నుండి'),
    unit: { ml: 'మిలీ', g: 'గ్రాములు' },
    time: (time) => `${joinRange('నుండి')(time)} ${time.unit === 'day' ? 'రోజులు' : 'గంటలు'}`,
    per: perArea({ hectare: 'హెక్టారుకు', acre: 'ఎకరాకు' }, (litres) => `ప్రతి ${litres} లీటర్ల నీటికి`, (kg) => `ప్రతి ${kg} కిలో విత్తనాలకు`),
    forUse: (crop, pest) => `${crop} లో ${pest} కోసం: `,
    product: (brand) => `ఇది ${brand ?? 'పురుగుమందు'}.`,
    dose: (amount, per) => `${per} ${amount} మందు.`,
    water: (litres, per) => `${per}${per && ' '}${litres} లీటర్ల నీటిలో కలపండి.`,
    waiting: (time) => `చివరి పిచికారీకి, కోతకు మధ్య ${time} ఆగండి.`,
    reentry: (time) => `తిరిగి పొలంలోకి వెళ్ళే ముందు ${time} ఆగండి.`,
    colours: { red: 'ఎరుపు: అత్యంత విషపూరితం', yellow: 'పసుపు: అధిక విషపూరితం', blue: 'నీలం: మధ్యస్థ విషపూరితం', green: 'ఆకుపచ్చ: స్వల్ప విషపూరితం' },
    diamond: (colour) => `లేబుల్‌పై గుర్తు రంగు ${colour}.`,
    labelSays: (text) => `లేబుల్‌పై ఇలా ఉంది: ${text}`,
    labelAlsoSays: (text) => `లేబుల్‌పై ఇది కూడా ఉంది: ${text}`,
    tank: (amount, litres) => `${litres} లీటర్ల ట్యాంకులో ${amount} మందు వేయండి.`,
    lowerNumber: 'లేబుల్‌పై మోతాదు పరిధి ఉంది. ఇది తక్కువ మోతాదు.',
    askTanks: (litres, count) => `${litres} లీటర్ల ట్యాంకుతో, లేబుల్ ప్రకారం ఒక ఎకరాకు సుమారు ${count} ట్యాంకులు కావాలి. మీరు సుమారు అన్నే వాడతారా?`,
  },
};
