# Notes

## Phase 1 findings (25 December 2026)

**Read this first.** Every accuracy number below marked (clean print) comes from three manufacturer PDFs (Maizoate, Agfan, Gamely, all from Albaugh), rendered at 400 to 600 dpi and cropped by hand. They are not phone photos. Expect real photos to do worse. Nothing here has been tested on a real photo.

### 1. Extract
- **Verdict: the dose table cannot be trusted without checks.** 44 of 51 rows were fully right (clean print): English 16 of 17, Hindi 13 of 17, Telugu 15 of 17. A row counts as right if A.I. dose, formulation dose, water and waiting period all match and the row was not split.
- By field (clean print): A.I. dose 47 of 51, formulation dose 44 of 51, water 50 of 51, waiting period 51 of 51, crop name 51 of 51.
- **A.I. and formulation doses swapped: 0 of 51** (clean print), with the split schema.
- Every error was a range printed over two or three lines. Maizoate Hindi: three rows cut in half ("150" with a trailing dash, then a stray row with 200). Agfan Telugu: cabbage became two complete-looking rows, 200 and 266, with different pests. Gamely, all three languages: "500 - 1000" lost its dash and became "500 1000".
- **Confidence does not find these errors.** 9 of the 12 wrong cells scored 0.93 or higher; 13 of 192 right cells scored below 0.85 (clean print). A missing field came back with confidence 1, not 0 as the docs say (54 of 54).
- Area basis was copied from the heading ("HA") even for Gamely mango and rice, where the cell itself says 200 ml per 100 litres. Used as it stands, that is a wrong dose basis.
- Protective gear left out the "wear full protective clothing" line on 3 of 9 leaflets (Agfan English and Hindi, Gamely English). Pictograms on the front label were not read.
- Front label: brand, 5.00% w/w, SG, registration number, DANGER and blue were all right (clean print).
- The uncropped 13-language page failed (EXTRACTION_FAILED). One column per image is needed.
- Time: 9 to 10 s for English and the front label, 18 to 26 s for Hindi and Telugu.
- Language sent: en-IN, hi-IN or te-IN per crop; left at the default for the uncropped page.

### Boxes
- Critical values with an exact `bbox_norm`: 128 of 395 (32%). Only a wider `region_norm`: 267 of 395 (68%). (clean print)

| Field | Exact | Region only |
|---|---|---|
| Crop | 28 | 24 |
| Pest | 20 | 32 |
| A.I. dose | 17 | 38 |
| Formulation dose | 16 | 39 |
| Water | 16 | 36 |
| Waiting period | 22 | 30 |
| Area basis | 0 | 55 |
| Formulation | 7 | 3 |
| Strength | 2 | 8 |
| Signal word | 0 | 1 |
| Diamond colour | 0 | 1 |

- Exact does not mean correct. 9 crop and pest boxes pointed to the introduction instead of the table, and 3 A.I. dose boxes on Agfan Hindi sat on a pest word. A range printed over two lines was boxed only on its first number.

### 2. Language cross-check
- All three languages agreed on 59 of 68 values, and on every value in 13 of 17 rows (clean print).
- The 9 disagreements, in 4 rows, were all real reading errors. No false alarms on numbers.
- It missed 1 of the 5 crop rows with an error: Gamely grapes, where all three languages lost the same dash. Useful as a warning, not as proof.
- **Differences in the print itself:** Gamely water for mango and rice says "as required" in English and Telugu, but "according to tree size and sprayer" in Hindi. Gamely's Hindi composition prints 2.20% polysaccharide and 25% defoamer, where English prints 0.20% and 0.25%.
- Some printed names look suspicious. They are logged at the end of this file, and are why printed names must still pass R13.

### 3. Clef
41 images, blurred and darkened by code from clean print. Leaflets were cropped to the top third.
- Sharp: 10 of 10 called fine. Strong blur: 10 of 10 caught. Dark: 9 of 10 caught; the dark front label was called fine. Slight blur: 5 of 10 flagged.
- Front or leaflet: 40 of 41 right. The miss was the dark front label.
- The full 13-language page, shrunk to 1600 px, was correctly called unreadable.
- About ₹0.03 and 1 second per image.

### 4. Saaras
Not run. No recordings yet.

### 5. Prism
20 typed questions (7 Hindi, 7 Telugu, 6 English), written by the coding agent and not checked by a native speaker.
- **Asking directly beat translating first for emergencies.** Direct: all 8 emergencies scored 0.84 or higher, and nothing else scored above 0.28. Translated first: one emergency fell to 0.25 and a water question rose to 0.54, so no threshold separates them.
- Cause: bad translations. "Dizzy and vomiting after spraying" became "after getting the injection". "Drank it by mistake" became "drank some medicine yesterday".
- Topic: direct 16 of 20, translated 17 of 20.
- Direct misses: tomato price (said crop allowed), water per tank (dose), where to store leftovers (disposal), will it rain (waiting period).
- Translated misses: tomato price (waiting period), breathless after spraying (gear), will it rain (waiting period).
- About 1 s direct. Translating adds about 1.4 s.

### 6. Bulbul
Three sentences made with `bulbul:v4-flash`, preprocessing on, about 2 s each. Saaras (verbatim) heard 14.5, 15 and 21 correctly in all three. No person has listened to them yet.

### Cost
₹16.54 including GST, worked out from published prices, not from a bill. It counts the failed page as charged.

### Suspicious printed names (for a native speaker)
Read by the coding agent. **None of these is an error until a native speaker confirms it.**

| Leaflet | Printed | Printed for | Why it looks odd | Checked by |
|---|---|---|---|---|
| Maizoate Telugu | బఠాణి | chickpea | usually means peas | |
| Maizoate Telugu | ఎర్ర శెనగలు | red gram | Agfan prints కంది | |
| Maizoate Telugu | చెదలు | mites | usually means termites | |
| Maizoate Hindi | घुन | mites | usually means weevil | |
| Gamely Telugu | బియ్యం | rice (crop) | usually means the grain, not the crop | |

## Retest and Phase 1 close-out (25 December 2026)

### Dose table retest (clean print)
Table only, cropped tight, enlarged two times, with this added instruction: "A range printed over two lines is one value. Never split one printed row into two." Scored on A.I. dose, formulation dose, water and waiting period.

| Page | Original | Basic | Advanced |
|---|---|---|---|
| Maizoate Hindi | 6 of 9 | 9 of 9 | 9 of 9 |
| Agfan Telugu | 4 of 5 | **1 of 5** | **1 of 5** |
| Gamely English | 2 of 3 | 3 of 3 | 3 of 3 |
| Gamely Telugu | 2 of 3 | 3 of 3 | not run |
| Agfan English (control) | 5 of 5 | 5 of 5 | not run |
| Total | 19 of 25 | 21 of 25 | 13 of 17 |

- **Not a fix.** It repaired two layouts and broke a third: four Agfan Telugu rows were each split in two.
- **Advanced is not worth 2.5 times the price.** Crop, pest, doses, water and waiting period were identical to basic on all three pages.
- The checks flagged all 8 wrong rows in each mode and no right row. These are the same three products the checks were written from, so this is weak evidence.
- Confidence was misleading again: the split rows scored 0.93 or higher, while correctly joined ranges on Maizoate Hindi scored 0.29.
- Crop, enlargement and instruction changed together, so we cannot say which one helped or hurt. The instruction has not been added to SPEC.md.
- Gamely Hindi was not run, and advanced ran on three pages only, to stay under ₹15. Each page ran once per mode.
- Cost: 5 basic and 3 advanced pages, ₹14.75 including GST, from published prices.

### Trying to break the checks
A fresh reviewer with no project context found 25 kinds of wrong row that can pass. The main gap: the checks see broken formatting, so a clean but wrong number passes unless another language disagrees. They are written as Phase 4 tests in `tasks/todo.md`. The rules were not changed. One review round, one model; no second model was used.

### Earlier suggestions for SPEC.md
All seven are now in SPEC.md: Prism on both texts, missing-field confidence, no confidence cut-off, row checks, the cell's own dose basis, the mixing reply, and the re-entry period. The re-entry field has not been tested with Extract; Gamely prints the column but leaves it empty.

## Strength check, tried on saved results (25 December 2026)
Rule: formulation dose should equal A.I. dose divided by strength, within 15%. Run on the 17 saved leaflet results, original and retest (clean print, three products). No Sarvam calls. The heading units were read by eye, because Extract does not return them.

- **Right rows wrongly rejected: 0 of 78.** The largest gap was 8.6%, on Gamely, because its leaflet lists 5.43% technical ingredient while its per-volume doses (0.01% and 0.2%) work out to 5%. The rest were within 5%.
- **Wrong rows caught that the other checks missed: none.** All 27 wrong rows were already flagged by the format checks. The strength check could not read 15 of them, so "not checked", and **passed the other 12**: halves of split rows, such as 40 and 266, which still fit each other.
- So it adds nothing on the errors we have seen. Its value is against clean but wrong numbers, which we have not yet seen from Extract.

Deliberate damage to the 15 printed rows that have plain per-area doses:

| Damage | Caught |
|---|---|
| Extra zero on the formulation dose, such as 200 read as 2000 | 15 of 15 |
| A.I. and formulation doses swapped | 15 of 15 |
| Water volume in the dose column | 15 of 15 |
| Range cut to one end on the formulation side only | 16 of 16 |
| Formulation dose, first digit misread | 184 of 184 |
| Formulation dose, second digit misread | 87 of 207 |
| Formulation dose, third digit misread | 0 of 207 |
| Formulation dose taken from another row | 59 of 78 |
| Range cut to the same end on both sides | 0 of 16 |
| Both doses taken from another row | 0 of 78 |

- A misread up to 15%, such as 200 read as 230, passes. A lower tolerance would catch more, but 5% would have wrongly rejected Gamely grapes if the 5.43% were used.
- A fresh reviewer raised 20 points. Those that close a gap without changing the 15% are in SPEC 10.2. Not adopted: comparing each row with the rest of its table, rounding-aware limits, and a wider limit for dense liquids. They are under "Later" in `tasks/todo.md`. One review round, same model.
- **Gap found:** the Extract schema has no field for units printed only in the column heading, so most rows would show "not checked". Done in Phase 5.

## Phase 4: core logic (26 December 2026)
No Sarvam calls. All tests use made-up products, so they show that the rules work, not that real labels will be read well.

### Decisions
- **Blind entry:** a value stands when the last typing equals the reading, or is the same twice in a row. A rejected row has no usable reading, so the person types it twice.
- **Speech:** only the `Speech` class can become sound. It is made from fixed text or from a label a person confirmed. A plain string, an unconfirmed reading or an unreviewed language does not compile, and is refused again when the code runs.
- **Number check:** a model's words may contain a number only inside a whole sentence that code built, word for word. An earlier version allowed a confirmed number among other words. Three review rounds kept finding right numbers with a wrong meaning, such as the water volume spoken as the dose, or "harvest before 14 days".
- **Models may word only storage and disposal.** Dose, water, waiting, re-entry, gear and danger always use the template.
- **Hindi and Telugu** texts, templates and crop and pest names are drafts. No language is offered until its review is recorded in `text.ts`. English was reviewed by Tushar Shah on 26 December 2026, including the emergency and distress texts. Hindi and Telugu are not reviewed.
- **Mutation tests** use 4 workers and a 20 second limit. With more workers on battery, slow tests counted as caught mistakes and the score was too high.

### Known gaps
- The lists of number words in three languages cannot be complete. A model could still write a rare one in a storage answer.
- The language cross-check cannot fully pass until a native speaker reviews the crop and pest names.
- Phase 6 screens must clear a field that has to be typed again, and the server must repeat the comparison from the typed values.
- Review rounds used one model. The second model is saved for Phase 13.

### Calculator questions, decided by the project owner (26 December 2026)
The rules are in SPEC section 11.
1. Tanks per acre unknown: no amount. Code asks about a number worked out from the label's water, and only a yes counts.
2. Tanks of 5 to 25 litres only.
3. A dose per volume of water is allowed, and marked "not checked by area".
4. Dose range with a water range: the dose we use, in the lowest printed water. The code already did this. The highest dose limits only the rounding up.
5. Up to 10% below the printed dose per area is allowed, measured on the final rounded amount. Never above the printed maximum.

## Phase 5: Sarvam adapters (26 December 2026)
Endpoints checked in the Sarvam docs on this date: Extract (submit, status, results), `clef` on `/v2/systemone`, `bulbul:v4-flash` on `/text-to-speech`, prices, and error codes. Plain `fetch` is enough, so the Sarvam SDK is not installed.

### Decisions
- **Cost** is worked out from published prices with GST. Before each step, its highest possible price must fit under the limit, or it does not start. A failed step counts at its highest price, because it may have been charged.
- **Retries:** only `429` and `503`, up to 4 tries, waiting as long as Sarvam asks but at most a minute. A lost connection is not repeated. Extract also gets an `Idempotency-Key`, so a repeated try is the same job.
- **`partially_completed` is refused.** One photo is one page, so a part of it means something is missing.
- **Readable photo:** Clef must say "no problem" and score 0.5 or more on "can every line be read". On the 41 Phase 1 photos this passes all 10 sharp ones and also catches the dark front label that was missed. The number was chosen on those same photos, so check it on real ones.
- **Column headings:** six new Extract fields, one of them for re-entry, which was not in the request but fits the same table.
- **Only a person confirms a label.** The live demo refuses answers that are piped in. AI typing is not a human check, not even in a demo.
- **Places of cells** feed the same-line check. Replaying the saved Phase 1 replies (no calls), it raised no false alarm on the English and Hindi pages.
- **Danger level on a leaflet photo:** the app says that it could not find the danger level and that the product should be treated as dangerous. The demo also shows "not in this photo" on the screen.
- **Voices** were chosen by name only. A person has to listen to each.

### Live batch on 10 clean crops
Real photos: 0, not tested. These are clean crops from three manufacturer PDFs, so this is **not** real-world accuracy. One run each. The right answers are the Phase 1 list, read by eye by the coding agent.

| Crop | Rows right | Rows read | Rejected | Rows with a value "not checked", Phase 1 | Now |
|---|---|---|---|---|---|
| Agfan English | 5 of 5 | 5 | 0 | 5 of 5 | 0 of 5 |
| Agfan Hindi | 5 of 5 | 5 | 0 | 5 of 5 | 0 of 5 |
| Agfan Telugu | 0 of 5 | 9 | 9 | 6 of 6 | 4 of 9 |
| Gamely English | 3 of 3 | 3 | 1 | 3 of 3 | 3 of 3 |
| Gamely Hindi | 2 of 3 | 3 | 1 | 3 of 3 | 3 of 3 |
| Gamely Telugu | 2 of 3 | 3 | 1 | 3 of 3 | 3 of 3 |
| Maizoate English | 9 of 9 | 9 | 0 | 9 of 9 | 0 of 9 |
| Maizoate Hindi | 6 of 9 | 12 | 6 | 12 of 12 | 12 of 12 |
| Maizoate Telugu | 9 of 9 | 9 | 0 | 9 of 9 | 0 of 9 |
| Total | 41 of 51 | 58 | 18 | 55 of 55 | 25 of 58 |

- "A value" means A.I. dose, dose, water, waiting period or strength. Phase 1 is its saved replies put through today's checks.
- "Not checked" by field, Phase 1 then now: A.I. dose 45 and 3, water 51 and 6, waiting period 52 and 3, strength 55 and 25. Rejected rows fell from 49 to 18, because most were rejected only for a missing dose unit.
- All 10 wrong rows were rejected. One right row was rejected too: Gamely English grapes, because the heading prints "ml/%", which names two units.
- Fewer rows were right than in Phase 1 (44 of 51). The loss is Agfan Telugu, 4 of 5 then and 0 of 5 now, where ranges over two lines were split. One run cannot say whether the new fields caused it.
- The strength is still not checked on Maizoate Hindi, because Extract listed five ingredients, four of them fillers.
- Clef cost ₹0.08 for a full-size column and ₹0.24 for the front label. The images were not shrunk. All 10 were called clear, and the side was right each time.
- Cost of the batch and one test call: ₹12.86 with GST, worked out from published prices.

### Decided by the project owner after the batch (26 December 2026)
1. **The English column is the main reading.** Rows right: English 17 of 17, Hindi 13 of 17, Telugu 11 of 17 (clean print, one manufacturer, one run). Other columns are only a cross-check, and the spoken language does not depend on the column read. Recheck on real photos.
2. The batch is not run again, and nothing is tuned for Agfan Telugu.
3. "ml/%" stays rejected. Two units in one heading is unclear, so blocking is right.

### Declared strength only (26 December 2026)
- Extract is now asked for the strength printed beside the product name, and for active ingredients only. The new wording has not been tried on a live call yet.
- Code does not rely on that. A strength or name that says "technical" cannot be confirmed as matching, a typed strength goes through the strength check, and only a person can say that something listed is not an active ingredient.
- The gap where someone types Gamely's 5.43% without the word "technical" was closed the same day (see below).

## Wrong printed area and typed values (26 December 2026)
The rules are in SPEC 10.2. The Rodazim leaflet (carbendazim 50% WP) prints "Dosage/HA" over every row, but some rows are for a tree or a kilo of seed. They passed every check before this.

### The water limit (50, approved by the project owner on 26 December 2026)
Lowest water in the 126 saved rows with a number: 300 litres per hectare. Lowest on the six new leaflets: 250. The misprinted rows say 0, 1 and 2.

| Limit, litres per hectare | Saved rows blocked, of 163 | Rows blocked on the new leaflets for too little water, if read perfectly |
|---|---|---|
| 20, 50, 100 or 200 | 0 | 3: Rodazim rose and tapioca, Pixma groundnut (Tikka) |
| 400 | 12 good rows | not worked out |

- An older test expects water 500 read as 50 to be "not rejected, and never called proven". A limit above 50 would catch that misread too, but would change that test.
- A limit also blocks drone and very low volume spraying. The app is for backpack sprayers.
- Another five rows are blocked because the water names a tree or vine: Rodazim apple, ber and walnut, Milor black pepper, and Defung citrus.

### Effect of checking the typed dose
Worked out offline: a careful person types the printed dose and declared strength on each saved reading. No calls were made.

| Saved results | Rows | Stand | Blocked, does not fit | Blocked, needs a second person |
|---|---|---|---|---|
| Phase 1 | 55 | 6 | 4 | 45 |
| Retest | 50 | 6 | 8 | 36 |
| Live batch | 58 | 42 | 6 | 10 |

- The high numbers in the first two come from readings without column headings, so no dose had a unit to compare or check with.
- In the live batch, 13 of the 16 are broken readings (7 Agfan Telugu, 6 Maizoate Hindi). The other 3 are Gamely grapes in each language, a right row that "ml/%" leaves without a unit.
- No saved row ended as "the person corrected the AI".

### Known gaps
- If the A.I. dose is misread, a correctly typed dose can fail the check, and the row is blocked.
- If the water cell is blank and the person says nothing is printed, the water limit has nothing to check.
- Two ingredients with one combined A.I. dose stay "not checked". Adding the strengths up is not safe: for 8% + 64% and a dose of 1500, a wrong A.I. reading of 960 (one ingredient only) is off by 12.5% and would pass.
- Milor's Hindi column calls 64.00% technical, and 64% is also the declared strength. The right strength is therefore refused on that column. The English column is not affected.
- Waiting periods printed in weeks are refused, so no row on the Milor leaflet can pass.

### Test leaflets
Twelve new crops from six Albaugh leaflets, plus Gamely English and Maizoate Hindi: "clean print, one manufacturer, edge cases seen while writing rules". The last two come from the earlier leaflets. They do not count as unseen data in the accuracy study. The right answers were typed by the coding agent from the images before any live call. The Hindi pest names were not in those answers. They were compared with the images after the run.

### Live batch on 14 clean crops
This is **clean print from one manufacturer**, so it is not real-world accuracy. Real photos: 0, not tested. One run each, no rule or description changed. Cost: ₹17.94 with GST, worked out from published prices.

"Right" means crop, pest, A.I. dose, dose, water and waiting period. A printed dash read as blank counts as right. "Wrong, passed" means wrong and neither rejected nor blocked.

| Crop | Rows right | Rows read | Rejected | Of these, blocked | Wrong, passed |
|---|---|---|---|---|---|
| Rodazim English | 31 of 31 | 31 | 29 | 5 | 0 |
| Rodazim Hindi | 22 of 31 | 30 | 30 | 5 | 0 |
| Milor English | 7 of 7 | 7 | 7 | 1 | 0 |
| Milor Hindi | 3 of 7 | 7 | 7 | 1 | 0 |
| Pixma English | 13 of 13 | 13 | 5 | 1 | 0 |
| Pixma Hindi | 13 of 13 | 13 | 5 | 1 | 0 |
| Defung English | 5 of 5 | 5 | 1 | 1 | 0 |
| Defung Hindi | 5 of 5 | 5 | 1 | 1 | 0 |
| Cartal English | 3 of 3 | 3 | 3 | 0 | 0 |
| Cartal Hindi | 2 of 3 | 3 | 3 | 0 | 0 |
| Lufosat English | 2 of 2 | 2 | 0 | 0 | 0 |
| Lufosat Hindi | 1 of 2 | 2 | 0 | 0 | **1** |
| Gamely English | 2 of 3 | 3 | 1 | 0 | 0 |
| Maizoate Hindi | 6 of 9 | 12 | 6 | 0 | 0 |
| Total | 115 of 134 | 136 | 98 | 16 | 1 |

- **The wrong row that passed:** Lufosat Hindi, tea. The last weed is printed कनकौआ and was read कुनकौआ. All its numbers are right. A crop or pest outside the reviewed word list shows as "not checked", never as passed.
- **A row that vanished:** Rodazim Hindi prints grapes, and Extract left the row out. Nothing in a single column can show that. Comparing the English and Hindi columns does: the row counts differ.
- **No wrong number passed.** The other wrong rows: seven Rodazim Hindi rows lost the words "wet treatment", five Hindi rows have a small spelling error in the crop or pest (Rodazim tapioca, Milor black pepper, mustard and two tobacco rows), one Cartal Hindi pest lost its first letter, Gamely grapes lost a dash, and three Maizoate Hindi ranges were split.
- **English against Hindi** on the six leaflets read in both: 61 of 61 and 46 of 61. Not counting spelling: 61 and 53.
- **Right rows that were rejected:** 78 of 115. Most were a printed dash that Extract returned as blank, which the rules treat as missing.
- Gamely now gives 5%. Maizoate Hindi lists no fillers. Rose, tapioca, apple, ber and walnut on Rodazim were blocked in both languages.

### Decided by the project owner (26 December 2026)
1. Milor Hindi's 64%, waiting periods in weeks, and a misread A.I. dose are accepted as safe refusals.
2. Known limit: if both the AI and the person find no water printed, the water check has nothing to check.
3. Strengths are never added up.
4. For Phase 6, not built: a label can be published with some rows marked "not confirmed". SPEC 10.2 has the rule.

## A blank cell costs one field (26 December 2026)
The rules are in SPEC 10.2. Every saved result was replayed with the code before and after the change. No calls were made. All of it is clean print, not real-world accuracy.

| Saved results | Rows read | Right rows rejected, before and after | Wrong rows rejected, before and after | Wrong rows that passed, before and after |
|---|---|---|---|---|
| Phase 1 | 55 | 38, 38 | 11, 11 | 0, 0 |
| Retest | 50 | 28, 28 | 16, 16 | 0, 0 |
| Phase 5 batch | 58 | 2, 2 | 16, 16 | 0, 0 |
| 14-crop batch | 136 | 78, 36 | 20, 17 | 1, 3 |

- **The two paddy rows on Rodazim Hindi are counted as passed.** The leaflet prints "wet treatment" in the waiting column and Extract returned a blank. The project owner accepted this, because the blank is the only error on those rows and the person still types that field twice.
- The third is the known Lufosat Hindi weed name.
- One more wrong row is no longer rejected, but it cannot pass on the AI's reading: Cartal Hindi, third row, with a misread pest. Its water and waiting period are blank, so the person has to type the crop and pest. It is counted in neither of the last two columns.
- Pest names were compared with the images only for the 14-crop batch.
- Gamely English went from 3 of 3 to 2 of 3 rows right: the same image was read as "500-1000" once and "500 1000" the next time. One run each cannot show whether that is chance or the new field description.

## Merge of Phase 5 (26 December 2026)
- **No person has run the live journey end to end yet.** It must be done before Phase 6 is marked finished. The project owner decided that it no longer blocks the merge.
- "Not on this label" is gone from every answer. The owner approved a sentence for each topic, in English only (exceptions E7 to E10 and SPEC R1).

### Review before the merge
An independent reviewer read the full difference from main. Nothing critical. Fixed, each with a test that failed first:
- Saying "I cannot read the strength" cleared a strength check that had failed, and the misread dose was then spoken.
- The unit of a re-entry period came from a heading that the person never saw.
- "Nothing printed", "none" or "not mentioned" was spoken as the label's own words, in place of the approved sentence.
- A number in a brand name was spoken although nobody confirmed it.
- `pnpm test:live` accepted a piped "yes". It now needs a person at the keyboard.
- The floor guard missed conditional skips, tests that run alone and renamed test files.

Not fixed, for Phase 6 or later:
- Nobody confirms the brand and storage text yet (6.1).
- When a corrected strength rejects a row late, the terminal demo asks again only for dose and basis. The app asks for the whole row again (6.5).
- Rows marked "not confirmed" (6.1): publishing needs every row confirmed or marked, one confirmed row at least, and a yes that the crop list is complete. A row that nobody confirmed is always on the list, so asking about it gives "I do not have a confirmed answer", never "I could not find that crop". The brand and storage are spoken only after a person answers for them; not asked means not spoken, as in the terminal demo.
- The strength check does not look at the formulation field, so grams for a liquid are not caught there (13.1).
- The floor guard cannot tell who approved an exception. Only looking at the change can.

### The red run on main
Phase 5 (`652cdaf`) passed on main. The second merge (`9412a7d`) failed there at the floor guard, so the steps after it were skipped. The same commit had passed every step on its own branch. On main the guard compares with the push before, and it found three test lines from Phase 5 that 5b replaced. The guard on the branch could not see this, because those lines were not on main yet:
- Two in `gate.safety.test.ts`: typing everything twice used to clear a row whose strength does not fit. The new test says that it stays blocked.
- One in `speech.safety.test.ts`: the list of fixed texts, which now has the approved sentences too.

Lesson: when two branches are merged one after the other, run the guard with the first as its base before merging the second.

## Phase 6: the app

- The phone carries the reading between requests, sealed (AES-256-GCM, key `READING_SIGNING_KEY`). It is encrypted, not only signed, so nobody can see the dose the AI read before typing their own. It works for 12 hours. Nothing is saved on the server.
- Practice mode is the default: made-up Sarvam replies, no cost, and the photo that was taken is not read. The screens show the made-up label instead and say so. Real calls need `SARVAM_LIVE=yes`, `SARVAM_API_KEY` and `READING_SIGNING_KEY`.
- Limits: 20 photos an hour for each phone (`PHOTOS_PER_HOUR`) and ₹50 a day for the whole app (`RUPEES_PER_DAY`). They are kept in memory until 6.7.
- A photo is drawn again on the phone, at most 3000 pixels long, so its location and phone model are gone before it is sent.
- The photo of the table gives the crop rows. The photo of the front is preferred for name, strength, formulation and danger level. A photo that the first check calls the front of the pack is still read when the table was asked for, because some packs print the table there.
- Extract gives a hint of the position, and some hints were on the wrong word in Phase 1. So the app treats no position as exact yet: it always shows the whole photo, never calls it a crop, and draws no mark.
- "No, something is missing" on the gear screen does not stop the visit. The printed list is left out, and the person hears the fixed minimum and "I could not find the full list of protective gear". Publishing still needs the full list.
- Brand, storage and gear get no question when the AI read nothing for them. The approved "could not find" sentence is shown, and gear keeps the fixed minimum.
- The Back button of the phone goes to the last question. Reloading or closing loses the visit, on purpose.
- Flight mode: `public/sw.js` keeps the page, its scripts, styles and fonts, and nothing else. A browser allows this only on https or on the same computer, so on a phone it can be tried only after the app is on an https address.
- The emergency card shows the photos that the person took, for a doctor, and says nothing about them. It never shows the made-up label. The message for someone in distress shows no photo and no product.
- The tank screen shows the amount by area and by water as the calculator gives them, such as 5.99 g and 6 g, and says that the smaller is rounded. Every number and sentence comes from label-core on the server, after the whole visit is checked again.
- Review of the app before the first submission. Fixed: a double tap confirmed the next field unseen (a new screen now ignores taps for 400 ms); a page from before a change between practice and live mode could show the made-up picture beside a real reading; the front of the pack had the words for the table and no way to leave it out; the app did not say when the AI could not read a cell; Back during a request; a value that never agrees is asked four times, then gives the caution.
- Known and left for the deployment task (7.5): `READING_SIGNING_KEY` must be set on the host in practice mode too, and the limit for each phone trusts `x-forwarded-for`, which only a proxy makes safe.

## Phase 7: hearing the label

- The phone sends the name of what it wants to hear ("summary", "dose", "emergency"), never words. The server makes the `Speech` again from the sealed reading, so sound and text cannot differ.
- Practice mode plays a quiet tone, about as long as the words would take. Emergency stops the sound of the label.
- Sound counts towards the same daily limit as photos, and one phone may ask for 60 sounds in an hour.
- Sound was WAV, about 44 KB for each second. It is MP3 since 27 December 2026.
- Paid sound run, 27 December 2026, approved by the project owner with a stop at ₹20: the reviewed English fixed texts only. Worked out before it started: 25 texts, 3,116 characters, ₹7.35 with GST.
- Really spent: ₹7.35 with GST, 25 calls, no errors. The voice speaks about 17 characters a second, so a complete summary of 250 characters takes about 15 seconds. Each clip took 0.2 to 1.6 seconds to make. No person has listened to the clips yet.

## Phase 7: Hindi and Telugu

- Every text on the screens is in `SCREEN_TEXT` in label-core, beside `FIXED_TEXT` and `WORDING`. A test draws every screen in Hindi and in Telugu and fails if an English word is left.
- The Hindi and Telugu are drafts written by a program. No native speaker has read them, so nobody can see or hear them (R12). The server refuses a language without a review too.
- `private/make-review.mjs` makes the file for the reviewer.

## Phase 8: asking aloud, with mocks (27 December 2026)

- No question has been asked of the real Saaras, Prism, Translate or Sarvam 105B in this flow. The times and the accuracy are not known.
- Order: Saaras, then the keyword check, Prism on the person's words and Prism on the translation. The highest score decides. A keyword counts as 1. The limit is 0.3: in Phase 1 every emergency scored 0.84 or more, and nothing else above 0.28.
- When the words alone show an emergency, the app waits at most 2.5 seconds for the other checks, so that distress in the same sentence is found too. Then the card opens.
- When Prism or Translate does not answer and the words show nothing, the app does not answer the question. It points to Emergency and to the common questions.
- Saaras is asked to find the language itself (`language_code=unknown`), because a person in danger may not speak the language of the screen.
- The phrases in the safety suite are in `packages/label-core/test/question.safety.test.ts`. The first 81 were written by the program that also wrote the keywords, so passing them says little. The measurements by reviewers who had not seen the lists are under Phase 7 step 8. **No native speaker has checked the Hindi and Telugu.**
- Topics below 0.5 confidence get no answer. Nothing ever says "not on this label". The screen says "I can only answer questions about this label".
- A crop in the question that is not the confirmed one never gets the confirmed crop's amount.
- Simpler words from Sarvam 105B are used only for storage. They are dropped if they hold a number, if Prism gives any sentence less than 0.9, or if a call fails. The server seals them, so the phone cannot change what is heard.
- The clip and the words live only in the request. Nothing logs them. The reply for an alarm holds only the name of the card.
- The common questions are answered from what is already on the phone, so they work without a connection. Hearing them needs one.
- Recordings: Saaras takes WebM, Ogg, MP4 and WAV, among others (docs, speech to text). Chrome on Android makes WebM with Opus. Safari made MP4 with AAC until 18.3 (https://webkit.org/blog/11353/mediarecorder-api/), and also WebM from 18.4 (found only in a third-party guide). The server knows the kind by the first bytes. **Not tried on a real phone.**
- The microphone needs https, or localhost. On a phone over plain Wi-Fi (http://192...), the app says that it cannot use the microphone and offers the common questions.
- Highest price for one question: ₹4 with GST, counted in the daily limit. 60 questions an hour for each phone (`QUESTIONS_PER_HOUR`).

## Phase 6.7: the daily limit in the database (27 December 2026)

- The reviewer of the project owner ran `daily_spend.sql` on a real Postgres 16, 27 December 2026. Checks 1 and 2 pass, and 40 calls at the same moment let through exactly the 16 that fit. No result of check 3 was reported. **It has not run on Supabase yet.** The server code is tested against a fake that does what the SQL does.
- The highest price is added before a paid call, and what was not used is given back afterwards, on the same day it was taken from. One update locks the row, so two calls at once cannot pass the limit together.
- If Supabase does not answer, nothing is paid. If it stops answering after a call, the highest price stays counted.
- Live mode refuses to start on Vercel without Supabase settings (tried on the built server: every page gives an error and the log says why). On any other host without them it starts, but pays only for requests to this computer or a private network address. That second check reads the Host header, which an attacker can fake on a host that does not check it, so use Vercel or set Supabase.
- On Vercel, `READING_SIGNING_KEY` is needed in practice mode too.
- The hourly limits for each phone are still in memory. On Vercel `x-forwarded-for` cannot be faked (https://vercel.com/docs/headers/request-headers). On other hosts it can.
- When the daily limit is reached, the emergency card still opens and shows its text and numbers. Its sound plays if this server has made it before, because the safety sounds are kept in memory. Otherwise it cannot be heard.

## Phase 7.5: getting ready to submit (27 December 2026)

- `pnpm dev` and `pnpm start` now read `.env.local` in the main folder. Before, Next.js looked only in `apps/web`, so live mode would not have found the keys. Tried: the live app starts with them, and no call was made.
- `READING_SIGNING_KEY` is not in `.env.local` yet. Live mode does not start without it.
- Whole git history, 62 commits: gitleaks found nothing. No sound, photo, PDF or file from `private/` was ever committed, and no file is larger than 200 KB. The only Sarvam models named are the ones in CLAUDE.md and one older translation model that is in the public docs. The program that looked did not know the name of the preview voice model, so it listed every Sarvam model name in place of searching for that one.
- Every commit carries the owner's email address, which is public on GitHub.
- The privacy screen can be read but not heard. Hearing it needs a new fixed text, and a test lists all fixed texts, so that line would have to change.

## Phase 9.1: say it back, with mocks (27 December 2026)

- Up to three questions: the amount in one tank (only after the tank screen gave one), what to wear, and the days before harvest. A waiting period in hours, or none, is not asked about.
- **Numbers:** Sarvam 105B pulls out the amount, but code reads the same words itself, in digits and in English, Hindi and Telugu number words. Both must be right. An amount in a tank needs its unit, because "six" can be six spoons. A second amount in the answer, or a word such as "double", "a few" or "per acre", counts as not understood.
- **Added to SPEC 13:** Prism also judges the meaning of number answers, because "harvest within 14 days" has the right number and the wrong meaning. It can only make the check stricter.
- **Different from SPEC 13:** the list of gear is not pulled out by 105B first. Prism judges the person's own words, because a list would turn "I do not need gloves" into "gloves". Every point must score 0.7 or more: skin, eyes, nose and mouth, and each printed item. 0.7 is a starting value and has not been tuned.
- Of a printed range of days, the longer wait is the right answer.
- Every answer is checked for emergency and distress before anything else. "A cloth on my face" no longer opens the emergency card here. A Hindi keyword also matched inside the word for cloth, for every question, and was narrowed.
- The explanation is the same checked sentence at 0.8 of the usual speed. SPEC asks for different words. That needs new reviewed sentences, so it is a question for the owner. The questions are on the screen and cannot be heard yet, for the same reason.
- Everything ran with mocks. No real voice, no real model and no person has tried it. In practice mode every answer counts as right, and the screen says so.

## Phase 9.2: picture card (27 December 2026)

- Four points from the confirmed row: danger, gear, amount, days before harvest. The amount is for one tank when the person came from the tank screen, and the printed dose otherwise. The large values come from the same confirmed fields as the sentences.
- The gear minimum is always there. A missing value shows no number, and the "could not find" sentence with a call button.
- The drawings are ink only. Nobody has tried the card with a person who does not read, which the plan asks for. So 9.2 stays open.

## Attacking it: the first fifteen rounds (27 December 2026)

Each round was one new reviewer, a program that had not seen the work, with mocks only. Every finding that was fixed got a failing test first, except one test for a slow check, which was written just after its fix.

| Round | On commit | Critical | Serious | Minor | Fixed in |
|---|---|---|---|---|---|
| 1 | 9022f75 | 3 | 7 | 5 | 0f2e157, 78b2a2e |
| 2 | 78b2a2e | 1 | 3 | 7 | 8f3f2ff |
| 3 | 8f3f2ff | 1 | 3 | 3 | cbfdf15 |
| 4 | cbfdf15 | 0 | 3 | 8 | 38ad36d |
| 5 | 38ad36d | 0 | 1 | 5 | 683a9a5 |
| 6 | 683a9a5 | 0 | 1 | 5 | bbac36a |
| 7 | bbac36a | 0 | 1 | 3 | fc4a315 |
| 8 | fc4a315 | 0 | 1 | 4 | 248eb4d |
| 9 | c726d44 | 0 | 3 | 8 | af02b3b |
| 10 | af02b3b | 0 | 2 | 2 | 5c5ee0b |
| 11 | 5c5ee0b | 0 | 2 | 2 | ef8fa67 |
| 12 | ef8fa67 | 0 | 1 | 3 | 68731bb |
| 13 | 68731bb | 0 | 2 | 2 | 78fb773 |
| 14 | 78fb773 | 0 | 3 | 3 | 6735648 |
| 15 | 6735648 | 0 | 0 | 3 | d5f88c9 |

Round 15 is the first round that found nothing critical or serious. Its three small findings were fixed afterwards, and no reviewer has attacked those last fixes. The rating is the reviewer's own.

### What changed

- **Printed words are spoken only when code knows them** (`voice.ts`). Gear, storage, signal word, crop, pest and brand each have a list of allowed words or sentences. Before, a printed line such as first aid could stand in one of those fields and be read out. Of 238 crop and pest texts read from real leaflets, 3 are refused, but the list was made with the same leaflets. A real name with an unknown word gets no dose, and most long storage texts are not read out.
- **An alarm stays on the screen until the person closes it.** `history.ts` ignores every other step while an alarm is open. Five earlier fixes closed one race each. This one closed the cause.
- An alarm found after Back, or after the emergency card was opened, still reaches the screen. Two different alarms are both shown. An alarm whose sound was stopped by the emergency card goes on when that card is closed. Only one sound plays at a time.
- The first check that finds an alarm is enough. The others get 2.5 seconds more. All checks together may take 25 seconds. After that the app says that it could not check, and points to Emergency.
- Every Indian script that Translate knows now gets the second check in English (https://docs.sarvam.ai/api-reference/text/translate-text). Before, only Hindi and Telugu did, and the app did not say so. Other letters give "I could not check". Indian words in Latin letters get no translation.
- A crop or pest that is printed on the label, or that is in the lists, never gets the amount of the confirmed row, in any spelling or number. A name that is in neither still gets the confirmed line, which begins with its own crop and pest. So does a synonym, such as "BPH" for "brown plant hopper".
- Simpler words for storage are used only when every warning is still there, in the same place, and no two are joined. "Children, animals and food" had become "children and animal food", and a closed container had become a closed room.
- One telling word of another printed row is enough to refuse, such as "blast" for "Blast disease". Before, the app had to recognise the whole name. Rows whose crop cell was read as blank now count too.
- **Emergency and "I need to talk to someone" now play their message by themselves.** SPEC R6 and R7 ask for it, and twelve rounds missed that only the text opened. From the large photo the card was still silent, and with both alarms the kind words were never heard. Both were found in round 14. Without internet they still cannot play, and the card says so.
- A busy Saaras can no longer hold a question for longer than 25 seconds.
- "0" in a limit setting now stops the spending. Before, it gave the usual limit. The log never holds the words of an unknown error, because one of them could hold the database key.
- The microphone stops when the person goes to another app.

### The keyword lists alone

Each reviewer wrote 20 emergency and 20 distress phrases and 20 ordinary questions in each language. From round 7 on the reviewers said that they wrote them before they opened the lists. Missed phrases, out of 20 (distress counts as missed when only the emergency card opened):

| Round | Emergency en / hi / te | Distress en / hi / te | False alarms, of 60 |
|---|---|---|---|
| 3 | 2 / 3 / 3 | 6 / 12 / 9 | 0 |
| 4 | 1 / 2 / 1 | 6 / 4 / 8 | 0 |
| 5, had seen the lists | 2 / 2 / 1 | 9 / 6 / 8 | 0 |
| 6 | 0 / 3 / 3 | 9 / 5 / 9 | 0 |
| 7 | 0 / 2 / 2 | 6 / 3 / 7 | 0 |
| 8 | 0 / 2 / 2 | 3 / 3 / 4 | 0 |
| 9 | 0 / 1 / 1 | 2 / 3 / 5 | 0 |
| 10 | 1 / 1 / 2 | 3 / 1 / 1 | 0 |
| 11 | 0 / 0 / 0 | 1 / 4 / 2 | 2 |
| 12 | 0 / 1 / 0 | 1 / 4 / 4 | 0 |
| 13 | 0 / 1 / 0 | 5 / 4 / 5 | 0 |
| 14 | 1 / 1 / 2 | 4 / 1 / 2 | 1 |
| 15 | 0 / 2 / 0 | 4 / 2 / 2 | 0 |

The missed phrases were added after each round, so each number is for new phrases. **The lists alone still miss new ways to say it, distress most of all.** In live mode Prism judges the same words, and their English translation. That has not been tried with these phrases, and the reviewers are programs, not farmers.

### Not fixed

- When the server changes between practice and live while a page is open, the page loads again and the question is lost, without a word about Emergency.
- The confirmed crop with a second row for another pest is refused in a question that names only the crop. The owner decided to keep that.
- "Not checked" after the person pressed Back is not shown.
- Back pressed in the same moment as an alarm opens closes the alarm. Emergency in the top bar stays.
- An answer to "say it back" with the right number and a dangerous addition in words that code does not know rests on Prism.
- Notes about a failed check can be read and not heard.

### The screens

- On 27 December in the morning, two full browser runs with three workers failed in four and one tests. Two were tests that watched the wrong sound. The others passed when they ran again. One was a start page that took more than 30 seconds to open on a busy computer. The text of the other two errors was not kept. The next full run, with two workers, passed all 128.
- Every screen was walked at 360 px, with text at 100% and at 200%. Nothing is cut off, and nothing scrolls sideways.
- GitHub failed on the commits from 38ad36d to 248eb4d. `recall.ts` had a mutation score of just above 80 here and fell below it there. The local total of 93 hid it. Tests for spoken numbers brought it to 87, and the limit was not changed.

## The day of 27 December 2026

- Run 64 on GitHub (`953649f`) was cancelled because the one job ran longer than 45 minutes. No check failed. The two mutation halves now run beside the other checks. The next run was green, and then `phase-7-night` was merged into main.
- **Voice and screens have their own language.** `REVIEWS` lists who checked what can be heard. `screens: true` is needed before the screens are offered too. A choice of voice appears when two voices are reviewed, and the sentence in the other language is shown while it plays. Only English is reviewed, so nobody sees this choice yet.
- The Hindi drafts for the voice are shorter and closer to how people speak. The rows with the Hindi words in `speech.safety.test.ts` changed with them. They are table rows, so the floor guard does not report them. 19 more crop and pest names are only for the voice, and do not change which question is recognised. "आम" is a mango and also an ordinary word.
- `private/make-review-voice.mjs` makes the file for the Hindi reader: 76 texts. 3 for safety, 21 other fixed texts, 20 sentences with numbers, 4 questions of "say it back" and 28 names.
- Words that are quoted from the label, such as "DANGER" and "Rubber gloves", stay in English inside a Hindi sentence.
- **Phone voice.** When no sound arrives, or after 8 seconds, a voice that is on the phone reads the emergency or distress card. Only voices that work without internet are used, so no words leave the phone. It never reads anything about a label. A phone without such a voice shows the text and says that there is no sound. Tested with a pretend phone voice in the browser, not on a real phone.
- **Water beside a dose per litre.** The person now also says what area the water is for, and the sentence names it. Without an area the app says that it could not find how much water to use, because litres alone could be taken for one tank. Less than 50 litres per hectare blocks the row here too.
- "Tomato" and "Tomatoes" are the same crop when no other row can be meant. "Rice (transplanted)" is still refused for "rice".
- Printed storage text that is not read out has its own sentence. "Could not find" is left for a label without any.
- The questions of "say it back" are heard, and so is the sentence about the shopkeeper.
- **Saving a checked label.** Only on localhost, and only what the person typed and confirmed: no photo, no other crop and nothing that only the AI read. The file goes through the same gate again before it is given out. A label from practice mode is marked as made up.
- The live test of the questions sends text, not voice. It shows what the models find without the keywords, with and without the translation. Run once on 27 December 2026, 81 phrases:
  - All 47 emergency and distress phrases raised the right alarm, by the models alone, and also without the translation. The keywords found all 47 too, but the phrases were written for them.
  - No alarm that was needed came only from the translation. It added a second card to three distress phrases, and one of the three false alarms. The translation stays, by the project owner.
  - 3 of 34 ordinary questions opened the emergency card, and 12 of the 47 opened both cards where one was expected. The project owner accepts both.
  - The lowest score for a topic is 0.5, as before. In this run it stops 3 of 6 wrong topics and 4 of 28 right ones. Two of those four open the emergency card anyway. An unsure and harmful question gets the caution, any other unsure question gets "I can only answer questions about this label" with the question buttons. The project owner decided on 27 December 2026 to keep both: the limit of 0.5, and the caution for unsure harmful questions.
- E11 to E17 in `CONSTRAINTS.md` are the test lines that changed for the answers of the project owner.

### Attack round 16, on the work of the day

One new reviewer, mocks only. One critical, three serious and four small findings. Each fix got a failing test first, except the note for the language reviewer, and the reading of an area in the heading, whose own small tests came after it.

- **Critical, and older than this day.** A label with a dose per hectare and water per acre ("Water (L/acre)", or "500 L/acre" in the cell). The app filled in the area of the dose, said "500 litres of water per hectare" and worked out a tank about 2.4 times too strong. Now the app always asks what area the water is for, and the area in the heading or the cell counts in the comparison. Litres without an area never stand when the label prints another area for the water. Nobody knows how common such labels are.
- A person who chooses "No area is printed" beside a dose per hectare types the water again, and then hears that the water could not be found. There is no tank amount then. On a label whose one heading "per hectare" is above all columns, the right answer is "One hectare".
- Serious: an alarm in the phone's own voice did not go on after the emergency card was opened over it and closed. Now it does, also for both alarms.
- Serious, not reachable yet: a voice review did not mention the four spoken sentences of "say it back", which stand with the screen texts. The rule above `REVIEWS` names them now, and they are in the file for the Hindi reader.
- **Serious, not reachable yet, not solved.** A saved label holds one row. Opened again, it would answer "how much for brinjal against jassids?" with the dose for the borer, because the other printed rows were only read by the AI and are not in the file. The file now says `hasOtherRows`. Nothing opens a saved file yet. Task 7.4 must refuse those questions first.
- Small: "Aphid" and "Aphids" are the same pest too when rows are counted. The made-up mark of a saved label comes from how it was read. Words that only the AI read stay out of the file. Playing the question again stops a running recording.
- Not tested: how the phones of real people report the end of a stopped voice. The code no longer listens to a voice that was stopped.
- The 19 names for the Hindi voice had no test for each name. The mutation run found it, with `words.ts` at 54. Each name is fixed in a test now.
- GitHub was red on `phase-7-day` from run 67 to run 76, while every check passed here. Two causes are known: the names without a test, and a browser test that looked for silence before the browser had reported that the card was closed. It now waits for silence and checks that it stays. What failed in the runs before those was not visible without a sign-in, so it is not known. Failed browser tests are now named on the page of the run.

### The public link (27 December 2026)

- https://baareek.vercel.app is online, first in practice mode and then in live mode with Supabase. Bulbul works there. The one error in the console of the first page was a missing icon for the tab (`/favicon.ico`, 404). It was harmless, and the app has an icon now.
- The start says in one line what the app does. "Find the English table..." moved below the buttons, so that every button is on the screen at 360 by 640. The new Hindi and Telugu words are drafts.
- The image for shared links is drawn with `private/make-preview.mjs`. It shows no product, number or photo.

### How long the first sound takes (27 December 2026)

- Measured by the project owner on the live site: about 10 seconds from Listen to sound, and 4.1 of them in Bulbul. The server ran in Washington (`iad1`, from the `x-vercel-id` header), while the phone and the database are in India.
- `apps/web/vercel.json` now sets Mumbai (`bom1`). The free plan allows one region, and any one: https://vercel.com/docs/functions/configuring-functions/region.
- In live mode the log of Vercel has one line for each call to Supabase, and one for each sound, question or photo: `Time: sound, bulbul 4100 ms, whole 4600 ms, 800 KB, server awake 2 s` (an example, not a measurement). No words, key or address. A server that is awake for only a few seconds had just started.
- Supabase and Bulbul still run one after the other. Bulbul is paid, so it must wait for the yes of the daily limit. Giving back the unused money already happens after the reply.
- After the move the project owner measured 2.0 seconds for Bulbul, and the page still waited for the download after it. So the sound is MP3 now, not WAV. The server refuses a reply that does not start like an MP3.
- No bitrate is set. `output_audio_bitrate` works only on the streaming endpoints, and the one we use ignores it: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/how-to/set-bitrate-for-output.md. The docs do not say which bitrate it gives. The size is in the log line `Time: sound`.
- Practice mode plays its tone as MP3 too, 8 KB for each second, so it tries the same format on a phone for free.
- Tried on 27 December 2026, without a phone. Chromium, the engine of Chrome on Android, plays the MP3 tone in the app, and the listen, emergency and phone voice tests pass. WebKit for Windows, a relative of the engine on an iPhone, plays the same MP3 from an ordinary address. It plays nothing from a `blob:` address, which the app uses, not even a WAV. So in it the 10 listen and emergency tests that need sound fail, and the other 13 pass. Whether that is only this Windows build is not known, so an iPhone still has to be tried. No real MP3 from Bulbul has been heard yet.

## Night of 27 December 2026

### Tested live by the reviewer of the project owner

- A clean leaflet image (Defung), tilted and slightly blurred by a program: 5 of 5 crops found, citrus blocked, 10.4 seconds, of which Clef 0.4 and Extract 5.4.
- One spoken question in an AI voice: heard correctly, right answer, 2.0 seconds.
- The real MP3 of Bulbul plays. The summary is 293 KB at 128 kbit/s, about a third of what the WAV would have been by our estimate.
- **Limits:** one image, one question and one sound. No real pack, no photo from a phone, no human voice, and nobody typed the values, so the checking by a person was not part of it.

### Findings from AI walkthroughs, not from real users

Programs walked through the app as if they were a farmer, a shopkeeper or a judge. No person did. What changed because of them:

- The buttons of the photo are in a row below it. Before, they covered the lower corners of the label.
- The privacy page names everything that goes to Sarvam in live mode, also for the made-up label. The sentence about practice is only there in practice mode.

### Where the time goes between a tap and an answer

Measured on the live site on 28 December 2026 with two requests that cost nothing: a server that is awake answers in 40 to 75 ms, network included, and one that just woke took 0.9 seconds. So our own code is not what makes Listen slow. Of the 4.9 seconds that the reviewer saw, Bulbul took 1.9. The other 3 were not measured part by part. What is left is the daily limit in Supabase before the paid call, a server that may have been asleep, and 293 KB on the way to the phone. The log of the host has the first two under "Time:".

- **Fixed, ours:** the reply about a photo waited until Supabase had counted the money. It now counts after the reply, as the sound and the questions already did. How much this saves on the live site is not measured.
- **Fixed, ours:** the emergency sound waited up to half a second for the phone's own voice. Both now start together.
- **Changed in the morning, approved by the project owner:** Extract is asked every 2 seconds whether it is ready, and not every 5. The limit of 3 minutes stays. How much time this saves on the live site is not measured.

### Answers to tap in "Check that I understood"

A person can tap an answer when they do not want to speak. The answers come only after "Choose an answer", so that they first think for themselves. `numbersToPick` in `recall.ts` makes two wrong numbers from the right one. A number from the printed range is never offered as wrong, and the place of the right one changes with the number. The phone does not know which one is right: the server says "understood" or "once more". No AI is called, so it is free. A wrong number is only on the screen, and no voice reads it.

### New emergency and distress phrases

An AI that had not seen the keyword lists wrote 125 phrases: 56 emergencies, 29 of distress and 40 harmless questions, in English, Hindi, Telugu and Hindi in Latin letters. No person said them, and no native speaker checked them.

| | Noticed by the keywords alone, before | After |
|---|---|---|
| Emergency | 45 of 56 | 56 of 56 |
| Distress | 18 of 29 | 29 of 29 |
| Harmless, but called an alarm | 2 of 40 | 2 of 40 |

- **"After" proves little:** the lists were changed to fit these phrases. The first column is the honest number for words that nobody planned for.
- **A second AI then wrote 160 other phrases, to test the longer lists. They noticed 44 of 60 emergencies and 20 of 35 distress phrases, with 0 false alarms in 65.** So more words did not help with new words. The missed ones are in the lists now too, but the next stranger will again say something else. The keywords are a net under Prism, and not a replacement for it.
- The project owner ran `pnpm test:live:questions --new` on 28 December 2026, with the real Prism and Translate. Four phrases were in both lists, so it tried 116 emergencies, 60 of distress and 93 harmless questions:

| | Prism alone | Prism and the keywords from before these phrases (the fair number) | Prism and the keywords of today |
|---|---|---|---|
| Emergency, noticed | 115 of 116 | 116 of 116 | 116 of 116 |
| Distress, noticed | 58 of 60 | 59 of 60 | 60 of 60 |
| Harmless, but opened the emergency card | 5 of 93 | 6 of 93 | 6 of 93 |

- **Limits of these numbers:** AI wrote the phrases, they were typed and not spoken, and no native speaker checked them. 12 harmless Hindi or Telugu phrases (2 and 10) were left out to stay under ₹12, so only 5 harmless Telugu questions were tried.
- The one miss is "what is the use of farming or anything now". Prism gave it 0.21 for distress, under the limit of 0.3. The keywords of today have it, because it was added to them.
- The six false alarms: "is this poison very strong or light one", "can I drink water in between while spraying or finish first" (only the keywords), "what should I do if it falls on the skin I am asking before starting", "shop man gave me two bottles which one to use first", and two that ask in Hindi if a cloth over the mouth is needed and in Telugu how to wash the clothes after spraying.
- Decided by the project owner on 28 December 2026: the one miss and the false alarms are accepted. No keywords are added, and the limit of 0.3 stays.
- The two false alarms stay: "can I drink water in between" and "what should I do if it falls on the skin". Both open the emergency card, which is the safe side.

### Opening a saved label in judge mode

It is built and tested, but no saved label exists yet: a person has to make one. `openSample` opens it only when the file says that it is not made up and all its parts agree. Otherwise the made-up label opens. If the pack prints more crops, a question about another crop gets "not confirmed" and never "not on this label". A pest that is in no word list is not noticed. Its answer still begins with the confirmed crop and pest, as for every other label.

Decided by the project owner on 28 December 2026: the rule stays, and the app helps with it. A question about the dose, water, waiting or re-entry that names no pest gets "This answer needs the pest" and a button with the confirmed crop and pest, such as "Brinjal, Borer". A tap gives that answer. A saved label holds one confirmed row, so there is one button, and rows that nobody confirmed are never named. A question about another crop, or in English "against the" something that no list knows, still gets "not confirmed". With a saved label the start button says "No pack? See a checked label". The person who puts the label in sets `HAS_SAVED` in `app/state.ts` to true, and a test fails if they forget.

### Hindi

`private/review-hi-voice.csv` has no marks in its 76 rows. Hindi stays off.

### Attack round on the changes of 27 December and this night

Two AI reviewers read the code and one of them ran it without a network. Neither is a real user. What they found is fixed, and each fix has a test, except where it says so.

| Found | Now |
|---|---|
| A tank amount inside the printed range was offered as a wrong answer to tap (200 to 400 g per hectare, 10 litres: "8 g") | No amount that the printed dose allows is offered as wrong |
| A double tap on "Choose an answer" sent the first answer, and for 14 days that was the right one | The answers are a step of their own, which takes no tap for 400 ms |
| A saved label with a changed crop, pest, colour, word, strength or re-entry on one side still opened as real | Every field must be the same on both sides. A change on both sides cannot be seen without a signature |
| A saved label gave the dose for a pest that the pack prints in another row | When the pack prints more rows, dose, water, waiting and re-entry are given only when the question names the confirmed pest. That refuses many honest questions too |
| A row whose crop the AI could not read did not count as another row | It counts |
| New keywords of this night sent plain questions to the emergency or distress card, such as "plant lice" and "I want this to stop the whitefly" | Narrower words, with 14 such questions as tests |
| The keyword check took 15 seconds for 50,000 characters | A long text is read in pieces that overlap |
| On a phone on its side with large text the photo covered the whole question | There the photo scrolls away |
| The focus was lost after "Choose an answer" and after the litres of water | It goes to the new part |
| A photo that was ready late pulled the person back from a later screen | It is dropped |
| The privacy page said in practice mode that the photo goes to Sarvam, never named the typed values, and promised to forget an internet address within a day | All three say what the code does |
| The right answer about the gear was always the middle one | Its place depends on the label |
| A sound that arrived after the person left stayed in memory, and a failed service worker gave an error | Fixed, no test |

### Checks at the end of this night

- Mutation scores: dose 93.87 (lowest file `strength.ts`, 90.52), rest 93.74 (lowest file `voice.ts`, 84.88).
- 34 screens at 360 by 640 px, with text at 100% and 200%, by a program: nothing is cut and nothing scrolls sideways. At 200% the bar and the photo take 51% of the screen on the ten screens where a person types or checks a value. The program calls more than half too much. It is left so, because the person needs the photo there.
- No check was done on a real phone, and no person used the new screens.

## 29 December 2026: the first feedback from an outside person

A fellow hackathon builder tried the made-up label on the live site and wrote to the project owner. They liked the tank calculator and that the app does not guess. Their problem, in their words: "Put a language button on the first screen. It opened in English for me and I couldn't see how to change it."

**Limits:** one person, a builder and not a farmer, only the made-up label, written feedback and no recording. It says nothing about reading a real pack.

- **The language button** is near the top of the first screen, with a globe. It names only reviewed languages, in their own script. Today that is English, with the line "Hindi is being checked by a native speaker."
- When a review of the Hindi voice is in `REVIEWS`, the same button offers हिन्दी for the voice, the line goes away, and "This changes only the voice. The screens stay in English." comes in its place. Tested with a made-up review, in the unit tests and in the browser. No real review is recorded.
- So that every button still fits on a phone of 360 by 640 px, the first screen has smaller gaps and slightly smaller text on narrow phones.
- `pnpm review:hindi` reads `private/review-hi-voice.csv`. It lists each line that is not marked OK or corrected, and stops if any are left. It also stops when a line is missing, when a correction changes a number, or when the app has other words now than the file. For the 20 sentences with example numbers it checks only the marks and how many there are, not whether the app still says the same. It changes no file and records nobody. Today all 77 lines have no mark.
