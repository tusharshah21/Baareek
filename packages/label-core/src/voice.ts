import type { Speakable } from './gate.ts';
import { mayHideNumber, plainWord } from './numbers.ts';
import { UNITS } from './values.ts';

/**
 * Printed words that may be heard. A person confirms that words are printed, not that they are safe to say:
 * first aid, a dose, mixing advice or "gloves not needed" can stand in any field (SPEC R6, R9, R11).
 * So this is a list of what is known, and everything else gets an approved text. The photo still shows it.
 */
const wordsOf = (text: string): string[] => Array.from(text.toLowerCase().matchAll(/[\p{L}\p{M}]+/gu), ([word]) => word);

const GEAR = new Set('gloves glove gauntlets mask masks respirator respirators goggles glasses shield visor cap hat hood helmet apron boots boot gumboots shoes overall overalls coverall coveralls suit clothing clothes shirt trousers pants'.split(' '));
const ABOUT_GEAR = new Set('rubber nitrile neoprene pvc plastic latex leather cotton cloth hand face eye nose mouth head foot body full long sleeve sleeves sleeved gum protective safety chemical dust gas resistant waterproof impervious suitable wear use and or with a an the while during when spraying handling'.split(' '));
/** Only pieces of gear, and words that describe them. None of the words can take gear away. */
const isGear = (item: string): boolean => {
  const words = wordsOf(item);
  return !/\p{N}/u.test(item) && words.some((word) => GEAR.has(word)) && words.every((word) => GEAR.has(word) || ABOUT_GEAR.has(word));
};
export const gearToSay = ({ gear }: Pick<Speakable, 'gear'>): string[] => gear.filter(isGear);

const oneOf = (words: string): string => `(?:${words})`;
const THING = `(?:the |direct |open |animal |cattle )?${oneOf('children|food ?stuffs?|food|drinks?|feeds?|animals|pets|livestock|cattle|poultry|seeds?|fertili[sz]ers?|sunlight|sun|heat|fire|flames?|sparks|moisture|damp|rain|water')}`;
const THINGS = `${THING}(?:(?:, and|, or|,| and| or) ${THING})*`;
const PLACE = `(?:a |an |the |its |their )?(?:${oneOf('cool|dry|dark|safe|shaded|shady|locked|closed|sealed|original|separate|well ventilated|ventilated|tightly closed')}(?:, and|,| and)? )+${oneOf('place|room|containers?|packs?|packing|package|bottle|cupboard|box|store|shed')}`;
const PART = `(?:(?:tightly |securely )?${oneOf('locked|closed|sealed|shut|upright|dry|cool')}(?: up)?|away|separate(?:ly)?|from ${THINGS}|out of (?:the )?reach of ${THINGS}|in ${PLACE}|below \\d+(?: ?° ?c?| degrees(?: c| celsius)?))`;
const EMPTY = '(?:the )?(?:empty |used )?(?:containers?|packs?|packages?|bottles?)';
/** Where to keep it, and what to do with the empty pack. */
const STORAGE = new RegExp(
  `^(?:(?:so )?(?:always )?(?:keep|store|lock)(?: it| the ${oneOf('product|pack|container|bottle')})?(?:(?:, and|,| and)? ${PART})*|find ${PLACE}|(?:do not|never) re-?use ${EMPTY}|(?:destroy|bury|crush|break)(?: and (?:destroy|bury|crush))? ${EMPTY})$`,
);
/** Longer text is not read out, and is also more than one sound can hold. */
const LONGEST = 300;
export function isStorage(text: string): boolean {
  const sentences = text.toLowerCase().replaceAll('&', 'and').replaceAll(/\s+/g, ' ').trim().split(/[.;!](?: |$)/).filter(Boolean);
  return text.length <= LONGEST && sentences.length > 0 && sentences.every((sentence) => STORAGE.test(sentence) && !/^(?:so )?(?:always )?(?:keep|store)$/.test(sentence));
}
export const storageToSay = ({ storage }: Pick<Speakable, 'storage'>): string | null => (storage && isStorage(storage) ? storage : null);

const SIGNAL_WORDS = /^(?:(?:danger|poison|warning|caution)[\s!.,/-]*)+$/i;
export const signalToSay = ({ signalWord }: Pick<Speakable, 'signalWord'>): string | null => (signalWord && SIGNAL_WORDS.test(signalWord) ? signalWord : null);

/** Words that give advice or an amount. No crop, pest or product is called this. */
const ADVICE = new Set(
  'use used using spray sprayed mix mixed apply put add pour give take drink eat per needed necessary unnecessary required optional glove gloves mask wear without ignore dose dosage double triple first aid if you your is are was not no never can may must should safe harmless only more less times skip spoon spoons spoonful spoonfuls teaspoon tablespoon cap caps capful capfuls lid lids cup cups mug mugs glass bottle bottles packet packets sachet sachets pump pumps tank tanks drops handful'.split(' '),
);
/** "Two spotted mite" and "2-3 leaf stage" are names. Any other digit may be an amount. */
const NAME_NUMBER = /\p{N}+(?:\s*(?:-|to)\s*\p{N}+)?[\s-]*(?:leaf|leaves|spotted|spot)\b/giu;
const LONGEST_NAME = 150;
export const isName = (text: string): boolean => text.length <= LONGEST_NAME && !/\p{N}/u.test(text.replaceAll(NAME_NUMBER, '')) && !wordsOf(text).some((word) => ADVICE.has(word) || (word.length > 1 && UNITS.has(word)));
/** A number in a brand name can be heard as a dose, so it is not spoken (SPEC R4). */
export const brandToSay = ({ brand }: Pick<Speakable, 'brand'>): string | null => (brand && isName(brand) && !/\p{N}/u.test(brand) && !wordsOf(brand).some((word) => mayHideNumber(plainWord(word))) ? brand : null);
