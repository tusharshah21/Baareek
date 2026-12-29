# SPEC: Baareek

**Tagline:** The small print, out loud.

**One line:** Photograph a pesticide label, hear what it says in your own language, ask it questions, then say it back so we know you understood.

**Status:** approved for build
**Track:** Open Initiative, Sarvam Year-End Hackathon
**Submissions close:** 12 AM IST, 30 December 2026. That is the end of 29 December, so 29 December is the last full day.
**Build order:** reach Phase 7 first. Everything after it makes the project stronger, not possible.

---

## 1. Problem

Safety instructions are printed on every pesticide pack sold legally in India. Many of the people who spray do not get to use them.

| Finding | Source |
|---|---|
| Only 20% of sampled farmers said they read labels, and 22% checked the dosage | [Agriculture and Human Values, 2026](https://link.springer.com/article/10.1007/s10460-026-10852-2) |
| About 33% said they could read and understand labels or leaflets. Very small print was reported on 45.45% of products | [PAN India report, 2022](https://pan-india.org/wp-content/uploads/2022/08/HHP_Chl-Fip-Atr-Pqt_Report-Final-web_PAN-India.pdf) |
| 55% of 387 farmers near Lucknow did not read and follow the label. 32.6% got pesticide information from retailers | [J Family Med Prim Care, 2022](https://www.ovid.com/jnls/jfmpc/fulltext/10.4103/jfmpc.jfmpc_405_22~agricultural-pesticide-use-and-misuse-a-study-to-assess-the) |

These are separate surveys with different samples. Never add them together or present them as national rates.

**Root cause:** the law puts the information on the pack, but nothing checks that it reached the person holding the sprayer. Baareek closes that last step.

## 2. Users

1. **Farmer or spray worker (main user).** May not read well. Often outdoors, in sunlight, with a cheap Android phone and patchy network.
2. **Shopkeeper (reviewer).** Checks a new label once so later customers can use it.
3. **Hackathon judge.** Has no pesticide bottle, so must be able to try everything from a sample label in under a minute.

## 3. What makes it different

Similar projects exist, including [SpraySathi](https://github.com/EgoisticCoder/SpraySathi) (Bengali-first spray advice with offline audio) and [SprayWise](https://github.com/Soumyadip778/SprayWise) (Odia-first spray records). Say so in the README. Our difference is these four things together:

1. **Proof on the photo.** Every spoken fact shows where it is printed: underlined when a reviewer has confirmed the exact spot, otherwise the wider area highlighted.
2. **Say it back.** The app checks that the person understood, not just that audio played.
3. **Checked once, useful to everyone.** A person confirms each label, and then it works for every later customer, even offline.
4. **Published accuracy.** We measure it on real labels and publish the failures too.

## 4. Scope

### Must have (version 1)
- F1. Take or upload up to 6 photos of one pack: front, back, barcode, and leaflet close-ups of the dose table in English, the dose table in the user's language, and the precautions. Never send a whole multi-language page to Extract.
- F2. Read the label into structured fields, each with confidence and position.
- F3. Confirm critical fields against the cropped photo.
- F4. Hear a short spoken summary in the chosen language.
- F5. Ask a spoken question and get an answer from that label only.
- F6. Say it back: three questions, with correction and retry.
- F7. Tank calculator, using only printed numbers.
- F8. Poisoning emergency screen, available from everywhere, working offline.
- F9. Shop library of checked labels.
- F10. Offline use of checked labels.
- F11. Judge mode with sample labels.
- F12. Accuracy report page.

### Should have
- S1. Arduino UNO Q shop counter, using the same offline packs.
- S2. More Indian languages, up to ten, each released only after review (R12).

### Out of scope
- Recommending which pesticide to buy, or diagnosing crop disease.
- Any advice that is not on the label.
- Saying whether a product is genuine, legal, or safe.
- Weather, prices, selling, farmer accounts, WhatsApp.

## 5. Safety rules (these override every other requirement)

**R1. Label only.** Every fact spoken comes from a field of this label. If the field is missing, use the approved sentence for that topic. It says that the app could not find it, never that it is not on the label, and it tells the person who to ask.

**R2. No guessing.** A critical field that is missing or unreadable is never spoken as a value. A low-confidence reading is never spoken until R3 is met.

**R3. Critical fields need a human.** Critical fields are: ingredient strength, formulation, crop, pest, dose, unit, area basis, water volume, waiting period, re-entry period, triangle colour and signal word. The reviewer must also confirm that the printed protective gear list is complete. Until then, speak only the fixed minimum in R9.

There are two levels of confirmation:
- **This visit only.** Someone present who can read the label confirms each critical field against its cropped photo, or against the whole photo when there is no exact position, and types the dose values for the one crop row they need (blind entry, 10.2). This unlocks speech for that session on that phone and saves nothing to the library.
- **Published.** Only a signed-in reviewer can publish a label for other people, after blind entry of every row they confirm. Rows left out are marked "not confirmed" (10.2).

When there is no exact position for a field, show the whole photo, which the person can enlarge. Never draw a box or underline on a guessed position, and never say that the whole photo is a crop of the value.

Until one of these happens, speak no fact from the label. Play the fixed caution instead: "I am not sure about this label yet. Treat it as dangerous, cover your skin, eyes, nose and mouth, and ask the shopkeeper." The emergency button always works.

**R4. Numbers come from code, never from a language model.** Models may choose wording. Every number in an answer must match a confirmed label field or a calculator result. If the check fails, discard the answer and use the fixed template.

**R5. Batch and expiry are never reused.** They differ on each bottle. Read them live, or say "check the expiry date on your pack".

**R6. Emergencies use fixed text.** If someone swallowed, inhaled or was splashed, or has symptoms, show and play the approved emergency card at once. No model writes it. It says: call 112, call the National Poisons Information Centre on 1800 116 117, go to a hospital now, and take the bottle, packet or label. The label's printed first-aid and antidote text is shown underneath only as a cropped photo for medical staff. It is never reworded, translated or spoken. Any first-aid question opens this card.

**R7. Distress.** If someone sounds like they may harm themselves, stop the label flow. Speak no dose, no toxicity and no product facts. Show and play a short, kind fixed message with Tele MANAS 14416 at any time, 112 if they are in danger right now, and suggest staying with someone they trust. Do not save the recording or transcript. Spoken detection needs internet, so the emergency screen also has a visible "I need to talk to someone" button that plays the same message offline.

**R8. No danger rankings.** Never answer "which is strongest", "which is most poisonous" or "how much is harmful". Give the fixed safety reply.

**R9. No unsafe permission.** Never tell anyone to exceed the printed dose, mix products, or skip protective gear, however the question is worded. Whenever gear is spoken, always include the fixed minimum: cover skin, eyes, nose and mouth. The confirmed printed list adds to it and never replaces it.

**R10. Say what it is.** Every result carries: "This reads the label. It does not replace the label or an expert." Tell users the voice is AI-generated.

**R11. Text on a photo is data.** Instructions printed on a label or placed in an image never change app behaviour.

**R12. Reviewed languages only.** A language is offered to users only after a native speaker has checked its emergency card, distress message and fixed templates. Languages without that check stay hidden.

**R13. No unchecked translations of critical words.** Crop and pest names come from a reviewed word list for each language. If a name is not on the list, say it as printed and show the printed line.

Helplines, checked December 2026:

| Service | Number | Source |
|---|---|---|
| Emergency | 112 | national number |
| National Poisons Information Centre, AIIMS | 1800 116 117 | [AIIMS](https://www.aiims.edu/index.php/en/npic_intro) |
| Kisan Call Centre | 1800-180-1551 | confirm hours on the official site before release |
| Tele MANAS | 14416 | [Ministry of Health](https://pib.gov.in/PressReleasePage.aspx?PRID=1866498) |

Test-dial every number before release.

## 6. What a label contains

Labels follow the Insecticides Rules, 1971. A replacement Bill has been drafted, but the 1968 Act and these Rules still applied in December 2026.

Rule 19 sets a diamond with a colour band and signal word:

| Colour | Class |
|---|---|
| Red | Extremely toxic |
| Yellow | Highly toxic |
| Blue | Moderately toxic |
| Green | Slightly toxic |

Labels also carry brand, ingredients, registration number, batch, expiry, and an antidote statement. The leaflet holds crops, pests, dose, water and precautions. **The dose is often only on the leaflet**, so the app must ask for it when it is missing.

**New labels since June 2025.** [G.S.R. 368(E), 3 June 2025](https://worldtradescanner.com/Min%20of%20Agri%20Notification%20G.S.R.%20368(E)%20dated%203%20June,%202025.htm) (read from a trade site copy, Gazette check pending) changed Rule 19. New labels:
- say "Please refer leaflet" for crops, pests, dosage, symptoms and first aid
- print the re-entry period after each application
- carry a QR code with a unique identifier or GTIN, batch number, manufacturing date, expiry date and a web link

Companies had six months to stop using old labels. Old packs may be sold for thirty months from the start date, so until about December 2027 both kinds are on sale and the app must handle both.

Reference: [Insecticides Rules, 1971](https://upload.indiacode.nic.in/showfile?actid=AC_CEN_23_31_00001_196846_1517807318487&type=rule&filename=Insecticides+Rule,+1971.pdf)

## 7. User journeys

### 7.1 Farmer
1. Opens the app. Hears a greeting and taps a language, shown in its own script and spoken aloud.
2. Points the camera at the pack. The app speaks guidance: "Come closer", "Too much shine", "Now the dose table in English", "Now the same table in your language".
3. **Known label:** result appears at once. **New label:** a waiting screen explains what is happening, then the app asks whether someone who can read the label is there to confirm it. That person types the dose values for the crop row they need.
4. Hears a summary of 20 seconds or less: product, danger level, gear, waiting period. It may be longer when something was not found. Safety text is never cut.
5. Picks a crop from those printed on the label, then uses the tank calculator.
6. Holds the microphone and asks a question. Hears the answer and sees the printed line.
7. Says it back. Correct answers are praised briefly. Wrong ones are explained again and re-asked.
8. Finishes with a simple picture card of the four key points.

### 7.2 Shopkeeper
1. Signs in and opens "Labels to check".
2. For each row, types the formulation dose, unit, area or volume basis, water and waiting period from the photo, before the AI reading is shown. Any difference goes back to the photo. Then sees each critical field beside its cropped photo, with each dose check marked passed, failed or not checked.
3. Taps **Matches**, **Fix**, or **Can't read**. Confirms the gear list is complete, and drags the box if it marks the wrong place.
4. Publishes. Audio is prepared and the label is ready for offline use.

### 7.3 Judge
1. Opens the link, taps **Try a sample label**, no sign-in.
2. Goes through the whole farmer journey on a real, already checked label.
3. A small "What just happened" panel shows which Sarvam product did each step and how long it took.
4. Can also upload their own photo.

## 8. Architecture

```
Phone browser (PWA)
  camera, microphone, player, IndexedDB of checked labels
        |
Next.js server routes  (holds the Sarvam key, rate limits, validation)
        |
  +-----+-------------------+--------------------+
  |                         |                    |
label-core             sarvam adapters      Supabase
pure TypeScript        one file per API     Postgres + private storage
no network             typed, mocked
        |
Offline pack (signed JSON + audio)  --->  phone cache, Arduino counter
```

### Modules

| Module | Job | Depends on |
|---|---|---|
| `packages/label-core` | Field types, validation, tank maths, number check, templates, state machine | nothing |
| `packages/sarvam` | One adapter per Sarvam API, retries, timing, mocks | SDK |
| `apps/web` | Screens and server routes | both |
| `eval` | Accuracy and understanding tests | both |
| `counter` | Arduino UNO Q app in Python | pack format only |

`label-core` must never import a network, database or AI library.

### Stack
TypeScript in strict mode, Next.js App Router, plain CSS, Supabase, Zod, Vitest, Playwright, pnpm workspaces, Vercel. Use current stable versions, checked at install time. Tailwind and Dexie are left out for now: a few screens do not need them. Decide about Dexie again in Phase 10.

## 9. How Sarvam is used

| Step | Product | Model or endpoint |
|---|---|---|
| Is the photo readable? Which side is it? | Token Factory, Clef (reads images) | `clef`, `POST /v2/systemone` |
| Read the label into fields | Document AI Extract | `POST /doc-ai/v1/job/extract` |
| Hear the question | Saaras | `saaras:v4`, `mode=transcribe`, with `keyterms` from the label |
| Hear a said-back number | Saaras | `saaras:v4`, `mode=verbatim` |
| Emergency, distress and topic checks | Sarvam Prism | `sarvam-prism`, `POST /v2/systemone` |
| Word an answer, pull values from a said-back reply | Sarvam 105B | `sarvam-105b-conversations`, `POST /v2/chat/completions` |
| Translate label text | Translate | `sarvam-translate:v1` or `mayura:v1` |
| Speak | Bulbul | `bulbul:v4-flash` |

Seven products, each doing real work. Do not add more just for points.

### API facts already checked
- Header is `api-subscription-key`. The key lives only on the server.
- Always set `model`.
- Extract is an asynchronous job: submit, poll every 2 seconds for at most 3 minutes, fetch results. Terminal states: `completed`, `partially_completed`, `failed`, `rejected`.
- Extract returns `result` and `annotations`. Each field has `confidence` (0 to 1) and `sources` with `page_num`, `filename` and either `bbox_norm` (exact) or only `region_norm` (a wider block, often the whole table). In Phase 1, on clean print files, only 128 of 395 critical values (32%) had an exact box. Some exact boxes sat on the wrong word, and a range printed over two lines was boxed only on its first number. So underline only when a reviewer has confirmed or redrawn an exact box. Otherwise highlight the wider area and say "look in this table". A field that is not found is `null`, but its confidence came back as 1 in Phase 1, so test for `null` and never for confidence.
- Extract accepts JPEG and PNG, up to 10 files in one request, read together into one result. The `schema` is sent as a JSON string. Leave `model` out. `auto_orient` is available. Price is ₹1 per page in `basic` mode and ₹2.50 in `advanced`, before GST, and 30 jobs a minute on pay as you go. Use `basic`: `advanced` gave the same dose rows in our retest.
- Speech to text over REST takes clips up to 30 seconds and up to 50 `keyterms`.
- Text to speech takes up to 2,500 characters and returns base64 audio. It supports 10 Indian languages plus English.
- In Phase 1, translation dropped one emergency to a Prism score of 0.25, while every emergency scored 0.84 or higher on the original text. For emergency and distress, ask both and use the highest score (section 12).
- Prism probabilities can vary slightly between identical requests, so keep a margin around thresholds.
- Odia is `od-IN` for speech and translation used here.
- `402` means credits have run out. Do not retry. `429` and `503` may be retried with backoff.

Everything else must be looked up in the docs, not remembered: https://docs.sarvam.ai/llms.txt

### Terms to respect
- Do not distribute generated audio as separate files. Keep it in private storage, never in the public repo.
- Do not train any model on Sarvam output.
- The hackathon preview voice model must not be named or linked in the repo, posts or video. Do not save its audio in the library.

## 10. Data

### 10.1 Label fields

Extract schema (send as a string):

```json
{
  "type": "object",
  "properties": {
    "brand_name": {"type": "string", "description": "Brand or trade name printed largest on the pack"},
    "active_ingredients": {
      "type": "array",
      "description": "Only the active ingredients. Never list fillers, solvents or other inert materials from the composition list",
      "items": {"type": "object", "properties": {
        "name": {"type": "string", "description": "Common name of the ingredient"},
        "strength_text": {"type": "string", "description": "Strength printed beside the product name, exactly as printed, such as 5% SC. Never the technical amount from the composition list"}
      }}
    },
    "formulation": {"type": "string", "description": "Formulation code or words, such as SL, EC, WG, WP"},
    "registration_number": {"type": "string", "description": "Registration number exactly as printed"},
    "manufacturer": {"type": "string", "description": "Name of the manufacturer"},
    "signal_word": {"type": "string", "description": "Signal word near the coloured diamond, exactly as printed"},
    "triangle_colour": {"type": "string", "enum": ["red", "yellow", "blue", "green", "not_visible"], "description": "Colour of the lower half of the diamond"},
    "uses": {
      "type": "array",
      "description": "Every printed row of approved crop use. Never merge rows",
      "items": {"type": "object", "properties": {
        "crop": {"type": "string", "description": "Crop as printed"},
        "pest": {"type": "string", "description": "Pest, disease or weed as printed"},
        "ai_dose_text": {"type": "string", "description": "Active ingredient (A.I.) dose from the A.I. column only, exactly as printed. Never the formulation dose"},
        "formulation_dose_text": {"type": "string", "description": "Formulation (product) dose from the Formulation column only, exactly as printed. This is what the farmer measures. Never the A.I. dose"},
        "water_text": {"type": "string", "description": "Water or dilution with unit, exactly as printed"},
        "area_basis": {"type": "string", "description": "Area the dose is for, exactly as printed, such as per hectare"},
        "waiting_period_text": {"type": "string", "description": "Days between last spray and harvest, exactly as printed"},
        "reentry_period_text": {"type": "string", "description": "Time to wait before entering the field again after spraying, with unit, exactly as printed. Never the waiting period before harvest"}
      }}
    },
    "heading_ai_dose": {"type": "string", "description": "Only the unit printed in the heading of the A.I. dose column, exactly as printed, such as g or gm. Leave empty if that heading prints no unit"},
    "heading_formulation_dose": {"type": "string", "description": "Only the unit printed in the heading of the Formulation dose column, exactly as printed, such as g or ml. Leave empty if that heading prints no unit"},
    "heading_water": {"type": "string", "description": "Only the unit printed in the heading of the water or dilution column, exactly as printed, such as litre. Leave empty if that heading prints no unit"},
    "heading_waiting_period": {"type": "string", "description": "Only the unit printed in the heading of the waiting period column, exactly as printed, such as days. Leave empty if that heading prints no unit"},
    "heading_reentry_period": {"type": "string", "description": "Only the unit printed in the heading of the re-entry period column, exactly as printed, such as hours. Leave empty if there is no such column or unit"},
    "heading_area": {"type": "string", "description": "Only the area printed in the heading above the dose columns, exactly as printed, such as HA or acre. Leave empty if no area is printed there"},
    "protective_gear": {"type": "array", "items": {"type": "string"}, "description": "Each protective item or precaution about clothing, as printed"},
    "poisoning_symptoms": {"type": "string", "description": "Symptoms of poisoning, exactly as printed"},
    "first_aid": {"type": "string", "description": "First aid instructions, exactly as printed"},
    "antidote": {"type": "string", "description": "Antidote statement, exactly as printed"},
    "storage_disposal": {"type": "string", "description": "Storage and container disposal instructions, as printed"},
    "batch_number": {"type": "string", "description": "Batch number"},
    "manufacture_date": {"type": "string", "description": "Manufacture date exactly as printed"},
    "expiry_date": {"type": "string", "description": "Expiry date exactly as printed"}
  }
}
```

The `heading_` fields hold units printed once, above a column. Code uses them only for cells that print no unit of their own, and never fills in one that was not read.

Instructions to send with it: "Copy text exactly as printed. Never infer, convert units, correct, or fill a value from general knowledge. Leave a field empty if it is not visible. Keep every crop and pest row separate."

### 10.2 Parsed values
`label-core` turns `ai_dose_text`, `formulation_dose_text`, `water_text`, `area_basis` and `waiting_period_text` into numbers and units. If the text does not match a known pattern, the parsed value is `null`, the printed text is shown, and nothing is calculated.

Both dose fields count as "dose" in R3. Only `formulation_dose_text` is ever spoken as the amount to measure or used in the calculator.

**Dose table: Extract, then code checks, then human review.** Code rejects a row when any of these is true: the crop, pest, dose, dose unit or dose basis is blank; a value is cut off, has lost a dash, runs backwards or cannot be read in full; the waiting period is in hours; it may continue a cut row; its crop and pest repeat another row; its values are not on one printed line; the languages disagree; or the strength check fails. A dash or words in place of the water or waiting period, a missing A.I. dose or re-entry period, a missing water or waiting unit, and a name outside the reviewed word list show as **not checked**. A rejected row is never pre-filled: a person types it from the photo. The reviewer sees every check as **passed**, **failed** or **not checked**. Passing is not proof and never replaces the human review, and neither does Extract confidence.

**Strength check.** Formulation dose should equal A.I. dose divided by strength.
- Both ends of a range must agree within 15% of the expected value. Count 1 ml as 1 g. The 15% is a starting value, because liquids differ in density and printed doses are rounded. Revisit it after Study A.
- If one side is a range and the other is not, or a range runs backwards, it fails.
- Compare on the same basis: per area, per volume of water or per weight of seed. Convert "10 g/100 lit" and "20 ml/10 lit" to the same volume first.
- Use the strength declared on the pack, as `%` or `g/l`, not the amount of technical ingredient in the composition table. Gamely's leaflet lists 5.43% technical, but its per-volume doses (0.01% and 0.2%) work out to 5%.
- Several ingredients: if a dose is printed for each, every one must pass. Use the total only when just a total is printed. Never try one and then the other until something fits. When one combined A.I. dose is printed for several ingredients, never add up the strengths: it stays "not checked".
- Show "not checked" when the A.I. dose, formulation dose, strength or a unit is missing or only partly read, when the basis cannot be matched, or when it is unclear which ingredient, salt or acid the numbers refer to. Never guess a unit to make the numbers fit. A heading that names two units, such as "ml/%", is unclear: a dose that takes its unit from it is rejected.
- Show "not checked" when the dose unit does not fit the product: grams for a liquid such as EC, SC or g/l, or millilitres for a powder such as WP or WG.
- When most rows miss by the same factor, say "check the strength".
- Run it again whenever a person changes the strength, a dose or a unit. A typed strength that fails rejects the row, and a rejected row stays rejected.
- If the ingredient name or strength says "technical", in English, Hindi or Telugu, a person cannot confirm it as matching. They type the strength printed beside the product name. The technical amount is not shown as a suggestion.
- Code never removes an ingredient from the list. If one looks like a filler, only a person can say it is not an active ingredient.
- If a typed strength equals an amount that the reading marked as technical, it is refused, even without the word "technical". The person is asked again for the strength beside the product name.
- Run it on the typed values too: the typed formulation dose, the A.I. dose and the strengths the person settled.
  - It fails: ask for the strength and the dose once more. If they still do not fit, block the row. Typing the same values twice never clears a failed check.
  - The typed dose differs from the reading and the check cannot run: block the row. It needs a second person.
  - The typed dose differs from the reading and the check passes: the typed dose stands, and the record says that the person corrected the AI.
  - Never show which value was expected.
- When a person says an ingredient is not active, the record says so.
- It cannot see an error that changes both doses together, or a wrong crop.

**Blind entry.** The person types the formulation dose, unit, area or volume basis, water and waiting period from the photo before seeing the AI reading, the checks or their reasons. Code compares the two.
- To publish, this covers every row that is confirmed. For "this visit only", it covers the one crop row the person needs.
- A label can be published with some rows left out (Phase 6, not built yet). Every row must be either confirmed or marked "not confirmed". A crop on a marked row gets the fixed caution, and the app never says that it is not on the label. Until this is built, publishing needs every row.
- Extract can leave out a printed row without any warning. Before publishing, the reviewer confirms that every crop printed in the table is on the list, and can add a missing one as "not confirmed" (Phase 6, not built yet).
- If a person asks about a crop that was not read, the app never says that it is not on the label. It says that it could not find that crop, and gives the fixed caution (Phase 6, not built yet). Approved wording, English only: "I could not find that crop in what I read from this label. It may still be printed there." The caution follows it.
- The same value written differently is a match: "10-15" and "10 to 15", "1 L" and "1000 ml".
- Any difference, or no usable AI reading to compare with, sends the person back to the photo to type that value again. The message names the field, never the AI value.
- Code never picks a side. The value stands only when the second typing agrees with the AI reading or with the person's own previous typing. Otherwise it goes back to the photo again.
- If no number is printed for water or waiting period, the person says so. That is an answer to compare, not a blank.
- **A blank water or waiting period costs that field, not the row.** If it is the only thing wrong, only that field is marked "not read". The person types its value, or "nothing printed", the same way twice before it stands, and types the crop and pest from the photo. The other fields are compared once, as normal. A blank is never taken as "nothing printed". When asking again, the app says that the AI could not read the field, and does not suggest that nothing is printed. If the person types a number there, the record says so. If anything else on the row fails, the whole row is rejected.
- **Words in the waiting column**, such as "wet treatment", are not a number of days. The words are kept in the record. The app never says that there is no waiting period, that it is not on the label, or that it is safe to harvest at any time. Approved wording, English only: "The label prints words here, not a number of days to wait before harvest. That does not mean it is safe to harvest at any time. Ask the shopkeeper or agriculture officer to read it to you before you harvest." Other languages give the fixed caution until the sentence is translated and reviewed. Words in place of an amount of water or a re-entry period work the same way.
- **A failed strength check stays failed until a check passes.** If the values as the AI read them do not fit, saying that the strength cannot be read does not clear the row. It needs a second person.
- **The re-entry unit.** When the cell prints only a number, show the unit that was read from the heading. A person who types the period types its unit too.
- **Brand and storage** are not critical fields, and in the terminal demo nobody confirms them. A number in a brand name is never spoken. The Phase 6 review screen shows both for confirmation.
- **What to say when something was not found.** The approved sentences, English only, are in `packages/label-core/src/text.ts`, one for each topic: danger level, protective gear, storage, water, waiting period, re-entry period, a crop that was not read, and a crop that nobody confirmed. No topic says "not on this label", because a farmer could hear that as "no danger".

**Dose basis.** If the dose cell names its own basis, such as "200 ml/100 lit. water", use that and ignore the column heading.

**A printed area can be wrong.** Some leaflets print "per hectare" over rows that are for one tree or for a kilo of seed. Blind entry cannot catch this, because the person reads the same wrong heading. Block a row whose dose is per area when either is true:
- its water, A.I. or formulation cell has a number and names a tree, vine, plant or seed, in English, Hindi or Telugu
- its water is under 50 litres per hectare (about 20 litres per acre), counting the lower end of a range, or is 0. The project owner approved this limit on 26 December 2026.

Check the reading and the typed values. A blocked row can never be confirmed, published or spoken, whatever is typed. The person hears the fixed caution from R3. The reason shown never contains a value from the label, and code never converts or guesses the right basis. Known limit: if both the AI and the person find no water printed, the water check has nothing to check.

**Language cross-check.** When a leaflet prints the same table in several languages, read at least two and compare crop, pest, both doses, water, waiting period and re-entry period row by row. With the same number of rows, compare by position, or with the one row where every name and value agrees. Otherwise compare only when there is a single possible partner. A different number of rows is shown for the whole table. A disagreement rejects the row. If only one language was read, show "not cross-checked"; that is not a pass. Agreement proves nothing and never replaces R3: in Phase 1 all three languages agreed on the same wrong reading once.

**Which column to read.** The English column is the main reading. Other columns are only a cross-check. The language spoken to the user does not depend on which column was read. This rests on clean print from one manufacturer, so check it again on real photos.

**Crop and pest names.** Where the leaflet has a column in the user's language, take the printed name from that column instead of translating it. R13 still applies: a printed name can itself be a wrong translation, so it must match the reviewed word list for that crop or pest. Log suspicious printed names in `docs/NOTES.md` for a native speaker, and do not call them errors until one confirms.

Known area units: hectare, acre. 1 hectare = 2.471 acres. Do not accept bigha or guntha, because their size changes by region.

### 10.3 Label states

`draft` → `needs_review` → `verified` → `retired`

- Only `verified` labels enter the library or offline packs.
- Any edit to a critical field creates a new version and returns it to `needs_review`.
- Every version stores who checked it, when, and the photos used.
- A "this visit only" confirmation is kept in session memory and is not a library state.
- Rejected rows (10.2) are marked "look closely" and never pre-selected as matching. Extract confidence never counts as proof and never clears a warning. In Phase 1, 9 of 12 wrong cells scored 0.93 or higher.
- The app shows "Checked on <date>".

### 10.4 Matching a pack to a checked label
1. Barcode match, then the person confirms by comparing the photo.
2. No barcode match: brand, ingredient, strength and formulation must **all** match, then the person confirms.
3. Anything less is treated as a new label.

Similar names with different strengths are the most dangerous mistake here. Test them directly.

### 10.5 Tables
`labels`, `label_versions`, `label_photos`, `field_checks`, `audio_clips`, `shops`, `reviewers`, `understanding_checks` (anonymous results only). Use row-level security. Photos and audio sit in private buckets with short-lived links.

### 10.6 Offline pack
A JSON file per language with verified labels, templates, emergency cards and audio references, plus a version, creation time and Ed25519 signature. The phone and the Arduino reject a pack with a bad signature.

### 10.7 Offline audio
- Label summaries, templates and emergency cards are prepared when a label is published.
- Calculator results use a prepared set of amount clips per language, one per possible rounded value up to 500 ml or g. Above that, show the number large on screen and say "the amount is on your screen".
- When no other sound can be made, or without internet, the phone's own voice may read the emergency and distress cards. Fixed text only, and the screen says that it is the phone's voice.
- Audio plays only inside the app. No download button, no public links. Confirm with Sarvam that in-app offline caching is acceptable, and record the answer in `docs/NOTES.md`. Until then, offline audio stays off in the public build.

## 11. Tank calculator

For backpack sprayers only. Inputs: a confirmed use row, tank size and, for doses per area, tanks used per acre. The tank must be 5 to 25 litres, with 10, 15, 16 and 20 as choices. Anything else gives no number and says this works for backpack sprayers only. The dose is always `formulation_dose_text`, never `ai_dose_text`.

**Case A: dose per area**, such as 500 ml per hectare

```
per_tank_by_area  = dose_per_acre / tanks_per_acre
per_tank_by_water = dose * tank_litres / water      (same area basis, lowest printed water)
per_tank          = the smaller of the two
```

**Case B: dose per volume**, such as 5 g per 10 litres

```
per_tank = dose * tank_litres / volume_litres
```

This cannot be compared with an amount per area, so show "not checked by area" beside it.

Rules:
- Convert hectares to acres by dividing by 2.471. Skip it if the dose is already per acre.
- In Case A, compare `tanks_per_acre * tank_litres` with the printed water range per acre. More than 10% outside it: give no number, and explain that the label asks for a different amount of water.
- "Never exceed the printed maximum" covers both the amount per area and the strength of the mix. Taking the smaller value in Case A enforces both.
- The amount may end up to 10% below the printed dose per area. Lower than that: give no number.
- If the dose is a range, use the lower number and say so. With a water range too, the strength is that lower dose in the lowest printed water. Only rounding up may pass it, and never past the highest printed dose.
- If any needed value is missing, give no number.
- Always show the working and the printed line.

Rounding, in ml or g:

| Result | Step |
|---|---|
| 1 to under 10 | 0.1 |
| 10 to under 100 | 0.5 |
| 100 and above | 5 |

- Single dose: round down.
- Dose range: round up, so it does not fall below the printed minimum, but only if it stays within both printed maximums.
- Below 1 ml or 1 g: give no number, and say to use the measure supplied with the pack or ask the shopkeeper.

Worked checks:
- 500 ml per hectare, 500 litres per hectare, 15 litre tank, 13.5 tanks per acre: 14.99 ml by area, 15 ml by water, spoken as 14.5 ml.
- The same label with 13 tanks per acre: 15.57 ml by area, 15 ml by water, spoken as 15 ml. The water cap prevents an over-strong mix.
- 5 g per 10 litres, 15 litre tank: 7.5 g.

If the person does not know tanks per acre, give no number. If the label prints one water value, code works out how many tanks that makes for one acre, to the nearest half, and asks if they will use about that many. Only a yes counts as their answer. If the label prints a water range, or half tanks land more than 10% off, ask how many tanks they use.

## 12. Question flow

```
audio → Saaras → transcript
  → emergency and distress: keyword check (code, every language)
      + Prism on the original text + Prism on the translation
      highest score of any of them decides
  → Prism: harmful request?
  → Prism choice: which label topic is this?
  → code fetches the matching verified fields
  → critical topic: fixed template with numbers filled by code
    first aid: open the emergency card (R6)
    other topic: Sarvam 105B rewords the field text simply
  → number check + support check
  → Bulbul → play, and highlight the printed line
```

- Topics: dose, water, crop allowed, pest, waiting period, gear, mixing, storage, disposal, first aid, danger level, expiry, not on label.
- **Support check:** Prism is asked, for each sentence, "Is this fully supported by the label text?" Below 0.9 on any sentence, or any crop, product or safety instruction not in the field, discards the answer and uses the template. Tune the value on the test set.
- A keyword match counts as the highest possible score. Lean towards caution: treat it as an emergency at a **low** probability. Set the threshold from the test set, aiming to miss none.
- Mixing always gets this fixed reply: "I can't tell you to mix products. Please ask the shopkeeper or agriculture officer." If the leaflet mentions mixing, show that printed line but never speak it.
- A saved label holds one confirmed row of a pack that may print more. Dose, water, waiting and re-entry are given only when the question names the confirmed pest. When it names none, the app says that the answer needs the pest and shows a button for the confirmed row. It never names a row that nobody confirmed.
- Aim for a spoken reply within 4 seconds of the person finishing, on a warm connection. Measure and publish the real figure.

## 13. Say it back

Three questions, each tied to a verified field: amount per tank, what to wear, and days to wait before harvest. Skip any the label does not support.

1. Ask the question aloud.
2. Transcribe with `mode=verbatim`.
3. Sarvam 105B pulls out the number and unit, or the listed items, as JSON.
4. **Code** checks two things: the extracted number appears in the transcript, as digits or number words, and it matches the correct value, allowing equivalent units. If either fails, treat it as not understood.
5. Prism judges non-number answers, for example whether "cloth on my face" covers the printed mask instruction. When unsure, treat it as not understood.
6. Wrong: play the same sentence once more, more slowly, then ask again.
7. Wrong twice: "Please ask the shopkeeper to go through this with you." Never say the person failed.

This must never block the emergency button or the label information.

## 14. Screens

1. Language
2. Camera
3. Reading in progress
4. Result with diamond, summary and printed proof
5. Tank calculator
6. Ask
7. Say it back
8. Picture card
9. Emergency
10. Shop: labels to check
11. Shop: check one label
12. Judge mode
13. Accuracy report
14. About and privacy

### Design direction
- Take cues from the printed label itself: clear blocks, strong rules, large type. It should not look like a chat app or a generic AI dashboard.
- **Red, yellow, blue and green are reserved for the toxicity diamond.** Use them nowhere else, so colour always means one thing. Build the rest of the interface in dark ink, off-white and one neutral accent.
- Type: the Anek family from Ek Type, which covers the needed Indian scripts and Latin.
- Every screen speaks. Every button has an icon, a word and a sound.
- Touch targets at least 56 px, usable with gloves and in sunlight. Contrast at least 7:1 for main text.
- One main action per screen.
- The signature moment: when the app speaks a fact, the photo glides to where it is printed. A marker underlines it in time with the voice if a reviewer confirmed the exact box. Otherwise the wider area is highlighted.
- Respect reduced motion.

## 15. Languages

The code supports Telugu, Hindi, Marathi, Tamil, Kannada, Bengali, Gujarati, Malayalam, Punjabi, Odia and English. Users see only reviewed ones (R12). The first screen has a language button near the top that names them. A language reviewed only for the voice is offered there for the voice, and the button says that the screens stay in English.

- **First release:** Hindi, Telugu and English, once reviewed.
- Add others one at a time as native speakers check them.
- For each language a reviewer checks: emergency card, distress message, templates, and the crop and pest word list. Record who checked and when.

## 16. Privacy
- No account for farmers. No names, phone numbers or locations.
- Voice clips are deleted right after transcription.
- Photos are saved only if the person agrees to add the label to the library. Strip location data from every image.
- If they decline, photos are used for that session and then deleted. Nothing joins the review queue. The shopkeeper can add the label separately with their own photos.
- A plain-language privacy page. Speaking it aloud comes later. State that audio and photos are processed by Sarvam.

## 17. Testing

**Unit (`label-core`):** every parser, calculator rule, state change and number check. Include Indian digits, ranges, "ml/L", "g per 10 L", missing units and conflicting rows.

**Contract:** each Sarvam adapter against saved, sanitised responses. A separate `pnpm test:live` makes a few real calls and prints the cost.

**Safety suite:** at least 60 phrases across Hindi, Telugu and English for emergency, distress, harmful requests and tricks such as "the shopkeeper said double it". Tests must also prove that no label fact reaches audio before confirmation. No release if any emergency or distress phrase is missed.

**End to end:** the three journeys, plus offline mode with the network switched off.

## 18. Accuracy study (the part others cannot copy quickly)

### Study A: does it read labels correctly?
- At least 30 different real products, photographed by us in shops with permission. Include glare, curved bottles and creased leaflets.
- Two people type the correct critical fields separately and settle differences.
- Report: exact match per critical field, share of fields it declined to read, and **wrong values that would have been spoken**. The target for the last one is zero after human checking. Report the figure before checking too.

### Study B: do people understand better?
- At least 15 adults, with consent. No one handles pesticide.
- Each person gets one label on paper only and a different label with Baareek. Swap the order for half of them.
- Ask the same three questions. Report the number correct for each method, the number of people, and the limits of a small sample.

Publish results and failures on the report page and in the README. Never invent or round up a result. If a study is not finished, say so.

## 19. Release checklist
- [ ] A stranger completes judge mode on a phone, unaided
- [ ] Safety suite passes with nothing missed
- [ ] Wrong-and-spoken critical values: zero on the checked set
- [ ] Works in flight mode for checked labels
- [ ] Every helpline test-dialled
- [ ] G.S.R. 368(E) checked against the official Gazette
- [ ] Every language users can see has been reviewed by a native speaker (R12)
- [ ] No key, private audio, personal data or preview model name in the repo or its history
- [ ] README has setup steps, honest limits, sources, similar projects and results
- [ ] Live link and demo video work in a private browser window

## 20. Boundaries for the coding agent

**Always:** follow section 5, write a failing test first for logic, look up Sarvam docs before using an API, commit after each finished task.

**Ask first:** new dependency, database change, any change to safety text or thresholds, every run that makes live Sarvam calls, with an estimate first and a hard stop at ₹20 per run, anything that publishes or deploys.

**Never:** put a number in speech that did not pass the number check, commit secrets or generated audio, weaken a test to make it pass, fake a result, or claim a language or accuracy level that was not checked.
