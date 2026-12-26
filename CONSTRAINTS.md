# Constraints

Last reviewed: 26 December 2026.

**Status: enforced since Phase 4, except three rows.** Every other row was seen to fail on a deliberate violation and pass on a clean control. Not enforced yet: accessibility and contrast (no screens until Phase 6), and the 60 phrases in the safety suite (task 8.1; the suite itself runs and blocks).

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
| E1 | packages/label-core/test/calculator.test.ts | `    expect(tank('500', '500', 15, null)).toEqual({ amount: 15, unit: 'ml', isLowerOfRange: false, byArea: null, byWater: 15 });` | The owner decided: no amount when tanks per acre is unknown | project owner | 2026-12-29 |
| E2 | packages/label-core/test/calculator.test.ts | `    expect(tank('101-102', '100', 15, null)).toMatchObject({ byWater: 15.15, amount: 15 });` | The same decision, for a dose range | project owner | 2026-12-29 |
| E3 | packages/label-core/test/speech.safety.test.ts | `    expect(names).toEqual(['caution', 'emergency', 'distress', 'mixing', 'ranking', 'gearMinimum', 'notice', 'aiVoice', 'expiry', 'notOnLabel', 'noAmount']);` | Four approved texts were added to the list | project owner | 2026-12-29 |
| E4 | packages/label-core/test/speech.safety.test.ts | `    expect(tank(confirmed(), 15, 99)).toBe(FIXED_TEXT.noAmount.en);` | Wrong water now has its own approved text | project owner | 2026-12-29 |
| E5 | packages/label-core/test/speech.safety.test.ts | `    expect(FIXED_TEXT.expiry.en).toBe('Check the expiry date on your bottle.');` | The owner approved the word pack instead of bottle | project owner | 2026-12-29 |
| E6 | packages/label-core/test/speech.safety.test.ts | `    expect(offeredLanguages()).toEqual([]);` | English becomes available once its review is recorded | project owner | 2026-12-29 |
| E7 | packages/label-core/test/speech.safety.test.ts | `    for (const topic of ['water', 'waiting', 'reentry', 'danger', 'storage'] as const) expect(say(topic, bare)).toBe(FIXED_TEXT.notOnLabel.en);` | The owner approved a separate sentence for each missing topic, because 'not on this label' could be heard as safe | project owner | 2027-01-26 |
| E8 | packages/label-core/test/speech.safety.test.ts | `    expect(say('gear', bare)).toBe(FIXED_TEXT.gearMinimum.en);` | The owner approved a separate sentence for each missing topic, because 'not on this label' could be heard as safe | project owner | 2027-01-26 |
| E9 | packages/label-core/test/speech.safety.test.ts | `    expect(Speech.answer({ label: confirmed(), row: 7, topic: 'dose', language: EN }).text).toBe(FIXED_TEXT.notOnLabel.en);` | The owner approved a separate sentence for each missing topic, because 'not on this label' could be heard as safe | project owner | 2027-01-26 |
| E10 | packages/label-core/test/speech.safety.test.ts | `    expect(say('storage', confirmed({}, { storage_disposal: null }), EN, { text: 'Lock it away.', support: 1 })).toBe(FIXED_TEXT.notOnLabel.en);` | The owner approved a separate sentence for each missing topic, because 'not on this label' could be heard as safe | project owner | 2027-01-26 |
