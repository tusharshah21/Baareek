# To do

## Phase 4: tests for the dose table checks

Wrong rows that can pass the checks in SPEC 10.2. Write each as a failing test first, using made-up products, not Maizoate, Agfan or Gamely. "Code" means a general rule should reject it. "Part" means code catches some cases. Whatever code cannot catch must reach the reviewer without being pre-selected as matching.

- [ ] Wrong digit or decimal in the dose: 200 read as 2000 (code: strength equation)
- [ ] Wrong unit from the heading: ml read as L (part)
- [ ] Wrong area basis: acre read as hectare, or basis missing and assumed (part)
- [ ] Cell's own basis lost: "200 ml/100 lit. water" read as 200 ml per hectare (code, if the raw text survives)
- [ ] Column shift: water in the dose field, waiting period in the water field (code)
- [ ] A.I. and formulation doses swapped (code: strength equation)
- [ ] Wrong waiting period: 14 read as 4, or "7-" and "7 10", which the checks do not look at today (part)
- [ ] Re-entry hours or spray interval read as the waiting period (part)
- [ ] Dose from the row above or below (part: boxes must share a row)
- [ ] Crop filled down past the end of a merged cell (part)
- [ ] Range shortened with no dash left: "150-200" read as "150" (part)
- [ ] Cut range in another form: "150- g", "150 to", minus sign, long dash, "-200" (code: whole value must parse)
- [ ] Lost dash in another form: "500 1000 L", "500/1000", a line break, native digits (code: whole value must parse)
- [ ] Numbers joined: "10-15" read as "1015" (part)
- [ ] Blank dose, unit, water or waiting period (code)
- [ ] Printed row missing from the result (part: compare row counts)
- [ ] Two printed rows merged into one (part)
- [ ] Row split in two complete-looking rows, invented, or duplicated (part)
- [ ] Wrong crop that is not blank (part: reviewed word list)
- [ ] Wrong, partial or missing pest (part)
- [ ] Native digit misread: ४ read as 5 (part)
- [ ] Condition or footnote dropped: "nursery only" (part)
- [ ] Wrong water volume or water basis (part)
- [ ] False agreement because rows were paired wrongly between languages (code: one-to-one pairing)
- [ ] Row from another table or product in the photo (part)
- [ ] All languages lose the same dash or digit, so the cross-check agrees (seen in Phase 1)
- [ ] Only one language read: the row shows "not cross-checked", never "passed"

Right rows that must not be rejected without a clear reason:

- [ ] "-" printed to mean none
- [ ] "1 000" printed with a space
- [ ] Crop printed once for several pests
- [ ] A complete second row for the same crop after a cut row
- [ ] Same value written differently: "10-15" and "10 to 15", "500" and "५००", "1 L" and "1000 ml"
- [ ] Languages that print different values: send to the reviewer with that reason
- [ ] One missing row in one language must not reject every row after it

## Later

- Strength equation: A.I. dose should be close to formulation dose times printed strength. Liquids need a tolerance because strength can be by weight and dose by volume.
- Ask the reviewer to type dose, unit, basis and waiting period before seeing the reading, because people tend to accept pre-filled values.
- Test the checks on new products and real phone photos before trusting them.
- Test crop, enlargement and instruction one at a time.
