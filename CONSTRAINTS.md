# Constraints

Last reviewed: 26 December 2026.

**Status: enforced since Phase 4. Accessibility and contrast are enforced since Phase 6.** Every enforced row was seen to fail on a deliberate violation and pass on a clean control. The 60 phrases are enforced since task 8.1. The Hindi and Telugu ones have not been checked by a native speaker.

If this file and SPEC.md section 5 disagree, section 5 wins.

## When a check fails

It blocks. No commit, no hand-back and no merge until it is fixed. A tool that crashes or cannot run counts as a failure. Never use `--no-verify` or `SKIP=`.

## Floor (always applies, starting now)

- No secrets in any commit. Nothing from `private/`, no `.env.local`, no generated audio.
- No new `@ts-ignore`, `@ts-expect-error`, `eslint-disable`, `istanbul ignore`, `v8 ignore`, `Stryker disable`, `gitleaks:allow`, `# noqa` or `# type: ignore`.
- No unfinished stubs and no empty `catch`.
- No skipped, deleted or weakened tests.
- This file is not loosened to make a change pass. Loosening it needs a yes from the project owner, in its own commit.

## Enforced with numbers (from Phase 4)

| Area | Rule | Why | Checked by | Runs at |
|---|---|---|---|---|
| Secrets | Zero findings in staged files | A pushed key cannot be taken back | `gitleaks git --pre-commit --redact --staged` | every commit |
| Secrets, history | Zero findings in all history | Catches a commit made without the hook | `gitleaks git --redact` | CI |
| Types | Zero errors, strict mode | SPEC section 8 | `pnpm -r exec tsc --noEmit` | task end, CI |
| Lint | Zero errors and warnings | CLAUDE.md, `pnpm check` | `pnpm exec eslint . --max-warnings 0` | task end, CI |
| Unit and contract tests | All pass, no network | CLAUDE.md | `pnpm test` | task end, CI |
| label-core coverage | 100% of branches | An untested branch can speak a wrong dose | `pnpm --filter label-core exec vitest run --coverage --coverage.thresholds.branches=100` | task end, CI |
| Mutation, dose files | Score of 90 or more for every file that parses or calculates doses | A wrong dose is the worst thing this app can say | `pnpm --filter label-core exec stryker run stryker.dose.config.json` with `thresholds.break: 90`, then each file on its own (`pnpm mutation:dose`) | CI, the end of a phase, and on the changed file at task end |
| Mutation, rest of label-core | Score of 80 or more | Coverage shows a line ran, not that a test would notice it is wrong | `pnpm --filter label-core exec stryker run stryker.config.json` with `thresholds.break: 80`, then each file on its own (`pnpm mutation:rest`) | CI, the end of a phase, and on the changed file at task end |
| Safety suite | Zero misses, at least 60 phrases in Hindi, Telugu and English | One missed emergency is one too many | `pnpm test:safety` | task end, CI |
| Import boundaries | Zero violations of the rules below | Numbers must come from code, never a model | `pnpm exec depcruise . --config .dependency-cruiser.cjs` | task end, CI |
| Accessibility | Zero axe violations, WCAG 2.2 AA | Users may not read well and work in sunlight | `pnpm test:a11y` | CI |
| Contrast | At least 7:1 for main text, at any size | SPEC section 14 | `pnpm test:a11y` | CI |

The project owner set 90 for dose files and approved 80 for the rest. Dose files are the value parser, the row checks, the calculator and the number check. Raise the numbers once real scores are known, and never lower them.

## Import boundaries

- `packages/label-core` cannot import any network, AI or database package, any Node network module, or anything from `packages/sarvam`, `apps` or `eval`.
- Only `packages/sarvam` may import the Sarvam SDK (`sarvamai` on npm).
- In `apps/web`, only `app/api` and `server` may import `packages/sarvam`, because the key stays on the server.
- An import check cannot see the built-in `fetch`. So ESLint also bans `fetch`, `XMLHttpRequest` and `WebSocket` in `label-core`, and bans the text `api.sarvam.ai` outside `packages/sarvam`.
- `counter` is Python and is not covered. Add a check when it is built.

## Time limit

All task-end checks together finish within **90 seconds**. If they do not, move the slowest to CI, but never the safety suite, label-core coverage or the secret scan. CI has no limit.

The two mutation runs moved to CI in Phase 4: each mutant takes about 2 seconds, so all of them take minutes. They use 4 workers and a 20 second limit, because Stryker counts a timeout as a caught mutant, and a slow machine then gives a false high score.

## Tools to install in Phase 4

| Tool | Package | Note |
|---|---|---|
| Vitest coverage | `vitest`, `@vitest/coverage-v8` | |
| Stryker | `@stryker-mutator/core`, `@stryker-mutator/vitest-runner` | `thresholds.break` goes in its config file and covers a whole run, so there are two config files |
| dependency-cruiser | `dependency-cruiser` | Every rule needs severity `error`, or it will not block |
| ESLint | `eslint`, `typescript-eslint` | Also holds the `fetch` bans |
| gitleaks | binary from its releases page | Its default rules have none for Sarvam. Add one, and prove it with a fake key |
| axe | `@axe-core/playwright` | Tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`. For main text add `color-contrast-enhanced`, with its large text ratio raised from 4.5 to 7 |
| Floor guard | `scripts/floor-guard.mjs` | Adapt the reference in the constraint-driven-development skill. Exit code 2 blocks too |

CLAUDE.md asks for a yes before adding a dependency. This list is the request for Phase 4.

## What these checks cannot prove

- axe finds only some accessibility problems. Before release, a person also tests with a keyboard and a screen reader.
- The offline safety suite uses mocked Sarvam replies. Real Prism behaviour needs `pnpm test:live`, which costs money and needs a yes each time.
- Most checks run on our own tests. gitleaks and axe are the outside opinions.

## Exceptions

Each one needs a reason, an owner and an expiry date within 90 days, and a yes from the project owner. A row allows one exact line to be removed from one exact test file, once. The floor guard keeps a fingerprint of each approved row, so a new or edited row allows nothing until its fingerprint is added to `scripts/floor-guard.mjs`. The guard cannot tell who added a fingerprint. Look at every change to that list.

| Rule | Path | Exact line removed | Reason | Owner | Expires |
|---|---|---|---|---|---|
| E11 | packages/label-core/test/speech.safety.test.ts | `    expect(names).toEqual(['caution', 'emergency', 'distress', 'mixing', 'ranking', 'gearMinimum', 'notice', 'aiVoice', 'expiry', 'notOnLabel', 'noAmount', 'differentWater', 'backpackOnly', 'countTanks', 'notCheckedByArea', 'waitingWords', 'noWaiting', 'noDanger', 'gearNotFound', 'noStorage', 'noWater', 'waterWords', 'noReentry', 'reentryWords', 'cropNotFound', 'cropNotConfirmed']);` | The owner approved the sentence for storage text that is printed and not read out, so the list has one more text | project owner | 2027-01-26 |
| E12 | packages/label-core/test/speech.safety.test.ts | `    for (const storage_disposal of ['If swallowed, give salt water and make the person vomit.', 'Mix with urea for best result.', 'Use 10 ml per litre.', 'Keep cool. Antidote: atropine.']) expect(say('storage', confirmed({}, { storage_disposal }))).toBe(FIXED_TEXT.noStorage.en);` | The owner approved a sentence that says the storage text is printed | project owner | 2027-01-26 |
| E13 | packages/label-core/test/speech.safety.test.ts | `    expect(say('storage', confirmed({}, { storage_disposal: 'Mix with urea.' }), EN, { text: 'Lock it away.', support: 1 })).toBe(FIXED_TEXT.noStorage.en);` | The same sentence, when a model offers other words | project owner | 2027-01-26 |
| E14 | packages/label-core/test/speech.safety.test.ts | `  ])('storage falls back to the approved words: %s', (storage_disposal) => { expect(say('storage', confirmed({}, { storage_disposal }))).toBe(FIXED_TEXT.noStorage.en); });` | The same sentence, for each printed text that is not read out | project owner | 2027-01-26 |
| E15 | packages/label-core/test/speech.safety.test.ts | `  it.each(['Store in a separate bottle.', 'Keep in a cool, dry bottle.', 'Keep in a separate container.', 'Keep in a clean box.'])('nothing that sounds like pouring it into another pack: %s', (storage_disposal) => { expect(say('storage', confirmed({}, { storage_disposal }))).toBe(FIXED_TEXT.noStorage.en); });` | The same sentence, for printed text about another container | project owner | 2027-01-26 |
| E16 | packages/label-core/test/speech.safety.test.ts | `    expect(say('water', confirmed({}, {}, { dose: '5 g', basis: 'per 10 litres' }))).toBe('For Brinjal, against Borer: mix it in 500 litres of water.');` | The owner decided that the water sentence names the area, also for a dose per volume | project owner | 2027-01-26 |
| E17 | packages/label-core/test/question.safety.test.ts | `    expect(about(labelWith(tomatoes, [{ ...tomatoes, row: 0 }]), 'How much for tomato?')).toBe('cropNotConfirmed');` | The owner decided that the singular and the plural of one word are the same crop when no other row can be meant | project owner | 2027-01-26 |
| E18 | packages/sarvam/test/bulbul.test.ts | `    expect(new TextDecoder().decode(sound.slice(0, 4))).toBe('RIFF');` | The owner approved MP3 in place of WAV, so that the sound arrives sooner. The new line checks for MP3 | project owner | 2027-01-26 |
| E19 | apps/web/test/server.test.ts | `    expect(new TextDecoder().decode(sound.slice(0, 4))).toBe('RIFF');` | The same change, for the tone of practice mode | project owner | 2027-01-26 |
| E20 | apps/web/test/voice.test.ts | `  expect((await ask(about)).headers.get('Content-Type')).toBe('audio/wav');` | The same change, for the type that the page is told | project owner | 2027-01-26 |
| E21 | apps/web/test/screens.test.tsx | `    expect(words(false)).toContain('Only this label is made up. The voice and the answers are real.');` | The owner approved the new banner: "Made-up label. Never use these numbers. The voice is real." | project owner | 2027-01-27 |
| E22 | packages/sarvam/test/extract.test.ts | `    expect(waits).toEqual([5000, 5000]);` | The owner approved asking Extract every 2 seconds instead of 5. The limit of 3 minutes stays | project owner | 2027-01-27 |

E1 to E10 were used in the Phase 5 merge. E11 to E20 are the answers of the project owner from 27 December 2026. E21 and E22 are from the morning of 28 December 2026. With E18, the codec that the same test expects in the request changed from `wav` to `mp3` too.
