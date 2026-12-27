import type { Speakable } from './gate.ts';
import { mayHideNumber, plainWord } from './numbers.ts';
import { UNITS } from './values.ts';

/**
 * Printed words that may be heard. A person confirms that words are printed, not that they are safe to say:
 * first aid, a dose, mixing advice or "gloves not needed" can stand in any field (SPEC R6, R9, R11).
 * So this is a list of what is known, and everything else gets an approved text. The photo still shows it.
 */
const wordsOf = (text: string): string[] => Array.from(text.toLowerCase().matchAll(/[\p{L}\p{M}]+/gu), ([word]) => word);

const GEAR = new Set('gloves glove gauntlets mask masks respirator respirators goggles glasses shield visor hat hood helmet apron boots boot gumboots shoes overall overalls coverall coveralls suit clothing clothes shirt trousers pants'.split(' '));
const ABOUT_GEAR = new Set('rubber nitrile neoprene pvc plastic latex leather cotton cloth hand face eye nose mouth head foot body full long sleeve sleeves sleeved gum protective safety chemical dust gas resistant waterproof impervious suitable wear use and with a an the while during when spraying handling'.split(' '));
/** A cross or a picture beside a word can turn it around. */
const SIGN = /[^\p{L}\p{M}\p{N}\p{Cf}\s.,:;()&/+'’-]/u;
/** Only pieces of gear, and words that describe them. None of the words can take gear away. */
const isGear = (item: string): boolean => {
  const words = wordsOf(item.replace(/\bmask or respirator\b/i, 'mask'));
  return !/\p{N}/u.test(item) && !SIGN.test(item) && words.some((word) => GEAR.has(word)) && words.every((word) => GEAR.has(word) || ABOUT_GEAR.has(word));
};
export const gearToSay = ({ gear }: Pick<Speakable, 'gear'>): string[] => gear.filter(isGear);

const oneOf = (words: string): string => `(?:${words})`;
const THING = `(?:the |direct |open |animal |cattle )?${oneOf('children|food ?stuffs?|food|drinks?|feeds?|animals|pets|livestock|cattle|poultry|seeds?|fertili[sz]ers?|sunlight|sun|heat|fire|flames?|sparks|moisture|damp|rain|water')}`;
const THINGS = `${THING}(?:(?:, and|, or|,| and| or) ${THING})*`;
const PLACE = `(?:a |an |the |its |their )?(?:${oneOf('cool|dry|dark|safe|shaded|shady|locked|closed|separate|well ventilated|ventilated')}(?:, and|,| and)? )+${oneOf('place|room|cupboard|store|shed')}`;
/** Only the pack that it came in. In any other bottle, somebody may drink it. */
const PACK = `(?:the |its |their )?(?:(?:tightly )?closed )?original (?:(?:tightly )?closed )?${oneOf('containers?|packs?|packing|package|bottle')}`;
const PART = `(?:(?:tightly |securely )?${oneOf('locked|closed|sealed|shut|upright|dry|cool')}(?: up)?|away|separate(?:ly)?|from ${THINGS}|out of (?:the )?reach of ${THINGS}|in ${PLACE}|in ${PACK}|below \\d+(?: ?° ?c?| degrees(?: c| celsius)?))`;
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

/** Words that say the same without them. Everything else in the printed text is a warning, or part of one. */
const FILLER = new Set('the a an it its their is in of up and or to so always find keep store away out reach from place product not never do label says'.split(' '));
const stem = (word: string): string => word.replace(/(?:(?<!e)ed|s)$/, '');
/** The only things that simpler words may add. */
const EXTRA = new Set(['lock', 'cool']);
const telling = (text: string): string[] => wordsOf(text).filter((word) => !FILLER.has(word)).map(stem);
/** These belong to the words beside them: "never reuse empty containers" is another warning than "never reuse containers". */
const BESIDE = /\b(?:empty|used|tightly|securely|closed|containers?|bottles?|packs?|packages?|re-?use)\b/;
const sentencesOf = (text: string): string[] => text.toLowerCase().split(/[.;!]/);
/** "Animals and food" are two things, and "animal food" is one. A closed container is not a closed room. A cool place may be added. */
const piecesOf = (text: string): string =>
  [THING, PLACE].map((piece) => Array.from(text.toLowerCase().matchAll(new RegExp(`\\b${piece}\\b`, 'g')), ([found]) => telling(found).sort().join(' ')).filter((found) => found !== 'cool').sort().join()).join(';');
/** A shorter sentence can be true and still leave out "away from children". Nothing may be missing, also not one of two "closed", and nothing may be new. */
export function keepsAll(printed: string, simpler: string): boolean {
  const [from, to] = [telling(printed), telling(simpler)];
  const count = (words: string[], one: string) => words.filter((word) => word === one).length;
  const isTogether = (sentence: string) => sentencesOf(simpler).some((other) => telling(sentence).every((word) => telling(other).includes(word)));
  return piecesOf(printed) === piecesOf(simpler) && sentencesOf(printed).every((sentence) => !BESIDE.test(sentence) || isTogether(sentence)) && from.every((word) => count(to, word) >= count(from, word)) && to.every((word) => from.includes(word) || EXTRA.has(word));
}

const SIGNAL_WORDS = /^(?:(?:danger|poison|warning|caution)[\s!.,/-]*)+$/i;
export const signalToSay = ({ signalWord }: Pick<Speakable, 'signalWord'>): string | null => (signalWord && SIGNAL_WORDS.test(signalWord) ? signalWord : null);

/**
 * Words that names of crops, pests, diseases and weeds are made of. None of them can give advice or an amount.
 * Never shown or spoken from here (SPEC R13). ponytail: a real name with a word that is missing here gets "could not confirm" and no dose. Add the word.
 */
const NAME_WORDS = new Set(
  [
    'and or of the in on at spp sp complex group stage early late dry wet common other others mixed annual perennial black white red green grey gray brown yellow pink purple blue golden silver spotted striped american indian oriental asian false true big small large giant round long short broad narrow leaved',
    'leaf leaves fruit fruits pod pods shoot shoots stem stems root roots seed seeds seedling seedlings seedbed flower flowers bud buds boll bolls ear ears head heads panicle grain grains tuber tubers rhizome bark twig twigs branch branches collar foot neck sheath whorl shank nursery transplanted direct seeded sown sowing upland irrigated orchard plantation storage bulb crown set finger capsule cob crops crop',
    'crop paddy rice wheat maize corn barley oats oat jowar sorghum bajra millet millets ragi pearl cotton jute mesta sugar sugarcane cane beet beetroot tobacco brinjal eggplant okra bhindi chilli chillies chili chilies pepper capsicum tomato tomatoes potato potatoes onion onions garlic ginger turmeric cabbage cauliflower broccoli knol khol radish carrot carrots spinach lettuce cucumber cucumbers cucurbits cucurbita gourd gourds bitter bottle ridge pumpkin melon melons watermelon muskmelon gherkin gherkins',
    'pea peas pigeon chick chickpea chickpeas cow cowpea cowpeas bean beans french cluster field gram bengal horse redgram blackgram greengram moong mung urad arhar toor tur lentil lentils pulses groundnut groundnuts peanut peanuts soybean soyabean soya mustard rapeseed sunflower safflower sesame sesamum gingelly castor linseed oilseeds coconut arecanut oilpalm palm cashew almond walnut tapioca cassava',
    'mango mangoes banana bananas grape grapes citrus orange oranges mandarin lemon lemons lime apple apples pear peach plum cherry papaya guava pomegranate sapota ber litchi strawberry fig tea coffee rubber cardamom cumin coriander fennel fenugreek rose roses chrysanthemum marigold jasmine carnation gerbera vegetables vegetable ornamentals mulberry teak eucalyptus',
    'borer borers bollworm bollworms armyworm armyworms cutworm cutworms earworm webworm worm worms caterpillar caterpillars larva larvae grub grubs maggot maggots thrips aphid aphids jassid jassids hopper hoppers leafhopper leafhoppers planthopper planthoppers plant whitefly whiteflies fly flies midge gall mite mites bug bugs mealy mealybug mealybugs scale scales weevil weevils beetle beetles hispa moth moths back diamond diamondback butterfly looper semilooper semiloopers miner miners folder folders roller rollers webber eater termite termites ant ants nematode nematodes locust grasshopper grasshoppers psylla psyllid hairy spider eriophyid sucking chewing pests pest insects insect fall army tussock slug slugs snail snails rat rats rodents pyrilla',
    'disease diseases blast blight blights blotch spot spots rot rots rust rusts smut smuts bunt bunts mildew mildews powdery downy downey anthracnose scab scurf wilt wilts canker damping off die dieback mould mold sooty loose covered frog eye tikka web blister gummosis alternaria phytophthora pythium fusarium rhizoctonia sclerotinia sclerotium cercospora botrytis myrothecium septoria helminthosporium colletotrichum xanthomonas pseudomonas bacterial fungal virus viral mosaic curl streak banded sigatoka phase aerial arial soil borne burn decline dirty discoloration discolouration ergot karnal esca',
    'weed weeds grass grasses grassy sedge sedges broadleaf broadleaved ageratum amaranthus viridis arabian argemone mexicana avena fatua borreria hispida brachiaria celosia argentea chenopodium album cleome viscosa commelina benghalensis convolvulus arvensis cynodon dactylon cyperus rotundus iria difformis dactyloctenium aegyptium digera digitaria sanguinalis marginata echinochloa crusgalli crus galli colona colonum eclipta alba eleusine indica euphorbia hirta fimbristylis miliacea imperata cylindrica ischaemum rugosum leptochloa chinensis ludwigia parviflora marsilea quadrifolia melilotus monochoria vaginalis panicum repens parthenium hysterophorus paspalum conjugatum conyzoides phalaris minor phyllanthus niruri physalis minima portulaca oleracea scirpus setaria glauca solanum nigrum sphenoclea trianthema portulacastrum monogyna tridax procumbens xanthium strumarium pseudoperonospora cubensis palmivora',
    'और व एवं तथा या की के का में आदि अन्य रोग रोगों कीट कीड़ा कीड़े इल्ली इल्लियां सुंडी सुंडियां सुंडियाँ छेदक माहू माहो चेपा तेला चुरदा थ्रिप्स मक्खी सफेद मकड़ी घुन दीमक फुदका टिड्डा पतंगा पतगें पतंगे मिलीबग लूपर लपेटक पत्ती पत्तियों पत्ता पर्ण पर्णच्छद पर्णछेद फल फली फलियों तना जड़ मूल शाखा बीज पौध पोध पौधा नर्सरी घास खरपतवार प्रजाति समूह हीरा हीरक पीठ काला काली भूरा भूरापन पीला लाल गुलाबी हरा डोडे डोडा बॉलवर्म अमेरिकन',
    'अर्ली लेट ब्लैक ब्लिस्टर रेड ग्रे डाई बैक ट्विग सूटी मोल्ड पौड़ एंड स्टेम अल्टरनेरिया अल्टर नेरिया मिरोथेसियम फाइटोफथोरा फायटोथ्योरा पल्मिवोरा सूडोपेरोनोस्पोरा कुबेंसिस मंडुकाक्ष सहसामारी पामा मोड़क जाला निचला स्तरीय सेंट आधार वायु क्षेत्र अमर लांगली पानघास टोरपेडो महाकौआ कोढो वाघ क्रेब कुनकौआ इचिनोक्लोआ स्पी सिनोडोन डैक्टिलॉन साइपरस रोटंडस डिजिटारिया माजिनेटा डैक्टिलोक्टेनियम ऐजीपटियम',
    'चूर्णी चुर्णी चूर्ण चूर्णीता आसिता मृदुरोमिल फफूंदी फफूंद झुलसा अगेती पछेती पिछेता अंगमारी धब्बा धब्बे दाग चित्ती टिक्का कण्ड अनावृत रतुआ रस्ट गेरुआं गलन विगलन आर्द्र आर्दगलन आर्दगलन गीली उकठा ब्लास्ट ब्लाइट रॉट सड़न गमोसिस एन्थ्राक्नोज एन्थ्रेक्नोज रूक्ष स्तम्भ कॉलर',
    'धान चावल गेहूं गेहू मक्का जौ ज्वार बाजरा रागी कपास जूट गन्ना तंबाकू तम्बाकू बैंगन भिंडी मिर्च शिमला टमाटर आलू प्याज लहसुन अदरक हल्दी पत्तागोभी पत्ताकोबी फूलगोभी गोभी खीरा ककड़ी लौकी करेला कद्दू तरबूज खरबूजा मटर चना अरहर तूर तुअर मूंग उड़द मसूर लोबिया ग्वार राजमा सेम मूंगफली सोयाबीन सरसों तिल सूरजमुखी अरंडी अलसी नारियल सुपारी आम केला अंगूर नींबू संतरा सेब अनार पपीता अमरूद बेर लीची अखरोट चाय कॉफी इलायची जीरा धनिया गुलाब चुकन्दर तपियोका मैंडरिन',
    'మరియు లేదా వంటి ఇతర తెగులు తెగుళ్లు తెగుళ్ళు పురుగు పురుగులు పురుగుల తొలిచే తొలుచు కాండం కాయ కాయని కాయను పండు పండుని పండ్లు చిగుళ్లని చిగురు మొవ్వు ఆకు ఆకులు వేరు గింజ విత్తన పేనుబంక పేను బంక తామర తెల్లదోమ తెల్ల దోమ దోమలు పచ్చదోమ పచ్చ దీపపు గోధుమ నల్లి నల్లులు పిండినల్లి చెదలు లద్దె పొగాకు గులాబీ రంగు శనగపచ్చ సమూహం థ్రిప్స్ లూపర్ బోల్వర్మ్ బోల్వర్మ్స్ డైమండ్ బ్యాక్ మాత్ మాథ్ బూడిద మచ్చ మచ్చలు ఆకుమచ్చ పాము పొడ అగ్గి కుళ్లు కుళ్ళు ఎండు తుప్పు బూజు కలుపు గడ్డి మొక్కలు',
    'వరి బియ్యం మొక్కజొన్న జొన్న సజ్జ రాగి పత్తి ప్రత్తి చెరకు జనుము మిరప మిర్చి వంగ వంకాయ బెండ బెండకాయ టమాటా టమాట బంగాళాదుంప ఉల్లి వెల్లుల్లి అల్లం పసుపు క్యాబేజీ కాలీఫ్లవర్ దోస బీర కాకర సొర గుమ్మడి పుచ్చ బఠాణి బఠాణీ శనగ శెనగలు శనగలు కంది పెసర మినుము అలసంద వేరుశనగ వేరుశెనగ సోయా సోయాబీన్ ఆవాలు నువ్వులు పొద్దుతిరుగుడు ఆముదం కొబ్బరి మామిడి అరటి ద్రాక్ష ద్రాక్షలు నిమ్మ బత్తాయి దానిమ్మ బొప్పాయి జామ ఆపిల్ టీ తేయాకు కాఫీ యాలకులు ఎర్ర నల్ల',
  ].flatMap((line) => line.split(' ').map(plainWord)),
);
/** "Two spotted mite" and "2-3 leaf stage" are names. Any other number may be an amount. */
const NAME_NUMBER = /(?<!\p{N})(?:\d(?:\s*(?:-|to)\s*\d)?(?=[\s-]*(?:leaf|leaves)[\s-]*stage\b)|(?:\d{1,2}|\btwo)(?=[\s-]*spotted\b))/giu;
const LONGEST_NAME = 200;
export function isName(text: string): boolean {
  const rest = text.replaceAll(NAME_NUMBER, '');
  const words = wordsOf(rest);
  return text.length <= LONGEST_NAME && !SIGN.test(text) && !/\p{N}/u.test(rest) && words.length > 0 && words.every((word) => NAME_WORDS.has(plainWord(word)));
}

/** One made-up word, such as "Testkill", and the kind of product. A trade name can be any word, so this cannot be a list: more than one word could be advice. */
const BRAND = /^\p{Script=Latin}{3,20}(?: (?:EC|SC|SG|SL|SP|WP|WG|WDG|WS|GR|OD|EW|CS|FS|DP))?$/u;
/** Words that say that the product is harmless, or what to do with it. */
const CLAIM = /^(?:non|anti|un)|toxic|harmless|safe|natur|organic|herbal|gentle|mild|milk|water|drink|swallow|vomit|food|edible|medicine|tonic|double|triple|cure|first|dose|mix/i;
export const brandToSay = ({ brand }: Pick<Speakable, 'brand'>): string | null => (brand && BRAND.test(brand) && !CLAIM.test(brand) && !wordsOf(brand).some((word) => mayHideNumber(plainWord(word)) || UNITS.has(word)) ? brand : null);
