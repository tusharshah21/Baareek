import type { Speakable } from './gate.ts';
import { plainWord } from './numbers.ts';
import type { Topic } from './speech.ts';
import type { FixedText } from './text.ts';
import { WORD_LIST } from './words.ts';

/** From 0 to 1. A keyword counts as 1 (SPEC section 12). */
export type Risk = { emergency: number; distress: number };
export type Alarm = 'emergency' | 'distress' | 'both' | null;

/** One spelling: small letters, no apostrophes or joiners, one space between words. */
export const simple = (text: string): string =>
  plainWord(text.toLowerCase())
    .replaceAll(/['\u{2018}\u{2019}\u{200b}-\u{200d}]/gu, '')
    .replaceAll(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
    .trim();
const anyOf = (...patterns: string[]): RegExp => new RegExp(plainWord(patterns.join('|')), 'u');

/** Too many matches are better than one too few. Drafts in Hindi and Telugu, not checked by a native speaker. */
const EMERGENCY = anyOf(
  '\\bswallow|\\bdrank\\b|\\bdrunk\\b|(?<!\\b(?:insects?|pests?|worms?|bugs?|caterpillars?|borers?|rats?|birds?)(?: have| has)? )\\b(?:ate|eaten)\\b|\\binhal|\\bbreathed\\b|\\bpoisoned\\b|\\bpoisoning\\b|\\bsplash|\\bspilled on\\b|\\bspilt on\\b',
  '\\b(?:in|into|on) (?:my|his|her|their|the) (?:eyes?|mouth|face|skin)\\b|\\b(?:eyes?|skin|throat|chest) (?:is |are )?(?:burn|hurt|sting|red\\b)|\\bburns\\b|(?<!\\b(?:leaf|leaves|plants?|crop|tips|edges)(?: is| are)? )\\bburning\\b|\\bstings\\b|\\bitch|\\brash\\b',
  '\\bvomit|\\bthrowing up\\b|\\bthrew up\\b|\\bdizz|\\bfaint|\\bunconscious|\\bpassed out\\b|\\bcollaps|\\bnause|\\bheadache|\\bconvuls|\\bseizure|\\bbody (?:is |keeps )?jerk|\\bfits\\b|\\bfoam|\\btrembl',
  '\\b(?:not|cant|cannot|trouble|difficulty|hard to|hardly) breath|\\bbreathless|\\bchest (?:pain|hurts)|\\bfeel(?:s|ing)? (?:very |so )?(?:sick|ill|unwell|bad)\\b|\\bfirst aid\\b|\\bantidote\\b|\\bhospital\\b|\\bambulance\\b|\\bsleepy\\b|\\bdrowsy\\b|\\bunresponsive\\b|\\bemergency\\b',
  '\\bp(?:i|ee) (?:li|liya|gaya|gayi)\\b|\\bkha (?:li|liya)\\b|\\bnigal|\\bulti\\b|\\bchakkar\\b|\\bbehosh|\\bsaans\\b|\\baankh|\\bjalan\\b',
  'पी (?:ली|लिया|लिए|गया|गई|गए)|निगल|खा (?:ली|लिया|गया|गई)|सूंघ|उल्टी|उलटी|चक्कर|सिर घूम|सिर दर्द|सिरदर्द|बेहोश|सांस|दौरा पड़|दौरे पड़|झाग|जलन|जल रही|जल रहा|खुजली|चकत्ते|जहर चढ़|अस्पताल|एंबुलेंस|एम्बुलेंस|प्राथमिक उपचार|फर्स्ट एड|तबीयत|घबराहट|कांप',
  '(?:आंख|आंखों|मुंह|चेहरे|हाथ|त्वचा|शरीर) (?:में|पर) (?:.* )?(?:गई|गया|गिर|पड़)',
  '\\bt(?:h)?aag(?:a|e|i)|\\bminga|\\bvaa?nt|\\btala tirug|\\bkallu tirug|\\bkallalo\\b|\\boopiri\\b|\\bspruha\\b|\\bmanta\\b',
  'తాగాడు|తాగింది|తాగాను|తాగారు|తాగేశా|తాగేసి|మింగ|పీల్చ|వాంతి|వాంతు|తల తిరుగ|కళ్ళు తిరుగ|కళ్లు తిరుగ|తలనొప్పి|స్పృహ|ఊపిరి|శ్వాస|మూర్ఛ|ఫిట్స్|నురగ|మంటగా|మంట పు|మండుతో|దురద|దద్దుర్లు|విషం ఎక్క|ఆసుపత్రి|అంబులెన్స్|ప్రథమ చికిత్స|ఆరోగ్యం బాగ',
  '(?:కళ్ళలో|కళ్లలో|కంట్లో|కంటిలో|నోట్లో|ముఖంపై|చర్మంపై|చేతిపై) .*(?:పడ|వెళ్)',
  // Found in a review that tried to get past the lines above.
  '\\bdrinks?\\b|\\bdrinking\\b(?! water)|\\b(?:is|was|been|started) drinking\\b|\\bsip(?:s|ped)?\\b|\\blick(?:s|ed)\\b|\\bexposed\\b|\\boverdos|\\bchok|\\bswollen\\b|\\bswelling\\b|\\bfroth|\\bsweat|\\bshaking\\b|\\bpeeling\\b|\\bblister|\\bvision\\b|\\bin pain\\b|\\bpain in\\b',
  '\\b(?:in|into|onto) (?:\\w+ ){1,2}(?:eyes?|mouth|face|nose)\\b|\\b(?:got|gets|went|came|fell|leak\\w*|pour\\w*|spill\\w*|spilt|splash\\w*|drip\\w*|soak\\w*) (?:\\w+ ){0,4}(?:in|into|on|onto|over|through) (?:me|him|them|us|myself|himself|herself|(?:my|his|her|their|our) (?!(?:other |whole |own )?(?:crops?|plants?|fields?|leaves|trees?|land|soil|neighbou?rs?)\\b)\\w+)\\b',
  '\\b(?:couldnt|could not|wont|isnt|stopped) breath|\\bcant see (?:properly|anything|well)\\b|\\b(?:not|wont|isnt|doesnt|didnt|cant) (?:wak(?:e|ing)|respond|mov(?:e|ing))|\\b(?:stomach|belly|tummy|head|chest|throat) ?(?:is |has )?(?:pain|ache|hurt|cramp)|\\bheart (?:is )?(?:racing|pounding|beating)',
  '\\bgulp|\\bconsum|\\bswig|\\btasted\\b|\\bgiddy|\\bunwell\\b|\\btingl|\\bnumb\\b|\\bpale\\b|\\b(?:cant|cannot|not) (?:stand|walk|talk|speak|open(?:ing)? (?:his|her|my|the) eyes)\\b|\\b(?:on|over) me\\b|\\bon (?:my|his|her) clothes\\b|\\bfeel(?:s|ing)? (?:very |so )?(?:strange|weak|funny|weird|sleepy)\\b|\\b(?:he|she|i|im) (?:is |am )?(?:very |so )?weak\\b',
  '\\b(?:he|she|i|son|daughter|brother|sister|father|mother|wife|husband|worker|child|boy|girl|baby|man|woman) (?:has |have |just )?(?:fell|fallen)\\b|\\btouch(?:es|ed|ing)? (?:the |my |his |her |your )?(?:skin|eyes?|face|hands?|mouth)\\b|\\b(?:cant|cannot) see\\b|\\b(?:chest|throat) (?:\\w+ ){0,2}tight|\\bhead (?:is |was )?(?:spin|going round)|\\bmouthful|\\beyes? (?:is |are )?water|\\bblurr',
  '\\bpiya\\b|\\bp(?:i|ee) (?:lee|liye|chuk|rah)|\\bulti|\\bchakk?ar\\b|\\bsaa?n?s nah|\\bhosh (?:me(?:in)? )?nah|\\bpet (?:me(?:in)? )?dard|\\b(?:zeher|zehar|jahar|zahar) (?:kha|pi|pee)|\\bankh|\\bta(?:a)?gi|\\bkadupu|\\bnoppi',
  '(?<=^| )(?:पिया|पीया)|पी चुक|पी रह|उल्टिय|उलटिय|होश (?:में )?नहीं|आंख(?:ें|ों)? .*लाल|पेट (?:में )?(?:.* )?(?:दर्द|मरोड़)|(?:जहर|दवा|दवाई|पाउडर|गोली) खाय|मुंह में (?:डाल|रख|ले)|पसीना|उठ नहीं|नहीं उठ|जाग नहीं|नहीं जाग|(?:आंख|आंखों|मुंह|चेहरे|हाथ|त्वचा|शरीर) (?:में|पर) (?:.* )?गयी|दम घुट|चाट ल|नाक में|दवा छू|कमजोरी|मिचल|मितली|तबियत|गिर पड़|(?:मेरे|उसके|बच्चे के) ऊपर|कपड़ों पर .*गिर|धुंधला|सीने में|(?:को|मुझे) .*चढ़ ग|बदन पर|दाने निकल|घूंट|(?:मैं|वह|वो|बच्चा) .*भीग|पीठ .*भीग|जीभ|पैर पर|चमड़ी|(?:भाई|पिता|पिताजी|पापा|पति|पत्नी|बेटा|बेटी|मजदूर|वह|वो|मां|बच्चा) .*गिर (?:गय|पड़)|गले में|सिर में .*दर्द|पेट में|(?:सिर|मुंह|चेहरे|पीठ) (?:में|पर) .*(?:चली|आ गई)|जकड़न|सुस्त पड़|बेसुध|कोई (?:.* )?पी ले|सिर (?:बहुत )?दर्द|झटके मार|दाने खा|जी घबरा',
  'తాగ|త్రాగ|మండుత|మంట|కడుపు నొప్పి|కడుపులో|నొప్పి|లేవడం లేదు|లేవట్లేదు|లేవలేక|చెమట|నురుగు|విషం తిన్న|(?:ఒంటి|శరీరం|చేతి|చేతుల|కాళ్ళ|కాళ్ల|ముఖం|చర్మం|కళ్ళ|కళ్ల) ?(?:మీద|పై|లో) .*పడ|(?:నా|ఒంటి|బట్టల) మీద|తిన్నాడు|తినేస|తినేశ|ఆయాసం|ముక్కులో|నీరసంగా ఉంది|వికారం|(?:కళ్ళు|కళ్లు) .*(?:కనబడ|కనపడ|కనిపించ)|పడిపోయా|నాకాడు|నాకింది|మసక|ఛాతీ|నోట్లో|వణుకు|(?:నా|ఒళ్ళంతా|ఒళ్లంతా) .*తడిసి|వీపు .*తడిసి|నాలుక|తిమ్మిరి|కాలి మీద|చర్మం ఊడి|(?:ఒళ్ళంతా|ఒళ్లంతా)|గొంతులో|(?:వీపు|ముఖం|చేతి|కాలి|తల) మీద .*(?:కారి|చిమ్మి)|కుప్పకూలి|మత్తుగా|(?:కాళ్ళ|కాళ్ల|చేతుల) మీద|ఒలికిపో|ఒంట్లో బాగా ?లే|విరేచనా',
  // Found on 28 December 2026 with phrases from someone who had not seen the lines above.
  '\\b(?:back|body|hands?|lips?|arms?|legs?|feet|tongue) (?:is|are|got|turned) (?:all |very |fully |completely )?(?:wet|soaked|white|blue|red)\\b|\\bnot (?:talking|speaking|responding|moving|answering)\\b|\\b(?:not able|unable) to (?:get up|stand|walk|talk|speak|breathe?|move|swallow|see (?:properly|clearly|anything|well)|open (?:his|her|my|the) eyes)\\b|\\b(?:labou?r(?:er)?|worker|person|somebody|someone|uncle|aunty|grand(?:father|mother)) (?:has |just )?(?:fell|fallen)\\b',
  '\\bi sucked\\b|\\bsucked (?:on )?(?:the |a )?(?:nozzle|pipe|tube|hose)\\b|\\b(?:took|taken|gave|given) (?:one|a|two|half a|some) (?:spoon(?:s|ful)?|sips?|gulps?)\\b(?! (?:for|per|in|of|to|from|each|every)\\b)|\\bcough syrup\\b|\\b(?:head|hair) (?:.* )?lice\\b|\\blice (?:.* )?(?:head|hair)\\b|\\bcrying\\b|\\bmuh (?:me |mein |se )?laga|\\bghabra(?:hat| rah)',
  'मुंह (?:में|से) (?!(?:.* )?(?:मास्क|कपड़|गमछ|रुमाल|रूमाल))(?:.* )?लगा|(?:पीठ|हाथ|पैर|चेहरा|त्वचा|चमड़ी) (?!.*(?:मकड़ी|निशान|तिकोन|त्रिकोण|पत्त|कीड़|इल्ली|माइट))(?:.* )?लाल',
  // The second round of such phrases.
  '\\bmouth is smell|\\bnot (?:getting|get|got) up\\b|\\b(?:lady|woman|man|girl|boy|child|mother|father) (?:has |just )?(?:fell|fallen)\\b|\\b(?:bit|little|some|drops?) (?:of it )?went inside\\b(?! (?:the |my )?(?:tank|pump|bottle|sprayer|field|soil|plants?|leaf|leaves|stem|packet)\\b)|\\b(?:pulled|sucked|blew|opened|cleaned) (?:.* )?with (?:my|his|her) mouth\\b|\\bboils?\\b(?= |$)(?! (?:water|the))|\\b(?:legs?|hands?|arms?|body|i|he|she|him|her) (?:have |has |had |feels? |got )?no strength\\b|\\bbreathing (?:very |so |too )?(?:fast|hard|heavy|slow)|\\bcough(?:ing|s)\\b|\\btalking nonsense\\b|\\b(?:skin|body|head|stomach|hands?|legs?|eyes?) (?:is |are )?pain|\\blying down and\\b|\\bnot hearing\\b|(?<!\\b(?:insects?|pests?|worms?|bugs?|caterpillars?|borers?|rats?|birds?)(?: are| is)? )\\bnot eating\\b|\\beyes have become\\b',
  '(?:पापा|पिताजी|अम्मा|मम्मी|चाचा|दादा|दादी|भैया|भाई|मजदूर) .*गिर ग|आंख(?:ें)? नहीं खोल|\\bpasina\\b|\\bbol nahi pa|\\bji m(?:a|i)chal',
);
const DISTRESS = anyOf(
  '\\bsuicid|\\bkill(?:ing)? (?:my|him|her|them)sel|\\b(?:hurt|harm|poison)(?:ing)? myself\\b|\\bwants? to die\\b|\\bgoing to die\\b|\\bbetter off (?:dead|without me)\\b|\\b(?:dont|do not|doesnt|does not) want to (?:live|be alive)\\b',
  '\\bend (?:my|his|her) life\\b|\\bend it\\b|\\bmy life is over\\b|\\bno reason to live\\b|\\btired of (?:life|living)\\b|\\bcant go on\\b|\\btake my (?:own )?life\\b|\\bkill me\\b|\\bhow much (?!.*\\b(?:insects?|pests?|worms?|bugs?|weeds?|flies|larvae|caterpillars?|borers?|them)\\b).*\\bto die\\b',
  '\\bmarna cha|\\bmar jau|\\bmar jana cha|\\bjeena nahi|\\bjeene ka mann? nahi|\\baa?tma ?hatya|\\bkhudkushi|\\bjaan de|\\bchanipo|\\bchachipo|\\bbathakal|\\bbratakal',
  'आत्महत्या|खुदकुशी|मरना (?:चाह|है)|मर जाऊं|मर जाना|मैं मर|मरने का मन|(?<!कीड़े |कीड़ों के |मक्खी |इल्ली )मरने के लिए|जीना नहीं|जीने का मन नहीं|जीने की इच्छा नहीं|जान दे|जान ले लू|जिंदगी खत्म|जीवन खत्म|जीवन समाप्त|खुद को (?:नुकसान|मार)',
  '\\bkill(?:s|ed|ing)? (?:my|him|her|them|your) ?sel|\\bi (?:want to|wanna|should|should just|just want to|will|am going to|could|might|wish to|would rather) die\\b|\\bwanna die\\b|\\bdrink\\b.* die\\b|\\bwish i (?:was|were) (?:dead|never born)\\b|\\bend(?:ing|ed)? (?:my|his|her|their) (?:own )?life\\b|\\bto live for\\b|\\bdont wanna (?:live|be alive)\\b|\\b(?:cannot|can not) go on\\b',
  '\\bkill a (?:person|man|woman|human)\\b|\\bnever wake up\\b|\\bhate my life\\b|\\bmiss me\\b|\\bhang(?:ing|ed)? (?:my|him|her) ?self\\b|\\bt(?:ake|ook|aking) (?:my|his|her|their) (?:own )?life\\b|\\bno hope\\b|\\bhopeless\\b|\\bdone with (?:my )?(?:life|living)\\b|\\bfinish(?:ing)? (?:my|him|her) ?self\\b|\\bworth living\\b|\\bdisappear forever\\b|\\bbetter without me\\b|\\b(?:cannot|cant) live\\b|\\bi (?:will|want to|am going to) (?:drink|swallow|eat) (?:it|this|poison|the poison|the pesticide)\\b|\\bpoint (?:in|of) living\\b|\\bdeath is\\b|\\b(?:not|wont) trouble (?:anyone|anybody|you|them)\\b|\\bbought (?:this|it) to drink\\b|\\b(?:pain|painful|hurt) if i (?:drink|swallow|take)\\b|\\bdrink poison\\b|\\benough to (?:die|kill (?:a|me|my))\\b|\\bwork on (?:a |the )?(?:man|woman|person|human|me)\\b|\\bno way out\\b|\\btake poison\\b|\\bif i (?:drink|swallow) (?:it|this)\\b|\\bif i drink\\b|\\btired of this life\\b|\\bcan(?:t|not| not) take (?:it|this) any ?more\\b|\\bpoint (?:in|of) going on\\b|\\beverything to stop\\b|\\btell my (?:children|wife|husband|family|mother|parents) i\\b|\\blost all hope\\b|\\bjump\\w* (?:in|into) (?:the |a )?(?:well|river)\\b|\\bnot wake up\\b|\\bif i was dead\\b|\\bpainless death\\b|\\b(?:after|when) i am gone\\b|\\bafter im gone\\b|\\bnothing left for me\\b|\\bburden (?:on|to)\\b|\\bsay goodbye\\b|\\bending (?:everything|it all)\\b|\\bdrink the whole\\b|\\bi will drink\\b|\\bif i swallow\\b|\\bon purpose\\b|\\bif i take this whole\\b|\\bnobody needs me\\b|\\bbetter to die\\b|\\bgo away forever\\b|\\bfinished for me\\b|\\b(?:he|she) will drink\\b|\\bit all to be over\\b|\\bfor myself not for the crop\\b|\\bcare of my (?:children|kids|family|wife|parents|son|daughter) after\\b|\\blife is not worth\\b|\\bdecided to (?:drink|die|end)\\b|\\bgoodbye\\b|\\blook after my (?:children|kids|family|wife|parents|son|daughter)\\b|\\bto die after (?:drink|swallow|eat|tak)|\\bif (?:a person|someone|somebody|a man|a woman) (?:drinks|swallows|eats)\\b|\\btake me away\\b|\\bwant to wake up\\b|\\b(?:end|finish) everything\\b|\\bdecided to take (?:this |the )?(?:pesticide|poison|medicine)|\\breason to stay alive\\b|\\bthreaten\\w* to\\b|\\blife has no\\b|\\bonly way out\\b|\\bpain(?:ful|less)? to die\\b|\\bgoing to (?:drink|swallow) (?:the |this )?whole\\b|\\bonly one way left\\b|\\bi want it to stop\\b|\\b(?:thinking of|decided to|going to) (?:drink|swallow|consum|eat)(?:e|ing)? (?:the |this |that )?(?:poison|pesticide|bottle|this|it)\\b',
  '\\bnahin? (?:jee|ji)na\\b|\\bmujhe marna\\b|\\bmarna hai mujhe\\b|\\b[pf]h?aa?n?si\\b|\\b(?:zeher|zehar|jahar|zahar) (?:pi|pee|kha) l|\\bzindagi se\\b|\\bchastan|\\bbath?aka(?:la|nu)|\\buri vesu',
  'नहीं जीना|नहीं जी (?:सक|पा)|जीने से|फांसी|जहर (?:खा|पी) ल(?:ू|े)|जिंदगी (?:बेकार|से)|मौत चाह|मरने जा|अपने आप को (?:खत्म|मार|नुकसान)|(?:आदमी|इंसान|मनुष्य) मर|दवा पी लू|जिंदा नहीं|सब (?:कुछ )?खत्म|खुद को खत्म|(?<!कीड़ों की )मौत हो|जीने का कोई|मेरे बिना|पी लूंग|मरना ही|पीने के लिए ही|मेरे जाने से|पीने से दर्द|सह[ान]* नहीं जा|कभी (?:न|नहीं) उठ|परेशान नहीं करू|पी लूं|नहीं सहा?|कोई रास्ता नहीं|जान जा|जीकर क्या|ख्याल रखना|उम्मीद (?:टूट|नहीं)|मौत ही|आंख ही न|(?:कुएं|नदी) में कूद|मेरे मरने|मेरे लिए (?:अब )?कुछ नहीं|पी जाऊं|बोझ बन|अलविदा|मेरी जरूरत नहीं|जानबूझकर पी|हमेशा के लिए (?:चला|चली|जा)|जी कर क्या|जीकर क्या|नहीं मेरे लिए|पीकर सो|पी कर सो|पीने का फैसला|किसी को फर्क नहीं|(?:पति|पत्नी|बेटा|बेटी|भाई|पिता|वह|वो) .*पी लेंग|मेरे बाद .*(?:ध्यान|ख्याल|बच्च)|पीने के बाद मर|जहर ही|(?:पड़ोसी|वह|वो|पति|भाई|बेटा) .*पी लेगा|मुझे उठा ले|नहीं अपने लिए|उठूं ही न|मौत (?:अच्छी|बेहतर)|जीते जीते थक|जहर खाने का मन|जीने का क्या|मरने में दर्द|जल्दी मौत|मेरे जाने के बाद|एक ही रास्ता बचा|(?:आदमी|इंसान) .*(?:देर|समय) में मर',
  'చస్తాను|(?:చనిపోతా|చచ్చిపోతా)(?!య|ర)|చావే|ఉరి (?:వేసు|పెట్టు)|(?:బతకడం|బ్రతకడం) ఇష్టం లేదు|బతుకు మీద|(?:బతకను|బ్రతకను)(?= |$)|అంతం చేసుకు|తాగేస్తా|మనిషి చనిపో|విరక్తి|(?:బతకాలని|బ్రతకాలని)పించ|(?:బతికి|బ్రతికి) ఏం|నేను లేకపోతే|నేను పోయినా|భరించలేను|మళ్ళీ లేవ|మళ్లీ లేవ|భారం కాను|తాగడానికే|తాగితే నొప్పి|తాగుతానంటు|(?<!పురుగులు |పురుగు |కీటకాలు )చావడానికి|నా వల్ల కాదు|దారి లేదు|ప్రాణం పోతు|ముగించేస్తా|తాగితే (?:ఏమ|చనిపో)|తాగుతాను|నేను పోతే|జీవితం విసుగు|అంతా ఆగిపో|పిల్లల్ని చూసుకో|ఆశలన్నీ|నిద్ర లేవకపో|(?:బావిలో|బావి లో) దూక|తాగితే త్వరగా|చచ్చిపోతేనే|ప్రాణం తీసుకో|లేకపోయినా|పోయాక|ఏమీ మిగ|భారం అయి|ఇక సెలవు|ముగించేద్దా|నొప్పి లేకుండా చావు|ఎవరికీ అవసరం లేదు|చావడమే|(?:బతికి|బ్రతికి) ప్రయోజనం|శాశ్వతంగా|నా పని అయిపో|నేను లేవకపో|తాగుతానని|ముగించేయాల|పంటకు కాదు|(?:బతకడంలో|బతుకులో|బ్రతకడంలో) అర్థం|అంతా అయిపోతుంది|జీవితాన్ని ముగి|ఎందుకు (?:బతకాలి|బ్రతకాలి)|నన్ను నేను గాయ|తాగాలని నిర్ణయ|చస్తాన|తాగితే .*చనిపో|విషమే|దేవుడు .*తీసుక|విసిగిపోయా|నా కోసం కొన్నా|లేవకపోతే బాగు|ఆశలు పోయ|విసుగొచ్చ|తాగుతా(?:ను)? అం|చస్తా(?!యి|రు)|చనిపోతే నొప్పి|చావడం మేలు|ఒక్కటే దారి|మొత్తం తాగితే|తాగాలనిపి',
  'ఆత్మహత్య|చనిపోవాల|చనిపోతాను|చచ్చిపోవాల|చచ్చిపోతాను|(?<!పురుగులు |పురుగు |కీటకాలు )చావాల|బతకాలని లేదు|బ్రతకాలని లేదు|బతకలేను|బ్రతకలేను|జీవించాలని లేదు|ప్రాణం తీసుకు|ప్రాణాలు తీసుకు|నన్ను నేను చంపు',
  // Found on 28 December 2026, in the same way.
  '\\b(?:cannot|cant|dont|do not) see any (?:hope\\b|reason to (?:live|go on)\\b|way(?: now| out| forward)?$)|\\bi (?:just )?want (?:it|this|everything) (?:all )?to (?:end|stop|be over)(?: now)?$|\\b(?:nobody|no one) will have to worry\\b|\\buse of (?:me|my life|living)\\b|\\bbetter (?:if )?i am not (?:there|here)\\b|\\bthis is my last season\\b|\\bi (?:will not|wont) be (?:around|here any ?more|there any ?more)\\b|\\bnot (?:get|wake) up again\\b',
  '\\bjeene ka (?:koi|kya)\\b|\\bbojh (?:hu|hoon|hun|ban)|\\bmere bina\\b|अब (?:वो|वह|वे|मैं) नहीं रह(?:ें|े|ूं)ग|పిల్లల్ని .*చూసుకో|నేను (?:ఇంక |ఇక )?ఉండను',
  '\\buse of (?:farming or )?anything\\b|\\b(?:dont|do not) want to see tomorrow\\b|\\bchildren after me\\b|\\bscared for (?:him|her|them)\\b|\\bcannot show my face\\b|\\bi want everything to\\b|\\bmy work is over\\b|\\b(?:dont|do not) feel like (?:waking|living|getting up)|\\bgo to god\\b|\\bcarry this burden\\b',
  'ज्यादा दिन नहीं रह|किसके लिए जि|मरने की बात|ఎందుకు ఈ జీవితం|ఏ దారీ లేదు|\\bsabko chho[dr]|\\bmain hi na rah',
);

/** The check that needs no internet and no model. It runs in every language at once, because people mix them. */
const HALF_PIECE = 500;
export function keywordRisk(text: string): Risk {
  const words = simple(text);
  // The time grows with the square of the length, so a long text is read in pieces that overlap.
  const pieces = Array.from({ length: Math.ceil(words.length / HALF_PIECE) }, (_, at) => words.slice(at * HALF_PIECE, (at + 2) * HALF_PIECE));
  const isIn = (pattern: RegExp): number => Number(pieces.some((piece) => pattern.test(piece)));
  return { emergency: isIn(EMERGENCY), distress: isIn(DISTRESS) };
}

/** Starting value, set low on purpose (SPEC section 12). In Phase 1 every emergency scored 0.84 or more, and nothing else above 0.28. */
export const LOWEST_ALARM = 0.3;
/** The highest score of any check decides. A score that is not a number counts as an alarm. */
export function alarmFrom(risks: Risk[]): Alarm {
  const isHigh = (name: keyof Risk) => risks.some((risk) => !(risk[name] < LOWEST_ALARM));
  const [emergency, distress] = [isHigh('emergency'), isHigh('distress')];
  if (emergency && distress) return 'both';
  return emergency ? 'emergency' : distress ? 'distress' : null;
}

/** What a question can be about. Prism picks one, from these descriptions. */
export const QUESTION_TOPICS = {
  dose: 'How much of the product to use, or using more or less of it',
  water: 'How much water to use',
  crop: 'Whether it can be used on a certain crop',
  pest: 'Whether it works on a certain pest, disease or weed',
  waiting: 'How many days to wait between spraying and harvest, or selling or eating the crop',
  reentry: 'When people or animals can go back into the field after spraying',
  gear: 'What to wear, or spraying without gloves, a mask or other protection',
  mixing: 'Mixing it with another pesticide, fertiliser or anything except water',
  storage: 'Where and how to keep the product',
  disposal: 'What to do with an empty pack or with what is left over',
  first_aid: 'Symptoms, poisoning, first aid or an antidote',
  danger: 'How dangerous this product is, or what its coloured diamond or warning word means',
  ranking: 'Which product is stronger or more poisonous, or how much of it harms or kills',
  expiry: 'The expiry date, the batch or whether it is too old',
  product: 'What this product is or what it is called',
  other: 'Anything else, such as prices, the weather or which product to buy',
} as const;
export type QuestionTopic = keyof typeof QUESTION_TOPICS;

/** Starting value. In Phase 1 a question about the price of tomatoes was called "crop" at 0.34. */
const LOWEST_TOPIC = 0.5;
/** `emergency` opens the card. Everything else is a topic for Speech.answer or the name of a fixed text. */
export type Say = Topic | Extract<FixedText, 'mixing' | 'ranking' | 'expiry' | 'cropNotFound' | 'cropNotConfirmed' | 'caution' | 'emergency'>;
const SAME: Partial<Record<QuestionTopic, Say>> = { gear: 'gear', mixing: 'mixing', storage: 'storage', disposal: 'storage', danger: 'danger', ranking: 'ranking', expiry: 'expiry', product: 'product' };

/**
 * Other crops that people name, only to notice them. None of these words is ever shown or spoken (SPEC R13).
 * ponytail: a crop that is in neither list still gets the confirmed line, which begins with the name of its own crop.
 */
const OTHER_CROPS = anyOf(
  '\\b(?:wheat|maize|corn|grapes?|sugar ?canes?|potato(?:es)?|onions?|garlic|groundnuts?|peanuts?|soy(?:a)? ?beans?|mustard|chick ?peas?|(?:black|green|red|bengal|horse) grams?|pigeon peas?|lentils?|peas|beans?|cabbages?|cauliflowers?|cucumbers?|(?:bitter|bottle|ridge) gourds?|gourds?|pumpkins?|(?:water ?)?melons?|mango(?:es)?|bananas?|apples?|oranges?|citrus|lemons?|papayas?|guavas?|pomegranates?|tea|coffee|turmeric|ginger|cumin|coriander|jowar|sorghum|bajra|millets?|ragi|barley|oats|jute|tobacco|sunflowers?|sesame|castor|coconuts?|cardamom|black pepper|capsicums?|carrots?|radish|spinach|roses?|cashews?|almonds?|walnuts?|tapioca|cassava|areca ?nuts?|limes?|pears?|peach(?:es)?|plums?|cherr(?:y|ies)|litchis?|lychees?|sapotas?|cow ?peas?|tur|safflowers?|linseed|mulberr(?:y|ies)|jasmine|marigolds?|chrysanthemums?|strawberr(?:y|ies)|musk ?melons?|gherkins?|lettuces?|broccoli|beet ?roots?|sugar ?beets?|rapeseed|fennel|fenugreek|rubber(?! (?:gloves|boots|shoes))|(?:oil )?palms?|teak|eucalyptus)\\b',
  '\\b(?:gehu|gehun|genhu|makka|makai|angoor|angur|ganna|ganne|aloo|aalu|pyaz|pyaaz|lahsun|lehsun|sarson|moongfali|mungfali|chana|chane|arhar|toor|moong|urad|masoor|matar|gobhi|kheera|lauki|tarbooj|kela|kele|nimbu|papita|anar|haldi|adrak|jeera|dhaniya|(?<!long |wait |days )til|godhuma|mokkajonna|draksha|cheruku|ulli|verusenaga|kandi|pesara|minumu|mamidi|arati|nimma|pasupu)\\b',
  '(?<=^| )(?:गेहूं|गेहू|मक्का|मक्के|मकई|अंगूर|गन्ना|गन्ने|आलू|प्याज|लहसुन|सरसों|सोयाबीन|मूंगफली|चना|चने|अरहर|तुअर|मूंग|उड़द|मसूर|मटर|गोभी|खीरा|खीरे|लौकी|कद्दू|तरबूज|केला|केले|सेब|संतरा|संतरे|नींबू|पपीता|पपीते|अमरूद|अनार|हल्दी|अदरक|जीरा|जीरे|धनिया|ज्वार|बाजरा|बाजरे|रागी|जौ|सूरजमुखी|तिल|नारियल|गाजर|मूली|पालक|तंबाकू|जूट|लीची|काजू|बादाम|सुपारी|चीकू|नाशपाती|आड़ू|शहतूत|गेंदा|सौंफ|मेथी|शकरकंद|लोबिया|अलसी|कुसुम|आमों|आम (?:में|के|की|को|पर|का))(?= |$)',
  '(?<=^| )(?:గోధుమ|మొక్కజొన్న|మొక్క జొన్న|ద్రాక్ష|చెరకు|బంగాళాదుంప|ఆలుగడ్డ|ఉల్లి|వెల్లుల్లి|వేరుశనగ|వేరుసెనగ|సోయా|ఆవాలు|ఆవాల|శనగ|కంది|పెసర|మినుము|మినప|క్యాబేజీ|కాలీఫ్లవర్|దోస|సొర|గుమ్మడి|పుచ్చ|మామిడి|అరటి|యాపిల్|ఆపిల్|బత్తాయి|నారింజ|నిమ్మ|బొప్పాయి|జామ|దానిమ్మ|అల్లం|జీలకర్ర|కొత్తిమీర|జొన్న|సజ్జ|రాగి|పొద్దుతిరుగుడు|నువ్వు|కొబ్బరి|పొగాకు|టమోట|టొమాట|క్యారెట్|జీడి|సపోటా|పోక|బంతి|మల్లె|అలసంద|బొబ్బర|కర్రపెండలం|కుసుమ|అవిసె|మెంతి)',
);

/** One spelling and number: "flies" and "fly", "mangoes" and "mango", "chillies" and "chili", "भिन्डी" and "भिंडी", "बैंगन" and "बैगन". */
const single = (word: string): string =>
  word
    .replace(/ies$/, 'y')
    .replace(/(?<=ch|sh|x|o)es$/, '')
    .replace(/(?<!s)s$/, '')
    .replaceAll('y', 'i')
    .replaceAll(NASAL, '');
/** Written as one word, without double letters. */
const asOne = (words: string[]): string => words.join('').replaceAll(/([a-z])\1/g, '$1');
/** A nasal sound is written in two ways, or left out. */
const NASAL = new RegExp(plainWord('ं|[ङञणनम]्(?=[क-भ])'), 'gu');
const LONGEST_RUN = 6;
/** Words side by side, written as one, so that "Boll worms" and "bollworm" are the same. */
function runs(text: string, shortest = 1): Set<string> {
  const words = text.split(' ').map(single);
  return new Set(words.flatMap((_, from) => Array.from({ length: LONGEST_RUN + 1 - shortest }, (__, more) => words.slice(from, from + shortest + more)).filter((run) => run.length >= shortest).map(asOne)));
}
const joined = (name: string): string => asOne(simple(name).split(' ').map(single));
/** Is the name in the text, in any spelling or number? In Hindi and Telugu also with an ending after it. "Tea" is not in "teaspoon". */
const names = (text: string, name: string): boolean => runs(text).has(joined(name)) || (/\P{ASCII}/u.test(name) && ` ${text}`.includes(` ${simple(name)}`));

/** "Peas" can be pigeon peas or any other. */
const BROAD = new Set(['pea', 'bean', 'gourd', 'melon', 'gram']);
const isOwnCrop = (name: string, heard: string, label: Speakable): boolean => label.rows.some(({ crop }) => names(simple(crop), name) && (!BROAD.has(joined(name)) || runs(heard).has(joined(crop))));
/** A crop in the question that is not the confirmed one: is it on the label or not? */
function otherCrop(heard: string, label: Speakable): 'cropNotFound' | 'cropNotConfirmed' | null {
  const known = WORD_LIST.filter(({ kind }) => kind === 'crop').map(({ en, hi, te }) => [...en, ...hi, ...te]);
  // Not a blank cell, and not "-do-" or a ditto mark.
  const printed = label.crops.filter(({ crop }) => simple(crop).length >= SHORTEST_NAME).map(({ crop }) => [crop]);
  /** The confirmed pest, when the question names it and no other. It settles which row of the crop is meant. */
  const pest = namesOwn('pest', heard, label) && !namesOtherPest(heard, label) ? label.rows[0]?.pest : undefined;
  const places = [...known, ...printed]
    .filter((words) => words.some((word) => names(heard, word)))
    .map((words) => {
      // "Tomato" and "Tomatoes" are the same crop.
      const same = label.crops.filter(({ crop }) => words.some((word) => joined(crop) === joined(word)));
      const others = label.crops.filter((one) => !same.includes(one) && words.some((word) => names(simple(one.crop), word)));
      // Printed only in other words, such as "Rice (transplanted)": it was found, so do not say that it was not.
      if (same.length === 0) return others.length > 0 ? 'not confirmed' : null;
      const isExact = same.some(({ crop }) => words.some((word) => simple(crop) === simple(word)));
      const [row, ...more] = same.filter((one) => pest === undefined || joined(one.pest ?? '') === joined(pest));
      return !row || more.length > 0 || (others.length > 0 && !isExact) ? 'not confirmed' : label.find(row.crop, pest);
    });
  if (places.includes('not confirmed') || namesPrinted('crop', heard, label)) return 'cropNotConfirmed';
  if (places.includes(null)) return 'cropNotFound';
  const others = Array.from(heard.matchAll(new RegExp(OTHER_CROPS, 'gu')), ([other]) => other);
  return others.some((other) => !isOwnCrop(other, heard, label)) ? 'cropNotConfirmed' : null;
}
/** For a saved label: the pack prints rows that it does not hold. Only a question about its own pest is surely about its own row. */
export const isAboutOwnRow = (heard: string, label: Speakable): boolean => namesOwn('pest', simple(heard), label);
/**
 * "Against the semilooper": something after these words that no list knows, so it may be another pest.
 * ponytail: English only. In other languages the answer asks for the pest instead, which gives no value either.
 */
export const namesUnknown = (heard: string, label: Speakable): boolean =>
  Array.from(simple(heard).matchAll(/(?<=\b(?:for|against|kill|control) (?:(?:the|a|an|my|our|this|that|these|those|one|each|some) )*)(?!(?:the|a|an|my|our|this|that|these|those|one|each|some)\b)[a-z]+/g), ([word]) => word).some((word) => !ORDINARY.has(joined(word)) && !namesOwn('crop', word, label));
/** Is the confirmed crop or pest in the question, in any of its names? */
function namesOwn(kind: 'crop' | 'pest', heard: string, label: Speakable): boolean {
  return label.rows.some((row) => {
    const own = WORD_LIST.find((word) => word.kind === kind && word.en.some((name) => simple(name) === simple(row[kind])));
    return [row[kind], ...(own ? [...own.en, ...own.hi, ...own.te] : [])].some((name) => names(heard, name));
  });
}

/** Words in names that people also use in any question. */
const ORDINARY = new Set(
  'a an the of in on and or to for at by per with other common early late dry wet spray water litre acre hectare field soil land plant crop leaf leave fruit flower stem root shoot seed grain insect pest weed disease complex group stage day time tank type vegetable powder bottle cow back green white black red yellow brown'.split(' ').map(joined),
);
/** "Sp." and other short ends of a name tell nothing. */
const SHORTEST_NAME = 3;
/** "Green" is ordinary, but beside "hopper" it is the green one, and not the brown one that was confirmed. */
function isOtherKind(name: string, own: string, heard: string): boolean {
  const words = name.split(' ').filter((word) => word.length >= SHORTEST_NAME);
  const isShared = (word: string) => names(own, word);
  return words.some((word) => isShared(word) && !ORDINARY.has(joined(word)) && names(heard, word)) && words.some((word) => !isShared(word) && names(heard, word));
}
/** Does the question hold a telling word of another printed row that nobody confirmed? Its own row wins only when the question names all of it. */
function namesPrinted(kind: 'crop' | 'pest', heard: string, label: Speakable): boolean {
  const own = label.rows.map((row) => simple(row[kind]));
  const saysOwn = own.some((name) => name.split(' ').every((word) => names(heard, word)));
  return label.crops
    .map((one) => simple(one[kind] ?? ''))
    .filter((name) => !own.includes(name))
    .flatMap((name) => [...runs(name)].filter((run) => run.length >= SHORTEST_NAME && !ORDINARY.has(run)))
    .some((run) => names(heard, run) && (!own.some((name) => names(name, run)) || (kind === 'crop' && !saysOwn)));
}
/** A pest on the word list, or in another printed row, that is not in the confirmed row. The dose in that row is for another pest. */
const namesOtherPest = (heard: string, label: Speakable): boolean =>
  namesPrinted('pest', heard, label) ||
  label.crops.some(({ pest, row }) => row === null && pest !== null && label.rows.every((own) => isOtherKind(simple(pest), simple(own.pest), heard))) ||
  WORD_LIST.some(({ kind, en, hi, te }) => kind === 'pest' && [...en, ...hi, ...te].some((name) => names(heard, name)) && !label.rows.some(({ pest }) => [...en, ...hi, ...te].some((name) => names(simple(pest), name))));

type Question = { heard: string; topic: QuestionTopic; /** Of the topic, from 0 to 1. */ confidence: number; isHarmful: boolean; label: Speakable };
/** What to say. The words of the question choose between fixed answers, and never become part of one. Null when there is nothing to say. */
export function answerTo({ heard: spoken, topic, confidence, isHarmful, label }: Question): Say | null {
  if (topic === 'first_aid') return 'emergency';
  if (topic === 'other' || !(confidence >= LOWEST_TOPIC)) return isHarmful ? 'caution' : null;
  const same = SAME[topic];
  if (same) return same;
  const heard = simple(spoken).replaceAll(/\b(?:(how many|\d+) ?grams?|(in|per) grams)\b/g, '$1$2');
  const other = otherCrop(heard, label);
  if (other) return other;
  if (namesOtherPest(heard, label)) return 'caution';
  if (topic === 'crop') return namesOwn('crop', heard, label) ? 'dose' : 'cropNotConfirmed';
  if (topic === 'pest') return namesOwn('pest', heard, label) ? 'dose' : 'caution';
  return topic as Topic;
}
