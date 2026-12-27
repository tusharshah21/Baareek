# Plan

Source: `SPEC.md`. Tasks, checks and progress are in `tasks/todo.md`. `packages/label-core` (Phase 4) and `packages/sarvam` with its first three adapters (Phase 5) are built and merged. The app (Phases 6 and 7) is in `apps/web`.

## The goal and the deadline

Submissions close at the end of 29 December 2026. Phase 7 must end in something you can submit, so it comes before everything else. Target: Phase 7 finished by the end of 27 December, which leaves two days for fixes and the submission. That is a target worked back from the deadline, not an estimate.

- **Needed to submit:** all of Phases 4 to 7, except 5.3, 6.8 and 6.11.
- **Makes it stronger:** 5.3, 6.8, 6.11 and everything from Phase 8 on. F5, F6, F9, F10 and F12 are "must have" for version 1 in SPEC section 4, but they come after the first submission. If they are not finished, the README says so.

## Order

```
4.1 gates > 4.3 values > 4.4 row checks > 4.8 blind entry > 4.6 speech gate > 4.7 fixed text
                       > 4.5 calculator
6.1 core rules > 6.6      6.2 app > 6.3 photo > 6.4 read > 6.5 type > 6.6 confirm > 7.1 hear > 7.2 calculate
6.4 > 6.7 daily limit > 7.5                               7.3 emergency > 7.4 judge mode > 7.5 submit
6.9 your real pack > 6.10 a person's live run
7.5 > 5.3 > 8.1 > 8.2 > 6.8 publish > 9 say it back
6.8 > 6.11 > 10 offline > 14 counter
7.5 > 11 design     6.8 > 12 study     8 and 10 > 13 attack > 15 release
```

One task at a time, failing test first, one commit per task. Each phase ends with its "You can see" line shown to you, `pnpm check` and `pnpm test:safety` passing, and the report block.

If time runs short after Phase 7, do Phase 8 first, because asking a question aloud is the clearest gain. Then 9, 11, 10.

## Decisions

- The person types dose values before seeing the reading (blind entry), because people tend to accept pre-filled values.
- Dose rules live only in `label-core`, so one set of tests covers the app, the offline pack and the study.
- The four adapters that only Phases 8 and 9 use wait until then (5.3).
- Judge mode uses a real label that a person checked through the app. It is saved as a file in the repo, and the server signs or verifies it. No program types its values.
- Emergency works offline in Phase 7. Everything else offline waits for Phase 10.
- Phase 11 improves the look. The basics (diamond colours, large targets, contrast, sound) are followed from the first screen.

## What only you can do

| What | Needed by |
|---|---|
| Say yes to the tool list in `CONSTRAINTS.md` | start of Phase 4 |
| Read the fixed safety text | end of Phase 4 |
| Say yes to each live Sarvam run, after seeing the estimate | Phase 5 on |
| Create the Supabase account and project (steps below), and say yes to the tables | 6.7 |
| Photograph at least one real pack with its leaflet: front, dose table in English, the same table in Hindi or Telugu, precautions. No people in the photo | 6.9 |
| Confirm that pack's critical fields as the reviewer, or name someone who can | end of Phase 6 |
| Native speaker checks of the emergency card, distress message, templates and crop and pest names, for Hindi and for Telugu. Without this, that language stays hidden (R12) | Phase 7 |
| Get a written yes from Sarvam to store audio in the app for offline use, or a person's recordings of the emergency and distress messages | Phase 7 |
| Dial 112 only as its rules allow, and test-dial 1800 116 117, 1800-180-1551 and 14416; confirm the Kisan Call Centre hours | Phase 7 |
| Create the Vercel account, add the keys there, and say yes to deploying | Phase 7 |
| Fill in and send the hackathon submission, and record its video if the rules ask for one | Phase 7 |
| Ask the native speaker about the suspicious names in `docs/NOTES.md` | Phase 7 |
| Record questions and said-back answers in each language, with consent | Phase 8.3 |
| Photograph at least 30 products in shops with permission, and find a second person to type the values | Phase 12.1 |
| Find at least 15 consenting adults | Phase 12.2 |
| Say yes to the second model review | Phase 13.1 |
| Provide the Arduino UNO Q | Phase 14 |
| Find the official Gazette copy of G.S.R. 368(E) | Phase 15 |

## Phase 6 decisions

- **This visit first, library second.** The visit needs no database, so all of it can be built and tried on a phone with mocks. Before the first submission Supabase only holds the daily limit. Publishing for other people comes after 8.2.
- **The server decides.** The phone sends the signed reading and the person's answers. The server runs them through the same gate again, so a changed page cannot make the app say something else.
- **Two photos, two readings.** The dose table gives the crop rows. The front of the pack gives the brand, strength, diamond and signal word. Each can be taken again alone. Without the front, the app says that it could not find the danger level.
- **The phone makes the photo smaller before sending it**, because Vercel accepts at most 4.5 MB in one request (https://vercel.com/docs/functions/limitations). The right size is checked on real photos in 6.9.
- **Published labels are written only by the server**, after `label-core` says yes. Nobody can write to those tables from a phone, not even a reviewer.
- **Plain CSS, no Tailwind and no Dexie yet.** A handful of screens do not need them. The project owner agreed.

## Supabase setup (you, before 6.7)

Never paste a key or password into chat. Sources: https://supabase.com/docs/guides/api/api-keys, https://supabase.com/docs/guides/api/securing-your-api, https://supabase.com/docs/guides/auth/general-configuration and https://supabase.com/docs/guides/platform/regions. Button names can change.

1. Make an account at https://supabase.com and a new project on the Free plan. Region: **South Asia (Mumbai), ap-south-1**. It cannot be changed later. Save the database password in your password manager. The app does not use it.
2. Data API settings (https://supabase.com/dashboard/project/_/integrations/data_api/settings): turn **Automatically expose new tables** off.
3. Authentication, Sign In / Providers (https://supabase.com/dashboard/project/_/auth/providers): turn **Allow new users to sign up** off. Keep Email on, and set the minimum password length to 12.
4. Not before 6.8: Authentication, Users (https://supabase.com/dashboard/project/_/auth/users): **Add user**, and create the reviewer with an email and a password, already confirmed.
5. Settings, API Keys (https://supabase.com/dashboard/project/_/settings/api-keys): copy a secret key (`sb_secret_`) into `.env.local`. The publishable key is not needed before 6.8. Do not use the older `anon` and `service_role` keys.
6. Read `apps/web/server/daily_spend.sql`. If you agree with it, paste it into the SQL Editor and run it, then run the checks at its end. It makes only the daily limit table and its function, so do not make any by hand.
7. Not before 6.8: add the reviewer's user ID to the `reviewers` table, with a line you will get in 6.8.

A Free project is paused after 1 week without activity. Open it before the judging.

`.env.local`, in `C:\open\Baareek`, never committed:

| Name | Value | Seen by the browser |
|---|---|---|
| `SARVAM_API_KEY` | already there | no |
| `READING_SIGNING_KEY` | random, made on your machine (needed from 6.4) | no |
| `SUPABASE_URL` | the project URL | no |
| `SUPABASE_SECRET_KEY` | `sb_secret_...` | never. It passes every access rule |

This makes the signing key without showing it (PowerShell):

```powershell
cd C:\open\Baareek
node -e "require('fs').appendFileSync('.env.local', '\nREADING_SIGNING_KEY=' + require('crypto').randomBytes(32).toString('hex') + '\n')"
```

## Putting it online with Vercel (you, 7.5)

The app is online in practice mode since 27 December 2026: https://baareek.vercel.app. Live mode is not on. These steps come from the Vercel docs. Sources: https://vercel.com/docs/monorepos, https://vercel.com/docs/functions/configuring-functions/region, https://vercel.com/docs/environment-variables/sensitive-environment-variables and https://vercel.com/docs/functions/configuring-functions/duration. Button names can change.

1. Merge `phase-7-night` into `main` when you are happy with it. Vercel publishes `main`.
2. Make an account at https://vercel.com with your GitHub account. Check that the terms of the free Hobby plan fit a hackathon entry.
3. **Add New, Project**, and import `Baareek`.
4. **Root Directory**: press Edit and choose `apps/web`. If there is an option to include files outside this folder, leave it on, because the app uses `packages/`. Framework: Next.js. Leave the build and install commands as they are.
5. **Environment Variables**, for Production. Choose the type Secret for the keys.

| Name | Value | First deploy (practice) | Live |
|---|---|---|---|
| `READING_SIGNING_KEY` | 64 hex characters, new ones, not the ones on your computer | needed | needed |
| `SARVAM_LIVE` | `yes` | leave out | needed |
| `SARVAM_API_KEY` | your key | leave out | needed |
| `SUPABASE_URL` | the project URL | leave out | needed |
| `SUPABASE_SECRET_KEY` | `sb_secret_...` | leave out | needed |
| `RUPEES_PER_DAY` | for example `50` | leave out | choose it |

6. Press **Deploy**. If the install stops at `git config core.hooksPath`, set the Install Command to `pnpm install --ignore-scripts`.
7. **Settings, Functions, Function Regions**: choose Mumbai (`bom1`), near your phone and your database. The usual one is in the USA. Deploy again.
8. Check it in a private window on your phone: the start opens, **No pack? Try a made-up label** works, Emergency opens, and flight mode still opens Emergency. If Vercel asks you to log in, use the production address, or look at **Settings, Deployment Protection**.
9. Only then turn on live mode: run the SQL first, add the other settings, and deploy again. If one is missing, every page gives an error and the log names the missing setting.
10. Try one photo with live mode on. Look at the daily total in Supabase, and at your credits in Sarvam. To stop paying at once, remove `SARVAM_LIVE` and deploy again.

Reading a photo took up to 26 seconds in our tests. The limit is 300 seconds on the Hobby plan.

This makes a new signing key and copies it, without showing it (PowerShell):

```powershell
node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))" | Set-Clipboard
```

## Risks

| Risk | What we do |
|---|---|
| No native speaker in time | Release English only and say so. Weakens the main idea, so ask now |
| Real photos read worse than the clean print tested so far | Try your pack at the start of Phase 6, before building the review screen |
| A clean but wrong number passes every check | Human review of every critical field; damage tests in 4.4; Phase 13 |
| Sarvam does not answer about offline audio | A person records the two emergency messages |
| Public link runs up Sarvam costs | Rate and daily spend limits in 6.4 and 6.7, before the link is public |
| Too little time | Stop at Phase 7 and submit. Nothing after it blocks submission |

## Every requirement has a task

| Requirement | Tasks |
|---|---|
| F1 photos | 6.3 |
| F2 read into fields | 5.1, 6.4 |
| F3 confirm critical fields | 4.8, 6.5, 6.6 |
| F4 spoken summary | 7.1 |
| F5 ask a question | 8.2 |
| F6 say it back | 9.1 |
| F7 tank calculator | 4.5, 7.2 |
| F8 emergency screen | 7.3 |
| F9 shop library | 6.8, 6.11 |
| F10 offline labels | 10.1, 10.2 |
| F11 judge mode | 7.4 |
| F12 accuracy report | 12.1 |
| S1 Arduino counter | 14.1 |
| S2 more languages | 15.1 |
| R1 label only | 4.6, 7.1, 8.2 |
| R2 no guessing | 4.3, 4.6, 13.1 |
| R3 critical fields need a human | 4.6, 4.8, 6.1, 6.6, 13.1 |
| R4 numbers from code | 4.7, 8.2, 13.1 |
| R5 batch and expiry never reused | 4.6, 7.1 |
| R6 emergency fixed text | 4.7, 7.3, 8.1 |
| R7 distress | 4.7, 7.3, 8.1 |
| R8 no danger rankings | 4.7, 8.1 |
| R9 no unsafe permission | 4.7, 7.1, 8.1 |
| R10 say what it is | 4.7, 7.1 |
| R11 text on a photo is data | 6.4, 13.2 |
| R12 reviewed languages only | 4.7, 15.1 |
| R13 no unchecked crop and pest names | 4.7 |
