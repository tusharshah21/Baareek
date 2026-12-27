import type { Language } from './text.ts';
import { normalise, TIME_WORDS, UNITS } from './values.ts';

/** What one request to the voice can hold (SPEC section 9). */
const LONGEST_ANSWER = 2500;
/** Only these characters may stand outside a sentence that code built: no digit, no percent, no other script. */
const KNOWN_CHARACTERS = /^[a-z .,;:!?()'"/\u{2018}\u{2019}\u{201C}\u{201D}\p{Script=Devanagari}\p{Script=Telugu}।॥-]*$/u;
const SHORT_FORM = /(?<=[a-z])['\u{2019}](?:s|t|re|ll|ve|d|m)(?![a-z])/gu;
const JOINED_BY_QUOTE = /[\p{L}\p{M}]['\u{2018}\u{2019}"\u{201C}\u{201D}]\p{L}/u;

/** One spelling for each word: no dot below, and one kind of nasal sign. */
export const plainWord = (word: string): string => word.normalize('NFC').normalize('NFD').replaceAll('\u{93C}', '').replaceAll('\u{901}', '\u{902}').normalize('NFC');
const list = (words: string): string[] => plainWord(words).split(' ');

// A word that starts like a number, a part, a multiple, an order or a length of time is refused.
// Refusing too much is safe: the template is spoken. These lists cannot be complete, so no critical topic relies on them.
const ENGLISH =
  /^(?:zero|nought|one|once|two|three|thre|four|fort|five|fif|six|sext|seven|eigh|oct|nine|nint|ten(?:s|th|ths|fold)?$|eleven|twel|twen|twain|thir|hundred|thousand|lakh|crore|[bmt]r?illion|first|second|hal[fv]|quart|quad|quint|doubl|dual|tripl|trebl|twic|thric|dozen|coupl|pair|(?:both|fold|times?|minus|plus|same|again|more|less|cc)$|single|extra|another|repeat|hour|dail|night|week|fortnight|month|annual|year|minute|kilo|milli|centi|pint|gallon|ounce|pound|tonne|acre|hectare|percent|capful|spoon|metre|meter|f(?:ee|oo)t$|season|few$|several|per$)/;
const ENGLISH_INSIDE = /two|three|seven|hundred|thousand|twenty|thirty|fifty|double|half/;
/** Hindi and Telugu number words in Latin letters. "Do" is left out: it is also English. */
const ROMANISED = new Set(list('ek teen char chaar panch paanch che chhe chah saat aath nau das bees pachas sau aadha adha dedh dhai rendu moodu mudu nalugu aidu aaru edu enimidi padi iravai vanda sagam ara'));
const ROMAN = /^[ivxlcdm]{2,}$/;
const NOT_ROMAN = new Set(list('mix mild mid lid did dim ill mill civil vivid'));
const LONE_LETTER = /^[b-hj-z]$/;
const HINDI = new Set(
  list(
    'शून्य एक दो तीन चार पांच पाँच छह छः छ सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह पन्द्रह सोलह सत्रह अठारह उन्नीस बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस अठाईस उनतीस तीस इकतीस इकत्तीस बत्तीस तैंतीस तेंतीस चौंतीस पैंतीस छत्तीस सैंतीस अडतीस उनतालीस चालीस इकतालीस बयालीस तैंतालीस तेतालीस चौवालीस चवालीस पैंतालीस छियालीस सैंतालीस अडतालीस उनचास पचास इक्यावन बावन तिरपन तिरेपन चौवन पचपन छप्पन सत्तावन अट्ठावन अठावन उनसठ साठ इकसठ बासठ तिरसठ तिरेसठ चौंसठ पैंसठ छियासठ सडसठ अडसठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उनासी उन्यासी अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी सतासी अट्ठासी अठासी नवासी नब्बे इक्यानवे इक्यानबे बानवे बानबे तिरानवे तिरानबे चौरानवे चौरानबे पचानवे पंचानवे पचानबे छियानवे छियानबे सत्तानवे सत्तानबे अट्ठानवे अट्ठानबे अठानवे निन्यानवे निन्यानबे सौ हजार हजार लाख करोड आधा आधी आधे डेढ ढाई अढाई पौन पौना पौने सवा साढे चौथाई तिहाई दोगुना दोगुनी दुगुना दुगुनी दुगना दुगनी दूना तिगुना तिगुनी चौगुना दोनों दर्जन बार गुना गुनी छे पाच पंदरह पंद्रा ग्यारा सतरह पच्चिस छब्बिस उन्तीस चौंतिस अठ्ठाईस पाव अर्ध अद्धा दूनी दूने पहला पहली जोड़ी जोड़ा वन टू थ्री फोर फाइव सिक्स सेवन एट नाइन टेन ट्वेंटी हाफ क्वार्टर डबल ट्रिपल सिंगल माह मासिक दैनिक साल सालाना मिनट भर कई मीटर फुट प्रतिशत',
  ),
);
const HINDI_START = list('एका दो दुग दुबार दुहर दूसर तिग तिहर चौग तीसर चौथ छठ तीनो चारो पांचो सैकड हजारो लाखो दर्जन रोज हफ्त सप्ताह साप्ताह पखवा महीन एकड हेक्ट हैक्ट वर्ष घंट चम्मच');
const HINDI_END = /(?:गु[नण][ाीे]|व[ाी]ं|वें)$/;
const TELUGU_START = list(
  'సున్న ఒక ఒక్క రెండ మూడ నాలుగ నాల్గ అయిద ఐద ఆరు ఆరవ ఏడ ఎనిమ ఎనమ ఎన్మ తొమ్మ పంతొ పందొ పది పద పన్న ఇరవ ఇరువ ముప్ప ముప్ఫ ముఫ్ఫ నలభ నలబ నల్భ యాభ యాబ ఏభ ఏబ అరవ డెబ్బ డెభ ఎనభ ఎనబ తొంభ తొంబ వంద నూట నూరు శత వెయ్యి వేయి వేల లక్ష కోటి సగ అర పావు పాతిక ముక్కా ముప్పావ రెట్ట రెట్ల డజ జత ద్వి మొదటి ఇద్దర ముగ్గుర వన్ టూ త్రీ ఫోర్ ఫైవ్ సిక్స్ సెవెన్ ఎయిట్ నైన్ టెన్ ట్వెంటీ హాఫ్ క్వార్టర్ డబుల్ డబల్ ట్రిపుల్ సింగిల్ వారం వారాల వారాన నెల మాస దినం సంవత్సర నిమిష నిముష రోజు గంట మళ్ళీ మళ్లీ మరో మరొ ఇంకా ఇంకో ఇంకొ లీట మిలీ మిల్లీ గ్రా కిలో కేజీ నిండా నిండా మూతని చెంచా సార్లు ఏళ్ మీటర అడుగు ఎకర హెక్టా హైక్టా',
);
/** Everyday words that only look like Telugu numbers: symptoms, substance, method, meaning, banana, outdoors. */
const TELUGU_HARMLESS = new Set(list('లక్షణం లక్షణాలు లక్షణాల పదార్థం పదార్థాలు పద్ధతి పద్ధతిలో అర్థం అరటి ఆరుబయట'));

/** True for a word that may be a number, a part, an order, a unit or a length of time. */
export function mayHideNumber(word: string): boolean {
  if (ENGLISH.test(word) || ENGLISH_INSIDE.test(word) || ROMANISED.has(word) || LONE_LETTER.test(word)) return true;
  if ((ROMAN.test(word) && !NOT_ROMAN.has(word)) || UNITS.has(word) || (TIME_WORDS.get(word) ?? 'filler') !== 'filler') return true;
  if (HINDI.has(word) || HINDI_END.test(word) || word === 'ఓ' || /^(?:प्रति|ప్రతి)/.test(word)) return true;
  return [...HINDI_START, ...TELUGU_START].some((start) => word.startsWith(start)) && !TELUGU_HARMLESS.has(word);
}

/** Removes each sentence that code built, but only where it stands as a whole sentence. */
function withoutSentences(text: string, sentences: string[]): string {
  return sentences.reduce(
    (left, sentence) =>
      left.replaceAll(sentence, (match, offset: number) => {
        const isWhole = /(?:^|[.!?।])\s*$/.test(left.slice(0, offset)) && /^(?:\s|$)/.test(left.slice(offset + sentence.length));
        return isWhole ? '' : match;
      }),
    text,
  );
}

/**
 * SPEC R4: true only if every number in the text is inside a sentence that code built from confirmed values, word for word.
 * The rest may hold no number, because loose words around a right number can still make it wrong: "harvest before 14 days".
 * Anything doubtful is false, and the caller then speaks the fixed template. It checks numbers, not meaning.
 */
export function numbersMatch(text: string, sentences: string[], language: Language): boolean {
  if (text.length > LONGEST_ANSWER) return false;
  const rest = normalise(withoutSentences(text, sentences))?.replace(SHORT_FORM, '');
  if (rest === undefined || !KNOWN_CHARACTERS.test(rest) || /\p{N}/u.test(rest) || JOINED_BY_QUOTE.test(rest)) return false;
  // Latin letters in a Hindi or Telugu answer may spell a number.
  if (language !== 'en' && /[a-z]/.test(rest)) return false;
  return !Array.from(rest.matchAll(/[\p{L}\p{M}]+/gu), ([word]) => plainWord(word)).some(mayHideNumber);
}
