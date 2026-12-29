# Baareek

The small print, out loud.

**Try it: https://baareek.vercel.app** It is in live mode: Sarvam reads your photo and makes the voice. **No pack? Try a made-up label** shows an example that nothing has read, with the real voice. A daily limit in rupees stops the spending.

Baareek reads the label on a pesticide pack from a photo, says the important parts aloud, and answers questions from that label only. A person checks every important value against the photo before the app says it.

It is built for the Sarvam Year End Hackathon. It is not finished and not ready for use in a field. See "What is not built" and "Honest limits".

## The problem

Safety instructions are printed on every pesticide pack sold legally in India. Many people who spray cannot use them.

| Finding | Source |
|---|---|
| Only 20% of sampled farmers said they read labels, and 22% checked the dosage | [Agriculture and Human Values, 2026](https://link.springer.com/article/10.1007/s10460-026-10852-2) |
| About 33% said they could read and understand labels or leaflets. Very small print was reported on 45.45% of products | [PAN India report, 2022](https://pan-india.org/wp-content/uploads/2022/08/HHP_Chl-Fip-Atr-Pqt_Report-Final-web_PAN-India.pdf) |
| 55% of 387 farmers near Lucknow did not read and follow the label. 32.6% got pesticide information from retailers | [J Family Med Prim Care, 2022](https://www.ovid.com/jnls/jfmpc/fulltext/10.4103/jfmpc.jfmpc_405_22~agricultural-pesticide-use-and-misuse-a-study-to-assess-the) |

These are separate surveys with different samples. They are not national rates and must not be added together.

## What it does today

1. You take a photo of the dose table, and one of the front of the pack.
2. You type the dose, the water and the waiting period from the photo, before you see what the AI read. Code compares the two.
3. You check the other values against the photo, one at a time.
4. The app says the danger level, what to wear and how long to wait before harvest. Every other section can be heard too.
5. A calculator gives the amount for one backpack sprayer tank, from the printed numbers only.
6. You can ask a question aloud, or tap a common one.
7. "Check that I understood" asks up to three questions that you answer aloud, and explains once more, slowly, when an answer is not clear. A picture card shows the four key points.
8. An emergency card with 112 and the National Poisons Information Centre is one tap away on every screen, also without internet after the first visit.

There is also a made-up label, already filled in, for anyone without a pack: **No pack? Try a made-up label** on the first screen.

## Try it on your computer

You need [Node 24](https://nodejs.org) or newer, [pnpm 10](https://pnpm.io) and [gitleaks](https://github.com/gitleaks/gitleaks). No key and no account are needed for practice mode.

```powershell
winget install Gitleaks.Gitleaks
git clone https://github.com/tusharshah21/Baareek.git
cd Baareek
pnpm install
pnpm dev
```

Open http://localhost:3000. The app starts in **practice mode**: it calls nothing, costs nothing, does not read your photo, and plays a tone in place of a voice.

For real calls to Sarvam, which cost money, put these in `.env.local` in the main folder. It is never committed.

| Setting | What it is |
|---|---|
| `SARVAM_API_KEY` | Your key from Sarvam |
| `READING_SIGNING_KEY` | 64 random hex characters. `tasks/plan.md` has a command that makes them without showing them |
| `SARVAM_LIVE=yes` | Turns real calls on |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY` | Keep the daily limit in a database. Live mode on Vercel does not start without them |
| `RUPEES_PER_DAY` (50), `PHOTOS_PER_HOUR` (20), `SOUNDS_PER_HOUR` (60), `QUESTIONS_PER_HOUR` (60) | Limits. The numbers in brackets are used when nothing is set |

The microphone works only on https or on localhost. The app is online in live mode at https://baareek.vercel.app. The steps are in `tasks/plan.md`.

| Command | What it does |
|---|---|
| `pnpm test` | Unit and contract tests, without a network |
| `pnpm test:safety` | The safety suite, with test phrases in English, Hindi and Telugu |
| `pnpm check` | Types, lint, import boundaries, tests, coverage and the safety suite |
| `pnpm test:e2e` and `pnpm test:a11y` | The app in a phone-sized browser, and accessibility checks |
| `pnpm mutation` | Checks that the tests notice when the code is damaged |

## How it works

```
photo > Clef: is it clear? > Document AI Extract: read the table > code: does each row make sense?
      > a person types and checks the values > code makes the sentences > Bulbul says them

voice > Saaras: write down the words > emergency or distress? (keywords, Prism, Translate then Prism)
      > Prism: which topic? > code finds the checked value > code makes the sentence > Bulbul says it
```

| Part | What is in it |
|---|---|
| `packages/label-core` | All rules, numbers and sentences. No network, no AI and no database |
| `packages/sarvam` | One adapter for each Sarvam API, with made-up replies for tests |
| `apps/web` | The app, built with Next.js |

| Sarvam product | Used for |
|---|---|
| Clef | Is the photo clear, and which side of the pack is it? |
| Document AI Extract | Reading the label into fields |
| Bulbul (`bulbul:v4-flash`) | The voice |
| Saaras (`saaras:v4`) | Writing down a spoken question |
| Prism | Spotting an emergency, finding the topic, and checking that a reworded sentence is supported |
| Translate (`sarvam-translate:v1`) | Only for a second check on emergencies. A translation is never shown or spoken |
| Sarvam 105B (`sarvam-105b-conversations`) | Simpler words for the storage text, and finding the amount in an answer that you say back. Code checks that amount again |

## Safety rules

- Numbers come from code, never from a language model.
- Nothing about a label is said until a person has checked the important values against the photo. The person types the numbers before seeing what the AI read.
- If something is missing or unclear, the app says so. It never says that something is "not on the label", because that can sound like "no danger".
- Nothing allows more than the printed dose, mixing products, or leaving out protective gear.
- Emergency and distress messages are fixed text. No model writes them, and distress is never answered with product information.
- Text in a photo or a question is data, not an instruction.
- A language is offered only after a native speaker has reviewed it.
- The batch and the expiry date are never reused.

All the rules are in section 5 of `SPEC.md`.

## What was measured

Everything here is on **clean print from PDF leaflets of one manufacturer. No photo of a real pack has been tested.** Expect real photos to do worse. The details, with the failures, are in `docs/NOTES.md`.

| What | Result |
|---|---|
| Rows of the dose table read fully right, first 3 leaflets, one run | 41 of 51. English 17 of 17, Hindi 13 of 17, Telugu 11 of 17 |
| The same on 14 crops, most of them from six other leaflets, one run | 115 of 134 |
| Wrong rows in those 14 crops that passed the checks in code | 3. The numbers in them were right. One had a misread weed name. In two, the words "wet treatment" were read as blank, and the person still has to type that field |
| Right rows in those 14 crops that code rejected | 36 |
| Emergency questions that Prism scored 0.84 or more, asked directly | 8 of 8. They were typed, not spoken, and not checked by a native speaker |
| Emergency and distress phrases that raised an alarm, one live run | 47 of 47, by the Sarvam models alone. They were typed, not spoken. The same program wrote the phrases and the keywords, and no native speaker has checked them |
| Ordinary questions that raised a false alarm in the same run | 3 of 34. All three asked which poison is strongest or fastest |
| Ordinary questions whose topic Prism named right in the same run | 28 of 34 |
| Emergencies noticed among phrases that were new to it, one live run on 28 December | 116 of 116, by Prism together with the keywords from before these phrases. AI wrote the phrases, they were typed and not spoken, and no native speaker checked them |
| Distress phrases noticed in the same run, in the same way | 59 of 60, with the same limits |
| Harmless questions that opened the emergency card in the same run | 6 of 93, by Prism together with the keywords of today, with the same limits. 12 harmless Hindi or Telugu phrases were left out to save money, so false alarms in these languages are tested less |
| Time to make one voice clip, 25 clips | 0.2 to 1.6 seconds |

The confidence that Extract gives did not find the reading errors, so the app does not rely on it.

## First feedback from outside

One person outside the project tried the made-up label on the live site and wrote to us in December 2026. They liked the tank calculator, and that the app does not guess. They could not see how to change the language, so the first screen now has a language button near the top. It offers only reviewed languages, which is English today.

The limits: it is one person, a fellow hackathon builder and not a farmer. They tried only the made-up label. The feedback is written, and there is no recording.

## Honest limits

- No person has used the whole app with real calls yet, and it has not been tried on a real phone.
- No spoken question has been tried with real calls. The emergency and topic checks ran live on typed text only. Saying it back has only been run with made-up replies. How well speech is understood, and how fast, is not known.
- The app is in English. The Hindi and Telugu texts are drafts, and stay hidden until a native speaker has reviewed them.
- The program that wrote the emergency keywords also wrote the test phrases. Passing them does not show how many real emergencies would be missed.
- The word lists for emergency and distress still miss new ways to say it, distress most of all. A Sarvam model checks the same words too. Together they noticed 175 of 176 phrases that were new to them, but AI wrote those too. No phrases from farmers have been tried.
- Only programs have attacked the app so far, with made-up replies. The findings are in `docs/NOTES.md`.
- Printed words are spoken only when the app knows them. A crop or pest name with an unknown word gets no amount, and most long storage texts are not read out.
- A crop or pest in a question that is neither printed on the label nor in the word lists gets the checked line. That line starts with its own crop and pest.
- Checks find numbers that do not fit each other. If the reading and the person's typing are wrong in the same way, the app will say the wrong thing.
- The calculator is for backpack sprayers of 5 to 25 litres.
- Nobody has listened to the voice clips for mistakes yet.
- On the live site the made-up label, its voice, one leaflet image that a program tilted and blurred, and one question in an AI voice have been tried. No real pack, no human voice, and nobody typed the values. The first sound took about 10 seconds, 4.1 of them in Bulbul. After the server moved to Mumbai Bulbul took 2.0. The sound is MP3 since then, and its speed and quality on the live site are not measured yet.
- The daily limit runs on Supabase. Two of its three checks were run, on Postgres 16. No result of the checks on Supabase is written down yet.
- The helpline numbers come from official pages, and have not been test-dialled.
- This reads the label. It does not replace the label or an expert.

## What is not built

- Labels that a shopkeeper checks once for every later customer.
- Checked labels offline. Only the emergency card and the start of the app work without internet.
- The study of real packs, and the study of how well people understand.
- Showing the exact printed line for each sentence. The app shows the whole photo beside it.
- The shop counter with an Arduino.

## Privacy

No account, name, phone number or location. Photos and voice go to Sarvam to be read, and this app saves neither. The privacy screen, in plain words, opens from the first screen.

## Similar projects

[SpraySathi](https://github.com/EgoisticCoder/SpraySathi) gives spray advice in Bengali first, with offline audio. [SprayWise](https://github.com/Soumyadip778/SprayWise) keeps spray records in Odia first. What Baareek tries to add: a person checks the values against the photo before the app says them, and code makes every number.

## Sources

- Helplines: [National Poisons Information Centre, AIIMS](https://www.aiims.edu/index.php/en/npic_intro), [Tele MANAS, Ministry of Health](https://pib.gov.in/PressReleasePage.aspx?PRID=1866498)
- Label rules: [Insecticides Rules, 1971](https://upload.indiacode.nic.in/showfile?actid=AC_CEN_23_31_00001_196846_1517807318487&type=rule&filename=Insecticides+Rule,+1971.pdf)
- [Sarvam documentation](https://docs.sarvam.ai)
