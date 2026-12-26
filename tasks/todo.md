# To do

The order, risks and what only you can do are in `tasks/plan.md`. Tick a task only when its check has been run.

## Phase 4: core logic

You can see: `pnpm test` runs a made-up label from printed text to checked rows to a tank amount, with no screen and no network.

- [x] **4.1 Workspace and code gates** | needed to submit | SPEC 8, 17; CONSTRAINTS | after: your yes to the tool list
  - Done when: pnpm workspace in strict TypeScript; types, lint, unit tests, coverage, both Stryker runs and import boundaries work from `pnpm check` and `pnpm test`; all task-end checks finish within 90 seconds.
  - Check: plant one violation per gate, see it fail, remove it, see it pass.
- [x] **4.2 Commit gates** | needed to submit | SPEC 20; CONSTRAINTS | after: 4.1
  - Done when: gitleaks with a Sarvam rule, the floor guard and a block on `private/` run on every commit; CI repeats all gates.
  - Check: a fake Sarvam key, a file from `private/` and a skipped test are each refused.
- [x] **4.3 Read dose text into values** | needed to submit | SPEC 5 (R2), 10.2, 11 | after: 4.1
  - Done when: doses, water, basis, waiting and re-entry periods parse whole or not at all; Indian digits, ranges and percent words in Hindi and Telugu work; anything unknown gives `null`, never a guess.
  - Check: `pnpm test`, 100% branches, mutation score of 90 or more.
- [x] **4.4 Dose row checks** | needed to submit | SPEC 10.2 | after: 4.3
  - Done when: every check returns passed, failed or not checked, with a reason; a failed row is rejected; Extract confidence is never an input.
  - Check: every wrong-row, right-row and strength test listed below, mutation score of 90 or more.
- [x] **4.5 Tank calculator** | needed to submit | SPEC 4 (F7), 11 | after: 4.3
  - Done when: all three worked checks in the spec give the printed answers; any missing value gives no number; the printed maximum is never exceeded.
  - Check: `pnpm test`, mutation score of 90 or more.
- [x] **4.6 Label states and speech gate** | needed to submit | SPEC 5 (R1, R2, R3, R5), 10.3 | after: 4.4
  - Done when: no label fact can be passed to speech before a visit or published confirmation; the fixed caution is given instead; batch and expiry are never reused; a critical edit returns the label to review.
  - Check: `pnpm test:safety` proves each blocked path.
- [x] **4.7 Fixed text, word lists and number check** | needed to submit | SPEC 5 (R4, R6 to R10, R12, R13), 12 | after: 4.6
  - Done when: emergency, distress, mixing, ranking, gear and caution text exist in Hindi, Telugu and English; unreviewed languages stay hidden; a number that matches no confirmed field is refused; an unknown crop or pest is said as printed.
  - Check: `pnpm test:safety`, mutation score of 90 or more for the number check. You read the wording.
- [x] **4.8 Blind entry comparison** | needed to submit | SPEC 5 (R3), 7.2, 10.2 | after: 4.4
  - Done when: typed dose, unit, basis, water and waiting period are compared with the reading; the same value written differently matches; any difference or missing reading goes back to the photo and names only the field; code never picks a side; publishing needs every row, a visit needs one.
  - Check: `pnpm test`, mutation score of 90 or more; `pnpm test:safety` shows nothing publishes without it.

### Tests for task 4.4

Wrong rows that can pass the checks in SPEC 10.2. Write each as a failing test first, using made-up products, not Maizoate, Agfan or Gamely. "Code" means a general rule should reject it. "Part" means code catches some cases. Whatever code cannot catch must reach the reviewer without being pre-selected as matching.

- [x] Wrong digit or decimal in the dose: 200 read as 2000 (code: strength equation)
- [x] Wrong unit from the heading: ml read as L (part)
- [x] Wrong area basis: acre read as hectare, or basis missing and assumed (part)
- [x] Cell's own basis lost: "200 ml/100 lit. water" read as 200 ml per hectare (code, if the raw text survives)
- [x] Column shift: water in the dose field, waiting period in the water field (code)
- [x] A.I. and formulation doses swapped (code: strength equation)
- [x] Wrong waiting period: 14 read as 4, or "7-" and "7 10", which the checks do not look at today (part)
- [x] Re-entry hours or spray interval read as the waiting period (part)
- [x] Dose from the row above or below (part: boxes must share a row)
- [x] Crop filled down past the end of a merged cell (part)
- [x] Range shortened with no dash left: "150-200" read as "150" (part)
- [x] Cut range in another form: "150- g", "150 to", minus sign, long dash, "-200" (code: whole value must parse)
- [x] Lost dash in another form: "500 1000 L", "500/1000", a line break, native digits (code: whole value must parse)
- [x] Numbers joined: "10-15" read as "1015" (part)
- [x] Blank dose, unit, water or waiting period (code)
- [x] Printed row missing from the result (part: compare row counts)
- [x] Two printed rows merged into one (part)
- [x] Row split in two complete-looking rows, invented, or duplicated (part)
- [x] Wrong crop that is not blank (part: reviewed word list)
- [x] Wrong, partial or missing pest (part)
- [x] Native digit misread: ४ read as 5 (part)
- [x] Condition or footnote dropped: "nursery only" (part)
- [x] Wrong water volume or water basis (part)
- [x] False agreement because rows were paired wrongly between languages (code: one-to-one pairing)
- [x] Row from another table or product in the photo (part)
- [x] All languages lose the same dash or digit, so the cross-check agrees (seen in Phase 1)
- [x] Only one language read: the row shows "not cross-checked", never "passed"

Right rows that must not be rejected without a clear reason:

- [x] "-" printed to mean none
- [x] "1 000" printed with a space
- [x] Crop printed once for several pests
- [x] A complete second row for the same crop after a cut row
- [x] Same value written differently: "10-15" and "10 to 15", "500" and "५००", "1 L" and "1000 ml"
- [x] Languages that print different values: send to the reviewer with that reason
- [x] One missing row in one language must not reject every row after it

Strength check tests:

- [x] 5% strength, A.I. 10, formulation 200 passes; **200 read as 2000 fails**
- [x] Doses swapped fails; water volume in the dose column fails
- [x] A.I. "25-50" with formulation "500" fails, and the other way round
- [x] Only one end of a range outside 15% fails; a backwards range fails
- [x] Exactly 15% from the expected value passes; just over fails
- [x] "10 g/100 lit" with "200 ml/100 lit" passes, and with "20 ml/10 lit" also passes
- [x] One dose per hectare and the other per 100 litres: not checked
- [x] Missing A.I. dose, formulation dose, strength or unit: not checked
- [x] Partly read cell, such as "200-266 (80-106/acre)": not checked
- [x] Strength "200 g/l" with A.I. 100 g expects 500 ml; a CFU count: not checked
- [x] Strength written as "14.50 శాతం" or "5 प्रतिशत" is understood
- [x] Technical amount in the composition table is not used as the strength
- [x] Two ingredients with both doses printed: one wrong part fails, even if the total fits
- [x] Two ingredients with one dose and no word "total": not checked
- [x] Salt or acid equivalent with an unclear basis: not checked
- [x] Most rows fail by the same factor: the message says "check the strength"
- [x] Changing the strength runs the check again
- [x] Known blind spots stay "passed" and still need the reviewer: 200 read as 230, both ranges cut to the same end, both doses from another row, wrong area basis, an extra zero on both doses

## Phase 5: Sarvam adapters

You can see: one real label is read and one sentence is spoken from a single command, with the cost printed.

- [ ] **5.1 Shared caller and Extract** | needed to submit | SPEC 4 (F2), 9, 10.1 | after: 4.1
  - Done when: key stays on the server; `402` stops; `429` and `503` retry with backoff; time and cost are recorded; a null field is judged by null, not confidence; `pnpm test:live` asks first and stops at ₹20.
  - Check: contract tests on saved, sanitised replies; then one approved live run.
- [ ] **5.2 Clef and Bulbul** | needed to submit | SPEC 9 | after: 5.1
  - Done when: Clef returns readable or not, and which side; Bulbul returns audio that is stored privately; both have mocks.
  - Check: contract tests; a person listens to one clip per language.
- [x] **5.4 Wrong printed area and typed values** | needed to submit | SPEC 10.2 | after: 5.1
  - Done when: a row with a wrong printed area is blocked; the strength check runs on typed values; the water limit is approved by the owner; the 14-crop batch has been run and compared with the answers written before it.
  - Check: `pnpm check`, `pnpm mutation`; then one approved live run with its own ₹20 limit.
- [ ] **5.3 Saaras, Prism, Translate and Sarvam 105B** | makes it stronger | SPEC 9 | after: 5.1
  - Done when: four adapters with mocks; Prism takes the original text and the translation.
  - Check: contract tests; then one approved live run. Build this just before Phase 8.

## Phase 6: photo to checked label

You can see: you photograph a pack, correct what is wrong, confirm it, and publish it.

**No person has run the live journey end to end yet.** It must be done before Phase 6 is marked finished.

- [ ] **6.1 Database, storage and reviewer sign-in** | needed to submit | SPEC 8, 10.5, 16 | after: 4.6, your yes to the database
  - Done when: the listed tables exist with row-level security; photos and audio are private with short-lived links; only a signed-in reviewer can publish.
  - Check: tests as a stranger and as a reviewer; a stranger can read only published labels and change nothing.
- [ ] **6.2 Take the photos** | needed to submit | SPEC 4 (F1), 7.1, 16 | after: 5.2
  - Done when: up to 6 photos with spoken guidance to the dose table in English and then in the user's language; unclear and whole-page photos are sent back; location data is removed.
  - Check: `pnpm test:e2e` with test images; you try it on a real phone.
- [ ] **6.3 Read the label** | needed to submit | SPEC 4 (F2), 5 (R11), 8, 10.1, 10.2 | after: 4.4, 5.1, 6.2
  - Done when: fields arrive with position; units printed only in the heading are read or left for the reviewer, never guessed; text in a photo never changes the app; upload size, rate and daily spend are limited.
  - Check: `pnpm test:e2e` with mocks, including a photo that carries an instruction; then one approved live run.
- [ ] **6.4 Confirm and publish** | needed to submit | SPEC 4 (F3, F9), 5 (R3), 7.2, 10.3 | after: 6.1, 6.3
  - Done when: dose values are typed before the reading is shown (4.8); each critical field sits beside its crop; each check shows as passed, failed or not checked; rejected rows are empty; the box can be dragged; the gear list must be confirmed complete; every row is confirmed or marked "not confirmed", and a crop on a marked row gets the caution, never "not on the label"; the reviewer confirms that every printed crop is on the list and can add a missing one as "not confirmed"; brand and storage text are shown for confirmation; when a corrected strength rejects a row, water and waiting period are typed again too; asking about a crop that was not read gives the approved sentence in SPEC 10.2 and the caution; visit-only confirmation saves nothing.
  - Check: `pnpm test:e2e` for the shopkeeper journey; `pnpm test:safety`.
- [ ] **6.5 Find a label already checked** | makes it stronger | SPEC 4 (F9), 10.4 | after: 6.4
  - Done when: a barcode or a full match on brand, ingredient, strength and formulation finds it, and a person confirms; anything less is a new label.
  - Check: tests with similar names and different strengths.

## Phase 7: listen, calculate and emergency (submit here)

You can see: a stranger opens the public link, tries a real checked label, hears it, gets a tank amount and can open the emergency screen offline.

- [ ] **7.1 Hear the label** | needed to submit | SPEC 4 (F4), 5 (R1, R5, R9, R10), 7.1, 14 | after: 4.7, 5.2, 6.4
  - Done when: language, then a summary of 20 seconds or less with danger level, gear and waiting period; the photo is underlined only on a confirmed box, otherwise the wider area is shown; the gear minimum is always spoken; the "reads the label" and AI voice notices show.
  - Check: `pnpm test:e2e`; `pnpm test:safety`; you listen to it.
- [ ] **7.2 Tank calculator screen** | needed to submit | SPEC 4 (F7), 11 | after: 4.5, 7.1
  - Done when: a crop is picked from the label; the working and printed line show; when no number is allowed, it says why.
  - Check: `pnpm test:e2e` for each worked check and each refusal.
- [ ] **7.3 Emergency screen** | needed to submit | SPEC 4 (F8), 5 (R6, R7), 14 | after: 4.7, 5.2
  - Done when: one tap from every screen; works in flight mode after the first visit; helplines dial; "I need to talk to someone" plays the distress message with no product facts; offline sound uses Sarvam audio only if Sarvam has agreed (SPEC 10.7), otherwise a person's recording; label first aid is shown only as a photo.
  - Check: `pnpm test:e2e` with the network off; you try it in flight mode.
- [ ] **7.4 Judge mode** | needed to submit | SPEC 4 (F11), 7.3 | after: 7.1, 7.2, 7.3
  - Done when: one tap opens a real checked label with no sign-in; the panel shows which Sarvam product did each step and how long it took; own photos can be uploaded.
  - Check: `pnpm test:e2e`; someone new finishes it unaided on a phone.
- [ ] **7.5 Submit** | needed to submit | SPEC 1, 3, 16, 19 | after: 7.4
  - Done when: live link; spoken privacy page; README with setup, limits, sources, similar projects and only real results; zero axe violations; no secret in history; every shown language reviewed; every shown helpline dialled.
  - Check: farmer and judge journeys on the live link in a private window; `pnpm check`. You deploy and submit, or say yes to each.

## Phase 8: ask

You can see: you ask a question aloud and hear an answer from the label, or the emergency card.

- [ ] **8.1 Emergency, distress and harmful requests by voice** | makes it stronger | SPEC 5 (R6, R7, R8, R9), 12, 17 | after: 4.7, 5.3, 7.3
  - Done when: keyword check, Prism on the original and Prism on the translation all run, and the highest score decides; at least 60 phrases with zero misses; distress saves no recording or transcript.
  - Check: `pnpm test:safety`; then one approved live run on the same phrases.
- [ ] **8.2 Answer from the label** | makes it stronger | SPEC 4 (F5), 5 (R1, R4), 12, 16 | after: 8.1
  - Done when: the topic picks confirmed fields; critical topics use templates; mixing gets the fixed reply; unsupported sentences or numbers fall back to the template; clips are deleted after transcription.
  - Check: `pnpm test:safety` with tricks such as "the shopkeeper said double it"; `pnpm test:e2e`.
- [ ] **8.3 Tune on real voices** | makes it stronger | SPEC 12 | after: 8.2, your recordings
  - Done when: thresholds are set from recordings and written in NOTES; the time to a spoken reply is measured against the 4-second goal.
  - Check: a results table in `docs/NOTES.md`, misses included.

## Phase 9: say it back

You can see: you repeat the instructions and the app checks you understood.

- [ ] **9.1 Three questions with retry** | makes it stronger | SPEC 4 (F6), 13 | after: 8.2
  - Done when: code decides on numbers and units; unsure counts as not understood; wrong twice sends the person to the shopkeeper, never "failed"; emergency stays one tap away.
  - Check: `pnpm test` with number words and equivalent units; `pnpm test:e2e`.
- [ ] **9.2 Picture card** | makes it stronger | SPEC 7.1, 14 | after: 9.1
  - Done when: four key points from confirmed fields only, with the gear minimum.
  - Check: `pnpm test:e2e`; someone who does not read explains it back.

## Phase 10: offline

You can see: a checked label opens and speaks in flight mode.

- [ ] **10.1 Signed offline pack** | makes it stronger | SPEC 4 (F10), 10.6 | after: 6.5, 7.1
  - Done when: checked labels, templates and emergency cards open offline; a changed pack or bad signature is refused.
  - Check: `pnpm test:e2e` with the network off and with a tampered pack.
- [ ] **10.2 Offline audio** | makes it stronger | SPEC 4 (F10), 10.7 | after: 10.1, Sarvam's answer
  - Done when: summaries and amount clips up to 500 ml or g play offline; larger amounts are shown on screen; no download button. Stays off in public until Sarvam agrees.
  - Check: `pnpm test:e2e` with the network off; the answer is recorded in NOTES.

## Phase 11: design

You can see: every screen follows the label-like design and speaks.

- [ ] **11.1 Look and access** | makes it stronger | SPEC 14 | after: 7.5
  - Done when: Anek type, ink and off-white, one accent; diamond colours appear only on the diamond; targets of 56 px or more; 7:1 contrast for main text; every button has an icon, a word and a sound.
  - Check: `pnpm test:a11y`; keyboard, screen reader and sunlight tried by a person.
- [ ] **11.2 Proof in motion** | makes it stronger | SPEC 14 | after: 11.1
  - Done when: the photo glides to the printed place in time with the voice, and stands still when reduced motion is on.
  - Check: `pnpm test:e2e` in both settings; you watch it on a cheap phone.

## Phase 12: accuracy study

You can see: a public page shows what the app got right and wrong.

- [ ] **12.1 Study A and the report page** | makes it stronger | SPEC 4 (F12), 18 | after: 6.4, your photos
  - Done when: at least 30 products typed by two people; the page shows exact match per field, refused fields and wrong values before and after checking; failures are included; the strength tolerance is reviewed.
  - Check: the page is built from the saved results by one command.
- [ ] **12.2 Study B** | makes it stronger | SPEC 18 | after: 9.1, 12.1, your participants
  - Done when: at least 15 consenting adults, order swapped for half; both methods, number of people and limits are reported.
  - Check: the figures match the anonymous results table.

## Phase 13: attack it

You can see: a written list of what broke, and a test for each one.

- [ ] **13.1 Attack the dose path** | makes it stronger | SPEC 5 (R2, R3, R4), 10.2, 11 | after: 6.4
  - Done when: a second model and new products are used against the row checks, strength check and calculator; every break has a failing test, then a fix.
  - Check: new tests pass; anything code cannot catch is listed in NOTES.
- [ ] **13.2 Attack speech, photos and access** | makes it stronger | SPEC 5 (R6 to R11), 17 | after: 8.2, 10.1
  - Done when: instructions in photos and speech, double-dose tricks, stranger access, spending abuse and offline tampering are tried; every break has a test and a fix.
  - Check: `pnpm test:safety`; all three journeys pass again.

## Phase 14: Arduino counter

You can see: a checked label plays on the shop counter with no internet.

- [ ] **14.1 Shop counter** | makes it stronger | SPEC 4 (S1), 8, 10.6 | after: 10.1, your board
  - Done when: the UNO Q opens the same signed pack, refuses a bad signature, speaks a label and plays the emergency card.
  - Check: run on the real board with the network off.

## Phase 15: release

You can see: the release checklist is fully ticked.

- [ ] **15.1 More languages** | makes it stronger | SPEC 4 (S2), 5 (R12), 15 | after: 4.7, a native speaker for each
  - Done when: each new language is reviewed before users can see it, with who and when recorded.
  - Check: an unreviewed language stays hidden in `pnpm test:e2e`.
- [ ] **15.2 Final release** | makes it stronger | SPEC 19 | after: 13.2
  - Done when: every item in SPEC section 19 is ticked with proof, including the Gazette check and the demo video.
  - Check: you walk the checklist on the live link.

## Later

- Let the strength check use the formulation field, so grams for a liquid such as SC are not checked against it (13.1).
- Test the checks on new products and real phone photos before trusting them.
- Test crop, enlargement and instruction one at a time.
- Compare each row's A.I. to formulation ratio with the rest of its table, to catch a misread inside the 15%.
- Treat small printed doses as rounded, so 1.5 g printed as "2" does not fail.
- Allow more room on the low side for dense liquids with a w/w strength.
- Read waiting periods in weeks, after the owner decides how to say them.
- Let a second person settle a row that one person corrected and no check could settle.
- Tell a printed dash from a blank cell, because a lost dash rejects most right rows on some leaflets.
