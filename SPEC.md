# SPEC.md: Love's Amazing Word Game

Implementation spec for AI agents. Read `CLAUDE.md` first (rules, architecture, conventions).
This file defines WHAT to build. `CLAUDE.md` defines HOW to behave. If they conflict, `CLAUDE.md` wins
for rules and architecture; ask the user before deviating.

**How to use this file**

1. Plan: read the whole file, then propose a plan following "Delivery plan" (section 12). Wait for approval.
2. Implement one phase per feature branch/PR. Tick the checklist items you finish.
3. Every requirement has an ID (e.g. `FR-SET-2`). Reference IDs in commit messages and tests.
4. A requirement is done only when its acceptance criteria (AC) pass and tests exist.
5. Unsure? Ask. Follow the decisions and do not guess on anything in "Open questions" (section 13).

---

## 1. Background and goal

A static web app for learning vocabulary ("glosor") from word pairs. Typical use: a school pupil or adult
learner gets a new list of word pairs each week and wants to practise it in a smooth, friendly way.
It must be **language independent**: a set is just pairs of "term A" and "term B" with two user-defined language
labels (e.g. Svenska/English, but also EspaÃ±ol/Svenska or anything else).

Hosting: GitHub Pages, https://mattiassjobergconsidse.github.io/lovesamazingwordgame/
Repo: https://github.com/mattiassjobergconsidse/lovesamazingwordgame
No backend, no accounts. All data lives in the browser (IndexedDB) and can be exported/imported.

Quality bar (important): the app should feel "smooth as silk". See section 9 (UX requirements). It must be
usable on phones (touch first) and desktop (keyboard first), and good enough to list on a CV.

## 2. Tech stack (already scaffolded)

| Area        | Choice                                                                               |
| ----------- | ------------------------------------------------------------------------------------ |
| Language    | TypeScript, strict mode                                                              |
| UI          | React 19 + Vite (static build, `base: '/lovesamazingwordgame/'` in `vite.config.ts`) |
| Persistence | IndexedDB through `idb`                                                              |
| Tests       | Vitest + React Testing Library + jest-dom (+ user-event)                             |
| Format/lint | Prettier, ESLint (`npm run lint`, `npm run format`)                                  |
| CI/CD       | `.github/workflows/deploy.yml` (lint, test, build; deploy on push to `main`)         |

Rules that follow from the stack (see `CLAUDE.md` for the full list):

- No new dependencies without asking. This explicitly includes: router, state library, i18n library,
  UI kit, animation library, CSV parser. Build these small things by hand or ask first.
- Routing: use a tiny hand-written hash router (`#/sets`, `#/train/flashcards`, ...). Hash routing is needed
  because GitHub Pages has no SPA fallback. Ask before adding a router library.
- Styling: plain CSS (CSS modules or one stylesheet per component), CSS variables for theme. No CSS framework.
- i18n: hand-written typed dictionaries (`sv`, `en`), see FR-I18N.

## 3. Domain model

All types live in `src/types.ts`. IDs are strings from `crypto.randomUUID()`. Timestamps are epoch ms numbers.

```ts
type Direction = "AtoB" | "BtoA";

interface WordSet {
  id: string;
  name: string; // mandatory, trimmed, 1..60 chars, editable, unique (case-insensitive)
  langA: string; // label, e.g. "Svenska", 1..30 chars, editable
  langB: string; // label, e.g. "English", 1..30 chars, editable
  langACode?: string; // optional BCP-47 tag for speech (NH-2), e.g. "sv-SE"; defined now to avoid a later migration
  langBCode?: string; // optional BCP-47 tag for speech (NH-2), e.g. "en-GB"
  createdAt: number;
  updatedAt: number;
}

interface WordPair {
  id: string;
  setId: string;
  a: string; // term in language A, trimmed, non-empty
  b: string; // term in language B, trimmed, non-empty
  // Optional alternatives accepted as correct answers, e.g. "big;large" -> ["large"]
  altA?: string[];
  altB?: string[];
  createdAt: number;
  updatedAt: number;
}

// Spaced repetition state, one per word pair (direction is random per presentation, not tracked)
interface WordProgress {
  pairId: string;
  setId: string;
  box: 0 | 1 | 2 | 3 | 4 | 5; // 0 = new/unseen, 1..5 = Leitner boxes
  dueAt: number; // epoch ms, next time the word is due
  correct: number; // lifetime counters
  wrong: number;
  lastSeenAt: number | null;
  streak: number; // consecutive correct answers
  lastResult?: "correct" | "wrong" | "assisted"; // latest first answer (NH-15); optional so older data still loads
}

interface Settings {
  uiLanguage: "sv" | "en";
  theme: "light" | "dark" | "system";
  activeSetId: string | null;
  directionMode: "random" | "AtoB" | "BtoA"; // default 'random'
  sessionSize: 10 | 20 | 50 | "all"; // default 20
  ignoreAccents: boolean; // default false; when true, accent-only differences count as correct (FR-WR-2)
  speechEnabled: boolean; // nice-to-have
}

// One record per set and local calendar day, used for streaks and the 14-day chart (FR-ST-1, FR-ST-3)
interface DailyActivity {
  id: string; // `${setId}:${date}`
  setId: string;
  date: string; // local date "YYYY-MM-DD"
  answered: number;
  correct: number;
}
```

Answer results used everywhere (`core/`): `type AnswerResult = "correct" | "wrong" | "assisted"`.
`assisted` = hint used or "almost" (accent difference) in Writing mode.

IndexedDB stores (db name `lovesamazingwordgame`, schema version 1):
`sets` (key `id`), `pairs` (key `id`, index `setId`), `progress` (key `pairId`, index `setId`),
`activity` (key `id`, index `setId`), `settings` (single record, key `"settings"`).
Changing this format later needs a migration (`upgrade` callback in `idb`) and user approval.

`Settings.theme` and `Settings.uiLanguage` are also mirrored to `localStorage` (by `storage/`) so `index.html` can apply
theme and `lang` before first paint (FR-THEME-1). IndexedDB is the source of truth.

Deleting a set deletes its pairs, progress and activity (in one transaction).

## 4. Architecture (applies `CLAUDE.md` principles)

```
src/
â”œâ”€â”€ main.tsx
â”œâ”€â”€ App.tsx                  # shell: header, nav, router outlet, active-set bar
â”œâ”€â”€ types.ts
â”œâ”€â”€ data/                    # bundled example set (example-sv-en.json), imported as a module
â”œâ”€â”€ i18n/                    # sv.ts, en.ts, index.ts (typed keys, t() hook), no library
â”œâ”€â”€ core/                    # PURE. No browser APIs, no I/O, no Date.now()/Math.random() (inject them)
â”‚   â”œâ”€â”€ spacedRepetition.ts  # applyResult, intervals, isDue, countDue
â”‚   â”œâ”€â”€ session.ts           # buildSessionQueue, re-queue of wrong answers, session state transitions
â”‚   â”œâ”€â”€ direction.ts         # pick direction per card (random or forced)
â”‚   â”œâ”€â”€ checkAnswer.ts       # normalisation + comparison for Writing mode
â”‚   â”œâ”€â”€ quiz.ts              # distractor selection, option shuffling
â”‚   â”œâ”€â”€ matching.ts          # round building, pair validation
â”‚   â”œâ”€â”€ shuffle.ts           # Fisher-Yates with injected rng
â”‚   â”œâ”€â”€ stats.ts             # statistics and streak calculation
â”‚   â””â”€â”€ importParse.ts       # parse CSV/JSON/pasted text into pairs (returns result + errors)
â”œâ”€â”€ storage/                 # ALL I/O: db.ts, setsRepo.ts, pairsRepo.ts, progressRepo.ts,
â”‚                            # settingsRepo.ts, exportImport.ts, speech.ts (nice-to-have)
â”œâ”€â”€ hooks/                   # useSets, usePairs, useActiveSet, useSettings, useTrainingSession, ...
â”œâ”€â”€ components/              # UI only; common/ (Button, Dialog, Toast, ...) and one folder per screen
â””â”€â”€ router.ts                # hash router
tests/                       # test setup + integration tests; unit tests sit next to files as *.test.ts
```

Dependency direction: `components -> hooks -> storage | core`. `core` imports nothing from other layers.
Randomness and time are injected: `shuffle(items, rng)`, `applyResult(progress, result, now)`.
Components never call IndexedDB directly. Errors from storage surface as a user-visible toast (translated).

## 5. Screens and navigation

Hash routes:

| Route                                                                       | Screen                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `#/`                                                                        | Home (`HOME-1`, done): greeting; a "Practise today" card with the daily goal ring, streak, due and new words, a "Practise now" button and shortcuts to the hardest words and last mistakes; all mode cards; daily goal (setting dailyGoal: 5, 10, 15, 20, 30 or 50 answers, default 10; older stored settings without it read as 10); mastered and 7-day accuracy |
| `#/sets`                                                                    | Set list: create, open, duplicate, delete, choose active                                                                                                                                                                                                                                                                                                          |
| `#/sets/:id`                                                                | Set editor: name, language labels, word pairs table (add/edit/remove), import/export                                                                                                                                                                                                                                                                              |
| `#/train`                                                                   | Mode picker (Flashcards, Quiz, Matching, Writing) for the active set                                                                                                                                                                                                                                                                                              |
| `#/train/flashcards`, `#/train/quiz`, `#/train/matching`, `#/train/writing` | Training modes                                                                                                                                                                                                                                                                                                                                                    |
| `#/stats`                                                                   | Statistics for the active set                                                                                                                                                                                                                                                                                                                                     |
| `#/settings`                                                                | UI language, theme, direction, session size, export/import all, reset                                                                                                                                                                                                                                                                                             |

Global, always visible: a compact **active set bar** (set name, word count, "Change" button). On phones it is hidden while a session or game runs.

## 6. Functional requirements

### 6.1 Sets (`FR-SET`)

- `FR-SET-1` Create a set with a mandatory name and mandatory language labels A and B (empty fields with translated placeholders,
  e.g. "Your language" and "Language you're learning"; the last used labels are pre-filled for convenience).
  AC: Save is disabled while name or a label is empty/whitespace; inline error shown; duplicate name rejected (case-insensitive).
- `FR-SET-2` Rename a set and edit language labels at any time. AC: changes persist and update everywhere immediately.
- `FR-SET-3` Delete a set with confirmation dialog stating the set name and the number of words. Deletes pairs, progress and activity.
  AC: if it was active, active set becomes null and the user is prompted to choose one.
- `FR-SET-4` Duplicate a set ("Copy of ..."), progress is NOT copied.
- `FR-SET-5` Multiple sets can exist; the list shows name, language labels, word count, last practised, due count.
- `FR-SET-6` Add/edit/remove word pairs in a set. Inline editing in a table/list; adding is keyboard-friendly
  (Enter in the last field saves and moves to the next empty row; Tab moves between A and B). Changes autosave.
  Empty rows are not saved. Leading/trailing whitespace trimmed. A duplicate pair (same `a` and `b`, case-insensitive) is saved
  but marked with a warning and a one-click "Remove duplicate" action.
  AC: removing a pair offers Undo via toast (5 s) before it is final. Editing a pair's text keeps its progress.
- `FR-SET-7` Optional alternative answers per pair, entered separated by `;` (e.g. `big; large`). First value is the main term. Used for answer checking (6.5) and shown on flashcard back.
- `FR-SET-8` Bulk add: paste multiple lines (`term<TAB>translation`, `term;translation` or `term - translation`) into a textarea; preview before import; invalid lines are listed.
- `FR-SET-9` Search/filter pairs inside a set (client-side). Needed once a set has > 20 words.

### 6.2 Active set (`FR-ACT`)

- `FR-ACT-1` At most one set is "active" at a time. Before any training feature starts, an active set must be selected.
  AC: opening `#/train/*` with no active set opens a set-picker dialog; after choosing, training continues.
  AC: minimum words per mode: Flashcards and Writing >= 1, Quiz >= 2 (FR-QZ-3), Matching >= 2 (FR-MT-4). Below the minimum the mode
  button is disabled with a clear message and a link to the set editor.
- `FR-ACT-2` Active set persists across reloads (`Settings.activeSetId`). Changing it is possible from the active set bar everywhere.

### 6.3 Training session rules (`FR-TRN`), shared by ALL four modes

- `FR-TRN-1` Words come from the **whole active set** (no manual subset selection).
- `FR-TRN-2` **Order is decided by spaced repetition, not random** (see 7). A session = up to `sessionSize` words
  chosen as: due words (oldest due first), then new words (box 0) in a stable-random order, then, if still short, the
  words with the lowest box ("practise anyway"). Ties are broken randomly.
- `FR-TRN-3` **Direction is random per card** (A->B or B->A) unless `Settings.directionMode` forces one. The same session UI
  must label which language is the prompt and which is the answer on every card. Exception: FR-TRN-10.
- `FR-TRN-4` The **first** answer to each word in a session updates `WordProgress` through `applyResult` (see 7) and `DailyActivity`,
  and is persisted right away (closing the tab loses nothing). Re-queued repetitions (FR-TRN-7) do not change progress again.
- `FR-TRN-5` Session end screen: one to three stars (three without a mistake or hint, two from 70 %; not for Speed Round, which has points), confetti for a perfect session or a new trophy, score, time, words to review again, "Practise mistakes" (a new session with only the wrong ones), "Back to home".
- `FR-TRN-6` Users can leave a session at any time (Esc or a Quit button) without data loss. Never show a confirm dialog: progress is already saved after each answer.
- `FR-TRN-7` Wrong answers during a session are re-queued once at the end of the same session (so the user sees them again).
- `FR-TRN-8` A progress bar ("7 / 20") is always visible.
- `FR-TRN-9` If the set has no due and no new words, the session still starts with the lowest-box words (FR-TRN-2) and the start
  screen says "Nothing due, extra practice", so the user is never blocked.
- `FR-TRN-10` (decision 2026-12-30) **A word the user forms with the keyboard or letter tiles is always in language B**, the
  language being learned, whatever `Settings.directionMode` says. This covers Writing, Hangman, Word Scramble, the Writing questions
  of the Boss Battle and typed answers in Listening. Modes where the user only picks an answer keep following FR-TRN-3.
  The set editor therefore labels the two languages "Your language" (A) and "Language you're learning" (B).

### 6.4 Flashcards (`FR-FC`)

- `FR-FC-1` Card shows the prompt side; tap/click/Space flips it (CSS 3D flip, respects `prefers-reduced-motion`).
- `FR-FC-2` After flipping, the user self-grades with two big buttons: "I knew it" (->, key `Right` or `2`) and "Not yet" (<-, key `Left` or `1`).
  Swipe right/left on touch does the same.
- `FR-FC-3` Back side shows the answer and alternatives. Language label shown small on each side.
- AC: complete a 10-card session using only the keyboard.

### 6.5 Writing (`FR-WR`)

- `FR-WR-1` Show the prompt in language A; the user types the translation in language B (FR-TRN-10) in a text field (auto-focused, Enter submits, no autocorrect/autocapitalize/spellcheck).
- `FR-WR-2` Answer checking (`core/checkAnswer.ts`): compare after normalising (trim, collapse whitespace, case-insensitive,
  Unicode NFC, strip surrounding punctuation). Accent differences are **not correct by default** (e.g. `a` vs `Ã¤`, matters for Swedish)
  but shown as "almost, check accents" with partial feedback; result `assisted` (not correct). If `Settings.ignoreAccents` is on (off by default), accent-only differences count as `correct`. Accept any of `b` / `altB` (or `a` / `altA`).
- `FR-WR-3` Feedback: correct = green + icon + brief success animation, auto-advance after ~0.8 s (or Enter). Wrong = show the correct answer
  with a diff highlight of what differed, user presses Enter/Next to continue. Offer "I was right" override button (result `correct`) for synonyms not in the list.
- `FR-WR-4` Optional hint button: reveals the next letter; using a hint gives result `assisted` (box unchanged).
- `FR-WR-5` Special-character buttons are out of scope for v1 (the OS keyboard is enough).

### 6.6 Quiz (multiple choice) (`FR-QZ`)

- `FR-QZ-1` Show the prompt and 4 answer options (1 correct + 3 distractors from other words of the active set, same direction).
  Options are shuffled. Distractors must be unique and must not equal the correct answer or its alternatives.
- `FR-QZ-2` Choose by click/tap or keys `1`-`4`. Immediate feedback (correct option green, chosen wrong option red), then, after a correct choice, auto-advance
  after ~1 s or on any key/tap. A wrong choice does not auto-advance; the user continues with Next (or any key/tap).
- `FR-QZ-3` 4 options when the set has >= 4 pairs; with 2-3 pairs use as many options as there are pairs. Below 2 pairs the mode is disabled (FR-ACT-1).

### 6.7 Matching (`FR-MT`)

Design decision (made by the product owner's request for a recommendation): **two columns, tap-to-pair**.

- `FR-MT-1` A round shows up to 6 pairs (left column = language A terms, right column = language B terms, both columns shuffled independently).
  Direction is "random per card" here by random column order: for each round the column order may be swapped (A left / B left).
- `FR-MT-2` User taps one item in a column, then one in the other. Correct match: both turn green and pop away (with reduced motion they stay, green). Wrong: both shake red and deselect; counts as a mistake for those words.
  Drag-to-connect is NOT required (taps only, keyboard: arrow keys + Enter, or type the number/letter shown on each item).
- `FR-MT-3` A session = several rounds until all session words are matched. Each word's first attempt in the round decides its SR result
  (first-try correct = correct, otherwise wrong).
- `FR-MT-4` Needs >= 2 pairs. Rounds use up to 6 pairs; if a single pair would be left for the last round, it is added to the
  previous round (max 7 in that round).

### 6.8 Statistics (`FR-ST`)

- `FR-ST-1` Per active set: words total, new (box 0), learning (box 1-4), mastered (box 5), due now, accuracy %, practice streak
  (consecutive local days with `DailyActivity`, computed in `core/stats.ts`).
- `FR-ST-2` List of the hardest words (highest wrong ratio, min 2 attempts) with a "Practise these" button (a session of only those words).
- `FR-ST-3` Last 14 days of `DailyActivity` as a simple bar chart (plain SVG/CSS, no chart library).

### 6.9 Import / export (`FR-IO`)

- `FR-IO-1` Export one set (or all data) as JSON file download. Includes `formatVersion`, sets, pairs, and optionally progress and activity (checkbox).
- `FR-IO-2` Import JSON (same format). On name conflict, ask: rename / replace / skip. Validate strictly, show a readable error list; never partially import on error (single transaction).
- `FR-IO-3` Import/export one set as CSV (`a,b` with header row containing the language labels; UTF-8 with BOM for Excel; accept `;` and tab as separators when importing).
- `FR-IO-4` "Reset all data" in settings requires typing the word `RESET` (translated) to confirm.

### 6.10 Settings and i18n (`FR-I18N`, `FR-SETT`)

- `FR-I18N-1` UI available in Swedish and English, switchable in settings (and the header) at runtime, persisted.
  First visit: use the browser language if it is `sv` or `en`, otherwise Swedish.
- `FR-I18N-2` Dictionaries in `src/i18n/sv.ts` and `en.ts` with typed keys (the compiler fails if a key is missing in one). No i18n library.
  Pluralisation and number formatting via `Intl` APIs. Set/pair content is never translated (it is user data).
- `FR-SETT-1` Settings: UI language, theme (light/dark/system), direction mode (random / A->B / B->A), session size, ignore accents (off by default), speech on/off.
  Session size, direction mode and ignore accents are in the "Practice" section of the settings screen (2026-12-30).
- `FR-THEME-1` (must-have) The user can choose **Light**, **Dark** or **System** (follows `prefers-color-scheme`, default). The choice is
  persisted in `Settings.theme` and applied on startup before first paint (a small inline script in `index.html` sets `data-theme`
  on `<html>` from the `localStorage` mirror described in section 3, to avoid a flash of the wrong theme).
  AC: a theme toggle (sun/moon icon button, with accessible label) is available in the header on every screen and a full selector
  (Light / Dark / System) exists in Settings; switching is instant, no reload; in System mode the app reacts live to OS changes.
- `FR-THEME-2` All colours come from CSS variables defined per theme (`:root[data-theme='light']` / `'dark'`). No hard-coded colours in components.
  Both themes meet WCAG AA contrast, including feedback colours (correct/wrong) which must also use icons/text. Set `color-scheme` so native controls match.
  AC: every screen and every training mode is visually checked in both themes.

## 7. Spaced repetition design (`core/spacedRepetition.ts`)

Leitner system with 5 boxes. Pure functions, `now` is a parameter.

| Box | Meaning  | Interval until next due       |
| --- | -------- | ----------------------------- |
| 0   | new      | due immediately               |
| 1   | learning | 10 minutes (same-day re-test) |
| 2   |          | 1 day                         |
| 3   |          | 3 days                        |
| 4   |          | 7 days                        |
| 5   | mastered | 21 days                       |

- Correct answer: `box = min(box + 1, 5)`, `streak += 1`, `dueAt = now + interval(box)`.
- Wrong answer: `box = max(1, box - 2)` (new/box 0 goes to 1), `streak = 0`, `dueAt = now + interval(box)`.
- `assisted` (hint used or "almost"): `box` unchanged, `streak = 0`, `dueAt = now + interval(box)` (box 0 becomes 1).
- All intervals are constants in one place (`INTERVALS_MS`) so they are easy to tune.
- Required unit tests: promotion, demotion, floor/ceiling, due ordering, queue building (due first, then new, then lowest box),
  empty set, `sessionSize` larger than set, deterministic with a seeded rng.

Function sketch (adapt, but keep pure and typed):

```ts
// core/spacedRepetition.ts
export function applyResult(
  p: WordProgress,
  result: AnswerResult,
  now: number,
): WordProgress;
export function countDue(progress: Iterable<WordProgress>, now: number): number;

// core/session.ts
export function buildSessionQueue(
  pairs: WordPair[],
  progress: Map<string, WordProgress>,
  opts: { size: number | "all"; now: number; rng: () => number },
): WordPair[];
```

Words without a `WordProgress` record are treated as box 0 (new); the record is created on the first answer.

`core/direction.ts`: `pickDirection(mode: Settings['directionMode'], rng): Direction`.

## 8. Nice-to-have (only after all must-haves are done and merged)

Implement in this order. Each needs its own PR and must not break the "no backend / no tracking" rules.

1. **PWA / offline** (`NH-1`, done): web manifest, app icons, service worker that precaches the build so the app works offline and is installable.
   Ask before adding `vite-plugin-pwa`; a hand-written service worker is the default. AC: Lighthouse PWA installable; works in airplane mode after first load.
2. **Pronunciation** (`NH-2`, done): speaker button on cards using the Web Speech API (`speechSynthesis`). Voice language is taken from a BCP-47 tag
   stored on the set (`langACode`, `langBCode`, already in the schema; picked from a dropdown of available voices).
   The voice is filled in from the language name (`core/voiceLanguage.ts`, approved 2026-12-30) when a set is created, imported or its language is renamed,
   and once per browser for older sets without one. A voice the user picked, or removed, is never changed. If the device lacks the region, another voice of
   the same language is used.
   Wrap in `storage/speech.ts`; hide the button if unsupported or if the device has no voice for the language. Optional auto-play when a card shows, including the answer when a flashcard is flipped.
3. **Theme polish** (`NH-3`, done): light/dark selection itself is a must-have (`FR-THEME-*`); this item is extra polish only (smooth colour transitions, additional accent colour choices, delivered as the extra Ocean and Sunset palettes so no settings-format change is needed).
4. **Sounds and haptics** (`NH-4`, done): short correct/wrong sounds (generated with WebAudio, no files) and `navigator.vibrate` on mobile; off by default, setting to enable.
5. **Share a set via link** (`NH-5`, done): encode a small set as compressed base64 in the URL hash so it can be sent to a friend; import dialog on open. No server.
6. **Keyboard shortcut help** (`NH-6`, done): `?` opens an overlay listing shortcuts.
7. **Print view** (`NH-7`, done): print-friendly list of a set (CSS `@media print`).
8. **Kid-friendly look** (`NH-8`, done): make the overall layout suit a 10-year-old: more emojis, illustrations/images, rounded shapes, playful colours and
   small animations. Keep usability and accessibility (contrast, labels, keyboard) intact; the goal is to balance function with a less dull appearance.
   AC: home, training modes and stats screens show friendly visuals (e.g. emoji per mode, mascot/illustrations) in both themes; no regression in a11y tests.
9. **Hangman practice mode** (`NH-9`, done): a fifth training mode "Hangman" next to flashcards, writing, quiz and matching. A word from the session is
   hidden as blanks (prompt shown in the other language); the user guesses letters (on-screen keyboard and physical keys, including å/ä/ö), with a
   limited number of wrong guesses (e.g. 6) drawn as a progressive figure. Solved = `correct`, out of guesses = `wrong` (SR result as in section 7).
   Follows the shared session rules (FR-TRN) and eligibility rules (FR-ACT-1).
   There is no auto-advance: the user always continues with Next. When the round ends the answer is read aloud if auto-play is on (and the answer side
   has a voice language); a speaker button lets the user replay it.
   - Decision 2026-12-30: instead of a gallows, the user's mascot hangs from six balloons and every wrong guess pops one. Solving the word lets it float; losing the last balloon makes it tumble.
     The name "Hangman" stays, since children know the game. When the round ends the result replaces the keyboard, so Next is always in view.
10. **Trophies** (`NH-10`, done): unlockable trophies shown on a trophy screen (locked ones shown greyed out with their requirement). Trophy state is
    stored locally (IndexedDB) and included in export/import. Rules are pure functions in `core/` computed from progress/activity. Suggested trophies:
    - First session completed.
    - Practice streak of 3 / 7 / 30 days.
    - 10 / 50 / 100 words mastered (box 5).
    - A perfect writing session (all correct).
    - Completing a session in each of the training modes (including Hangman).
    - 100 correct answers in total.
      New trophies are celebrated on the session end screen (2026-12-30; a toast before that). Locked trophies that count days, words or answers show how far the user has come ("3 of 7"). Final list and thresholds can be tuned in one constants file.
11. **Unlockable mini-games** (`NH-11`, done): three small, simple and fun games for a 10-year-old that are unlocked by getting **all answers correct**
    in a Writing, Multiple choice (quiz), Matching or Hangman session of at least 5 words (no hints, no "almost", no overrides needed to count; `MIN_WORDS_FOR_UNLOCK`). The games are (decision 2026-10-29, reworked 2026-12-30):
    1. **Mascot memory**: flip cards in 3D and find matching mascots (calm, thinking; arrow keys + Enter on keyboard). Easy (6 pairs), medium (8) or hard (10). Pairs in a row are celebrated.
    2. **Catch it!**: the user's mascot carries a basket (arrow keys, mouse or touch-drag) to catch falling fruit for 60 seconds (movement, reflexes).
       - The drawn basket is exactly as wide as the area that catches. Movement runs on `requestAnimationFrame`.
       - Fruit gives 10 points and a golden apple 50, times a combo multiplier (x1, +1 per 5 fruits in a row, max x4). Missing a fruit only breaks the combo; a bomb costs one of three lives.
       - Magnet, slow-motion clock and extra heart (max 4 lives) are rare helpers. Items fall faster over time and the last 10 seconds are a bomb-free fruit rain.
    3. **Pattern pads** (Simon): four colour pads light up and sound in a sequence and the user repeats it (4 keys or 4 big touch targets).
       - Three hearts: a mistake costs one and shows the same pattern again. Ten patterns win. The pattern gets faster; from 6 pads it gives double points.
       - Pads have the same colours in every theme and a shape each, so "blue" is always blue.
         More games are added by NH-20.
    - Every game starts with a 3-2-1 countdown, keeps its final picture for a moment, and ends with one to three stars, the best result and the mascot (`core/gameScore.ts`).
    - Best results are stored in `localStorage` (`lovesamazingwordgame.gameScores`, approved 2026-12-30): one per game, and one per Memory level (fewest moves). They are local only, not part of export/import, and removed by "Reset all data".
    - Game sounds are synthesised notes. They are on by default with a mute button in each game, stored in `localStorage` (`lovesamazingwordgame.gameMuted`) and independent of the answer sounds (NH-4).
    - Artwork is SVG and CSS using the `--game-*` tokens in `index.css`, plus the mascot images; nothing extra is downloaded.
    - Each game is a pure `core/` state machine with injected rng and time plus a thin UI, and offers a slower or no-timer variant without decorative animation under `prefers-reduced-motion`.
    - **Daily goal** (decision 2026-12-30): reaching the daily goal of the active set also gives one play, once per local day, in any mode and with mistakes allowed. It is stored with the answer
      that reaches the goal, so leaving the session does not lose it, and the end screen offers the games. While an earlier play is unused the reward waits, because plays do not add up. The date is kept in
      `localStorage` (`lovesamazingwordgame.goalReward`). The home screen links to the games while a play is waiting.
    - Each unlock gives **one play** of a game; after playing, the games lock again until the next perfect session.
    - Playing is **optional**: after a perfect session the user is offered a choice of the unlocked games and can pick one or skip
      (a skipped unlock is kept until used or until the next perfect session, whichever comes first; unlocks do not accumulate).
    - Games are short (about 1-2 minutes), need no backend, work with touch and keyboard, and are not tied to the word data.
    - Unlock state is stored locally; the unlock rule is a pure function in `core/` with unit tests.
12. **Selectable and talkative mascots** (`NH-12`, done): the user can choose which mascot is used, and mascots stand out more wherever they are shown.
    - **Choice**: a mascot picker in Settings with a preview of each mascot from the pool (originals in `/docs/mascots`, 384 px WebP copies for the app in `src/assets/mascots`: Volt, Pyro, Luna, Scout, Twinkle, Shadow, Sprout, Raptor, Jelly, Golem, Drake, Amber).
      The images are imported as modules (FR-BP-3) and together stay under 500 kB, because all of them are downloaded for offline use. The choice is persisted in settings; adding it changes the settings format, so keep the field optional with a default (Volt) so older stored settings still load.
    - **Talk bubbles**: wherever the mascot is shown (home greeting, mode picker, training modes, session end screen, trophies) it "says" things in a speech bubble
      next to it, and is drawn larger and with a small idle/reaction animation so it stands out.
    - **Reactions**: the mascot reacts to correct/wrong answers, streaks, trophies, the home greeting and mode selection. Each event type has a pool of 3-5 phrases
      per mascot (`sv` and `en`) in one constants file; one is picked at random (injected rng) each time, and each mascot has its own personality/phrases.
    - **Timing** (2026-12-30): the mascot, the tone and the vibration (NH-4) react when the verdict of a card appears, not when the next card starts. Comments on a wrong
      answer leave together with the card. Flashcards have no separate verdict and react to the user's own grade.
    - **Optional and non-intrusive**: a setting turns the talk bubbles/reactions off. Bubbles never block the UI or interfere with training, appear in a corner,
      fade out after a few seconds, are announced politely to screen readers (`aria-live="polite"`) without stealing focus, and respect `prefers-reduced-motion`.
    - Bubble text uses i18n dictionaries; the pure phrase-picking logic lives in `core/` with unit tests.
13. **Word Scramble mode** (`NH-13`, done): a training mode where the answer's letters are shuffled into tiles and the user taps (or types) them in order.
    - The prompt is shown in language A; the answer is built in language B (FR-TRN-10).
    - Tiles can be tapped or typed on the physical keyboard (including å/ä/ö); Backspace or tapping a placed tile removes it.
    - Hint places the next correct letter and gives result `assisted`. Solved without hint = `correct`; "Give up" reveals the answer = `wrong`.
    - Multi-word answers keep the word boundaries visible (spaces are not shuffled).
    - There is no auto-advance: the user always continues with Next. After a correct answer the word is read aloud when auto-play is on and the answer side has a voice language; a speaker button lets the user replay it.
    - Shuffle is pure in `core/` with injected rng and never returns the original order when the answer has 2+ distinct letters.
    - Follows FR-TRN and FR-ACT-1 (minimum 1 word). Needs no schema change.
14. **Listening mode** (`NH-14`, done): the app speaks the prompt-side term (via `storage/speech.ts`, NH-2) and the user picks its translation in the other language (Quiz-style options) or types it. Only the spoken (prompt) side needs a voice language. After an answer the correct answer is read aloud automatically (when the answer side has a voice language); a correct answer moves on when the speech ends, so there is no separate speaker button.
    - A language the device has no voice for counts as having no voice language.
    - The spoken term is the prompt side; it is spoken on every card regardless of the auto-play setting. Its text is shown only after answering (or via "Show the word", which counts as help).
    - Only available when speech is supported and the set has a voice language code for every direction that can occur (both with random direction, only the answer side when the direction is forced); otherwise the mode button is disabled with a clear message.
    - Typing always asks for language B (FR-TRN-10). If language A was spoken the user types its translation; if language B was spoken it is a dictation
      of that very word, and the help button shows the translation instead of the spoken word.
    - A replay button and a key (`R`) repeat the audio. Typed answers reuse `core/checkAnswer.ts`; choice answers reuse `core/quiz.ts`.
    - Hearing the word again or revealing the text counts as `assisted`.
    - Follows FR-TRN and FR-ACT-1 (minimum 1 word for typing, 2 for choices). Needs no schema change.
15. **Boss Battle mode** (`NH-15`, done): a game-style mode where the words the user got wrong become a boss with a health bar.
    - The boss pool is the hardest words (FR-ST-2) or the wrong answers of the last session; the mode needs at least 3 such words, else it is disabled with a message.
    - Each correct answer damages the boss; a wrong answer heals it a little. The boss is defeated when all words are answered correctly.
    - Questions use Quiz or Writing input. The boss uses one of the mascots in `/docs/mascots` and reacts (NH-12 reaction pools).
    - SR results follow section 7 and FR-TRN-4. Damage and healing rules are pure functions in `core/` with unit tests.
    - Decisions (2026-11-03):
      - Needs one **approved schema change**: `WordProgress.lastResult` (optional, so older stored data and export files still load; `applyResult` sets it). The last session's mistakes are the words whose `lastResult` is `wrong` among the answers around the newest `lastSeenAt`, where answers more than 30 minutes apart belong to different sessions (`core/stats.ts`, `lastSessionMistakes`). `FORMAT_VERSION` stays 1.
      - Pool: `#/train/boss` uses the last session's mistakes when there are at least 3, else the hardest words; `#/train/boss/mistakes` and `#/train/boss/hardest` force one. At most 10 words. The home screen offers "Practise last session's mistakes" (`#/train/flashcards/mistakes`) next to "Practise your hardest words".
      - A word answered wrongly comes back until it is answered correctly (`retryUntilCorrect`). The first try is a Quiz question, a returning word is a Writing question, in language B (FR-TRN-10). Only first answers change progress (FR-TRN-4).
      - Health: 10 per word. A correct or assisted answer deals `floor(hp / remaining words)` damage, so the bar reaches 0 exactly when the last word is solved; a wrong answer heals 3 (capped at full health).
      - The boss is a random mascot other than the user's own. It reacts with a flinch (hit) or a grin (heal) and a polite status line; the user's own mascot keeps reacting through the NH-12 pools.
      - The boss takes the hit when the verdict appears, with the damage shown as a number, and tumbles on the end screen (2026-12-30).
      - Completing a boss fight unlocks the "Boss slayer" trophy.
16. **Speed Round mode** (`NH-16`, done): a 60-second sprint of quiz-style cards with a combo multiplier. The prompt is read aloud when a card shows if auto-play is on.
    - Words still come from the SR queue (FR-TRN-2); the first answer per word updates progress (FR-TRN-4). The timer is injected in `core/`, never read from the clock directly.
    - Correct answers raise the combo (score multiplier); a wrong answer resets it. The round ends when time runs out.
    - A best score per set is shown on the end screen. **Storing best scores needs a new IndexedDB store or field: this requires a migration and user approval before implementation.**
    - Honours `prefers-reduced-motion` and offers a "no timer" practice variant for accessibility.
    - Decisions (2026-11-05):
      - Approved schema change: IndexedDB version 3 adds the `bestScores` store (key `setId`, value `{ setId, score, achievedAt }`, one record per set). Because the app has no users yet, no backward-compatibility work was required; the upgrade only adds a store, so existing data stays untouched anyway. Best scores are local only: they are not part of export/import (`FORMAT_VERSION` stays 1) and are deleted with the set, on a replacing import and on "Reset all data".
      - `#/train/speed`; eligibility minimum 2 words (as Quiz). Questions are Quiz questions answered by tap or keys `1`-`9`, with a 350 ms feedback flash instead of Quiz's 1 s.
      - Words come from the SR queue of up to `sessionSize` words. The round ends when the 60 s are up or when every word in the queue has been answered, whichever comes first. A wrong answer is re-queued once at the end (FR-TRN-7); a repeat never changes progress.
      - Scoring (`core/speedRound.ts`): 10 points per correct answer times the multiplier of the run before it (x1, then +1 for every 3 correct in a row, max x5). Any answer that is not correct resets the combo. Score and combo are derived from the session's answer list.
      - Time is measured as `now - startedAt` with both passed in; the HUD polls the clock four times a second and calls `finish()` on the session when nothing is left.
      - Only timed rounds count towards the best score. The "no timer" variant (a checkbox on the start panel, checked by default under `prefers-reduced-motion`) has no countdown and no best score. The countdown is text only, with no animated bar.
      - Completing a round unlocks the "Speed demon" trophy.
17. **True or False mode** (`NH-17`, done): a prompt and a proposed translation are shown; the user judges whether it is right.
    - About half of the proposals are the real translation, the rest are distractors from `core/quiz.ts` (never equal to the correct answer or its alternatives).
    - Answer by buttons, swipe left (true) or right (false), or keys `Left`/`1` (true) and `Right`/`2` (false). The True button comes before the False button.
    - Right judgement = `correct`, wrong judgement = `wrong`. Follows FR-TRN and FR-ACT-1 (minimum 2 words). Needs no schema change.
    - Proposal building is pure in `core/` with injected rng and unit tests.
    - Decisions (2026-11-05):
      - Route `#/train/truefalse` (mode id `truefalse`); it is the second mode in `TRAIN_MODES`. Eligibility minimum is 2 words, because a false proposal needs another word.
      - `core/trueFalse.ts` builds a proposal: the first rng draw decides true (below 0.5) or false; a false proposal uses `pickDistractors` from `core/quiz.ts`. If the pool has no distinct distractor, the proposal is true.
      - Feedback follows Quiz: the choice is coloured and a status line names the right answer when it matters; a right judgement continues after 1 s, on Next, on a tap or on any key; a wrong judgement waits for Next. A swipe or a key only judges while no judgement has been made.
      - Completing a session unlocks the "Fact checker" trophy.
18. **Order modes** (`NH-18`, done): the modes are ranked from easiest to hardest for a 10-year-old. The mode picker and home screen show them in this order (`TRAIN_MODES` in `router.ts`).
    - Order: Flashcards, True or False, Matching, Quiz, Word Scramble, Hangman, Listening, Speed Round, Writing, Boss Battle.
    - Groups if space is tight: easy (Flashcards, True or False, Matching, Quiz), medium (Scramble, Hangman, Listening, Speed Round), hard (Writing, Boss Battle).
19. **Final quality gate** (`NH-19`, done): done last, after all other items are merged. No new features; the goal is to verify and harden the whole app before it is considered finished.
    Results are written to the existing `codereview_*.md` files (or one new file per area) with findings ranked by severity.
    Each finding is fixed (with a failing regression test first, FR-TEST-3) or tracked as an issue; nothing is silently ignored. Fixes follow one focused PR each and need no new dependencies unless approved.
    - **Security analysis** (`codereview_security.md`):
      - Dependencies: `npm audit` (or the CVE check) on production and dev dependencies; fix or document every finding; confirm the lockfile is committed.
      - Untrusted input: JSON/CSV/bulk-paste import and the share-link hash (NH-5) are strictly validated with type guards; size limits and protection against decompression bombs, prototype pollution and huge or malformed data; no partial import (FR-IO-2).
      - XSS and injection: no `dangerouslySetInnerHTML`, `eval` or dynamic script/URL construction from user data; user text is always rendered as text; CSV export guards against formula injection (cells starting with `=`, `+`, `-`, `@`).
      - Browser hardening: Content-Security-Policy (meta tag, as GitHub Pages has no headers), no third-party requests, no tracking, no secrets in the repo or bundle.
      - Service worker (NH-1): scope, cache versioning and cleanup of old caches, no caching of unexpected origins, safe update flow.
      - Storage: data read from IndexedDB and `localStorage` is validated as `unknown` before use; quota and corruption errors are handled.
      - CI/CD: least-privilege `permissions`, pinned action versions, no secrets exposed to pull requests from forks (FR-BP-9).
    - **Code quality analysis** (`codereview_code_quality.md`, `codereview_architecture.md`):
      - Lint, format, typecheck and build pass with zero warnings; no `any`, `!`, unjustified `as` or `eslint-disable` (FR-BP-1, FR-BP-8).
      - Architecture rules hold: dependency direction `components -> hooks -> storage | core`, `core/` pure (no `Date.now()`, `Math.random()`, browser APIs), no direct IndexedDB access in components.
      - Maintainability: oversized components, hooks and functions are split; duplicated logic across the training modes is extracted; dead code, unused exports and stale files are removed; names are clear.
      - Error handling: every external call (storage, speech, clipboard, file download, audio, vibration) handles failure and surfaces a translated message; every mode has an error boundary.
      - Docs: TSDoc on exported symbols in `core/`, `storage/`, `hooks/` (FR-BP-7); `README.md`, `CLAUDE.md` and this file match the actual behaviour and structure.
      - Language rules: grep confirms no Swedish outside `src/i18n/sv.ts` and `src/data/`; all files UTF-8 without BOM with LF endings (FR-LANG-*).
    - **Test coverage and relevance analysis** (`tests/TRACEABILITY.md`):
      - `npm run test:coverage` meets all thresholds in section 10.3; no files excluded just to reach a target.
      - Relevance, not only numbers: review tests for meaningful assertions, behaviour over implementation details (FR-BP-6), and one behaviour per test; remove or rewrite tests that only execute code.
      - Spot-check critical logic (spaced repetition, answer checking, session queue, import validation, boss/health rules) by deliberately breaking it and confirming a test fails (manual mutation check).
      - Traceability: every `FR-*` and `NH-*` requirement maps to at least one test; gaps and orphan tests are listed and closed.
      - Edge cases from FR-TEST-4 are covered for every mode; the suite is deterministic, independent and fast (FR-TEST-5, FR-TEST-6), checked by running it several times in random order.
    - **Anything else relevant**:
      - Accessibility: `vitest-axe` on every screen and mode, a manual keyboard-only pass of every flow, screen reader spot-check of live regions, contrast in every theme (FR-THEME-2) and reduced-motion behaviour.
      - Performance: `npm run build` size against the budget in section 9, no layout shift, responsiveness under load (large sets of 500+ words).
      - Data safety: export/import round-trip and backward compatibility with data from older versions, `formatVersion` handling, schema migration test from the previous schema version, "Reset all data" really clears everything including caches.
      - Cross-browser and device: latest 2 versions of Chrome, Edge, Firefox and Safari (iOS 16+), 360 px width, offline use after first load, installable PWA, IndexedDB unavailable (private mode) message.
      - i18n: `sv` and `en` complete and consistent, correct plurals and number formatting, no text overflow in either language.
      - Privacy and legal: confirm no analytics or tracking, licences of dependencies and bundled assets (mascots, emoji, sounds) are compatible with `LICENSE`.
      - Release readiness: Pages deploy verified from a clean checkout (`npm ci`), `base` path and asset URLs correct, SPEC phase checklist and `tests/TRACEABILITY.md` up to date.
    - **Course assignment checks** (Hemuppgift 4, step 3 and 4): extra items for the polish pass; record them in the `codereview_*.md` files.
      - Every finding lists file, line and a concrete action. Categories: (1) missing error handling for external calls (storage, file reads, speech, clipboard), (2) unclear error messages that do not help the user, (3) unhandled edge cases (empty lists, null values, invalid input), (4) missing documentation in complex code, (5) hardcoded values that should be configurable or named constants (limits, timeouts, 10 MB, 60 s, 30 min session gap).
      - Secrets check before every deploy: no hardcoded secrets, API keys, passwords or connection strings; list every place that reads environment variables (expected: only `import.meta.env.PROD` and `BASE_URL` in `src/main.tsx`) and confirm missing values are handled. Confirm no sensitive files are tracked (`git ls-files`; `.env*`, `coverage/` and `dist/` stay ignored).
      - At least three findings are fixed and committed (suggested: CSV formula injection #1, Content-Security-Policy #4, `downloadTextFile` try/finally and delayed revoke #8 in `codereview_security.md`).
      - CI/CD: the workflow runs on push and pull requests to `main`, has named steps, separate build and deploy jobs (deploy needs build), lint/format/tests/audit/build gates, and no secrets. Verify once by pushing a change to `main` and confirming the deploy.
      - Packaging: `README.md` follows the course template (what it does, requirements, install, configuration, run, architecture, tech stack, limitations, built with, CI badge); the repo is public; the CV line and demo outline in `docs/DELIVERY.md` are up to date.
    - Done when: all areas above are reviewed, critical and high findings are fixed, the remaining ones have issues, and the summary of findings and fixes is added to the PR description.

```
20. **More mini-games** (`NH-20`, decision 2027-01-02): seven more games, ten in total, each with its own way of playing. Everything in NH-11 applies to them too:
    countdown, 1-3 minutes, stars, best result, sounds, touch and keyboard, a calm variant under `prefers-reduced-motion`, and pure `core/` logic.
    - **Free first try**: every new game can be played once without an earned play, also while the games are locked. The free try is used before an earned play, so a play is never
      wasted on it. Used tries are kept in `localStorage` (`lovesamazingwordgame.triedGames`, a list of game IDs), are not part of export/import, and are removed by "Reset all data".
    - **Games page**: the games are grouped by kind ("Fast and furious", "Aim and timing", "Use your brain"), untried games are marked as new, and "Surprise me!" opens a random playable game.
      All new games are open from the start; none has to be unlocked separately.
    - **Round 1** (done):
      1. **Tower stack**: drop a swinging block at the right moment (tap or space). What hangs over the edge is cut off. A perfect drop keeps the width and a streak of three or more makes the
         block grow. Three hearts; 30 floors win. After a miss a narrow top is rebuilt wider, so one mistake does not ruin the game. The sky turns into space on the way up.
      2. **Hungry dragon**: steer Drake to treats (arrow keys, swipe or arrow buttons on touch screens); the tail grows with each one. The edges wrap around. Every five treats it gets faster and a
         rock appears. A golden apple is worth 50 points. Three hearts; the dragon waits for a direction after a crash. 30 treats win.
      3. **Four in a row**: the best of three rounds against a random other mascot with three levels (search depth 1, 3 and 5; the weaker ones are sometimes careless). Arrow keys or keys 1-7.
    - **Round 2** (done 2027-01-02):
      1. **Sky hop**: bounce from cloud to cloud up to the moon at 2000 m (arrow keys, mouse or finger; the keys can go out on one side and in on the other). Every cloud of the path can be
         reached from the one below; breaking clouds only come on top of it. Springs, drifting clouds, stars (50 points) and rockets. Three hearts; after a fall a wide cloud catches the player.
      2. **Bubble pop**: aim (mouse, finger or arrow keys) and shoot; three of a colour pop and what loses its hold falls down for extra points. Three boards, 30 bubbles and 18 more for each
         emptied board; running out ends the game. Three pops in a row give a rainbow bubble. The loaded bubble can be swapped for the next one. Each colour has its own shape.
    - **Round 3** (done 2027-01-02):
      1. **Ice slide**: slide across a pond until something stops you and reach the igloo in as few moves as possible (arrow keys, swipe or arrow buttons). Six random puzzles whose shortest
         solutions take 2 to 7 moves; a solver makes sure of that and gives the hints. From the third puzzle there are holes that send the player back to the start. Each puzzle has a fish on
         the shortest way. A hint costs the bonus for the shortest way; starting over is always possible, and the moves still count.
      2. **Mini golf**: five fixed holes (`core/golfCourse.ts`) with walls, a windmill, a pond, sand, bumpers, moving blocks and strips that push the ball. Pull back and let go, or use the
         arrow keys and space. At most 7 strokes per hole; water costs the stroke. Fewer strokes give more points. Every hole can be finished within par, which a test checks.

Common requirements for NH-13 to NH-17: each mode is its own PR; it appears in the mode picker, home mode cards and keyboard shortcut help (NH-6);
it has an error boundary (FR-BP-2), translated labels in `sv`/`en`, friendly visuals (NH-8), tests linked to requirement IDs in
`tests/TRACEABILITY.md`, axe checks, and a keyboard-only flow. Completing a session in each new mode may be added as trophies (NH-10).

## 8b. Language and encoding conventions (`FR-LANG`)

- `FR-LANG-1` All code, comments, identifiers, test names, JSON keys, commit messages, PR texts and documentation are written in **English**.
  The only non-English text allowed is user-facing UI text in `src/i18n/sv.ts` and bundled example word data in `src/data/`.
- `FR-LANG-2` Every text file is **UTF-8 without BOM** with LF line endings (enforced by `.gitattributes`: `* text=auto eol=lf`).
  Exception: CSV export for Excel uses UTF-8 **with** BOM (FR-IO-3).
  `index.html` keeps `<meta charset="UTF-8" />`. Never escape non-ASCII characters (Ã¥, Ã¤, Ã¶) in source or data; write them directly.
- `FR-LANG-3` The `lang` attribute on `<html>` follows the selected UI language (`sv`/`en`).
- AC: a reviewer can grep the repo (excluding `src/i18n/sv.ts` and `src/data/`) and find no Swedish text; Swedish characters in tests and examples render correctly.

## 8c. Best practices per stack component (`FR-BP`)

All code and comments follow the established, current best practices of each technology in the stack. When this section
and official documentation differ, follow the official documentation for the installed version and mention it in the PR.
Lint rules enforce as much of this as possible; the rest is checked in review.

- `FR-BP-1` **TypeScript** (strict, typed ESLint rules from `typescript-eslint` `strictTypeChecked` + `stylisticTypeChecked`):
  - No `any`, no non-null assertions (`!`) and no type assertions (`as`) unless unavoidable and commented with the reason.
  - Prefer `unknown` + narrowing for external data (imports, IndexedDB reads, `localStorage`); validate with hand-written type guards.
  - Discriminated unions for state (e.g. session state, async results `{ status: "loading" | "ready" | "error" }`), exhaustive `switch` with a `never` check.
  - `readonly` for data that must not change; `import type` for type-only imports (`verbatimModuleSyntax` is on).
  - Named exports only (no default exports, except where a tool requires it). No enums; use string-literal unions and `as const` objects.
- `FR-BP-2` **React 19**:
  - Function components and hooks only; follow the Rules of Hooks (enforced by `eslint-plugin-react-hooks`).
  - Components are pure: no side effects during render. Effects only for synchronising with external systems
    (IndexedDB, `matchMedia`, keyboard listeners), always with cleanup. Do not use effects to derive state ("You might not need an effect").
  - Keep state minimal and derive the rest during render; lift state only as far as needed; context only for app-wide concerns
    (settings, i18n, theme, data repositories) and split contexts so updates do not re-render everything.
  - Stable, unique `key`s from data IDs (never array index for editable lists).
  - Memoisation (`useMemo`, `useCallback`, `memo`) only when a measured or obvious performance need exists.
  - Accessible markup first: native elements (`button`, `label`, `dialog`, lists), correct roles, focus management on route
    change and dialogs. Error boundary around the app and around each training mode.
  - Custom hooks start with `use`, do one thing and are tested with `renderHook`.
- `FR-BP-3` **Vite**: use `import.meta.env.BASE_URL` for asset paths (never hard-code `/lovesamazingwordgame/`); static assets
  imported from modules so they are hashed; no Node APIs in browser code; keep the bundle small (check `npm run build` output).
- `FR-BP-4` **IndexedDB / `idb`**:
  - One `openDB` call with a versioned `upgrade` callback; typed schema via `DBSchema`.
  - Multi-store writes in a single transaction (`readwrite` across the needed stores); await `tx.done`.
  - Do not `await` unrelated async work inside an open transaction (it auto-commits).
  - Handle `blocked`/`blocking`/`terminated` events and quota errors; surface errors as translated toasts.
- `FR-BP-5` **CSS**: CSS variables for theme tokens (colour, spacing, radius, motion); logical properties (`margin-inline`, ...);
  mobile-first media queries; `rem` for type sizes; no `!important`; no inline styles except dynamic values;
  respect `prefers-reduced-motion` and `prefers-color-scheme`; visible `:focus-visible` styles.
- `FR-BP-6` **Testing (Vitest + Testing Library)**: follow Testing Library guiding principles (test behaviour the user sees,
  query by role/label/text, `userEvent` with `await`, `findBy*` for async UI). No testing of implementation details
  (internal state, private functions, CSS classes). Clean up mocks (`vi.restoreAllMocks`) and timers after each test.
- `FR-BP-7` **Comments and docs**: code should explain itself through names; comments explain _why_, not _what_.
  TSDoc (`/** ... */`) on every exported function, type and hook in `core/`, `storage/` and `hooks/` (purpose, params, returns, throws).
  No commented-out code, no TODOs without an issue reference.
- `FR-BP-8` **ESLint / Prettier**: zero warnings; never disable a rule globally to make code pass; an inline
  `eslint-disable-next-line` needs the rule name and a reason.
- `FR-BP-9` **GitHub Actions**: least-privilege `permissions`; pinned major versions of official actions; `npm ci` with lockfile;
  the workflow fails on any lint, format, test, coverage or build error.
- `FR-BP-10` **Git**: small, focused commits with Conventional Commit messages; one feature per branch/PR; PR description lists
  requirement IDs, test evidence and screenshots for UI changes.
- `FR-BP-11` **Accessibility**: WCAG 2.2 AA as the baseline (see section 9). `eslint-plugin-jsx-a11y` is approved but does not yet support ESLint 10; add it (without `--force`) once a compatible version exists. Until then `vitest-axe` checks every screen.

## 9. UX requirements ("smooth as silk")

- **Performance**: first load < 200 kB gzipped JS; interactions respond < 100 ms; no layout shift; no spinners for local data
  (read IndexedDB once at startup, keep it in memory/context, write through).
- **Responsive**: mobile first (360 px wide up), touch targets >= 44 px, works in portrait and landscape; desktop uses keyboard shortcuts.
- **Phones** (under 40rem wide, 2026-12-30): the main navigation is a tab bar at the bottom with an icon and a label per tab; settings are an icon in the header. While a session or a mini-game
  runs, the header, active set bar and tab bar are hidden so the question gets the whole screen (also in landscape, under 30rem high); both have their own Quit button. The start panel and the result keep the navigation.
- **Keyboard**: every training mode fully usable without a mouse; visible focus rings; shortcuts shown as small hints on buttons.
- **Feedback**: instant, clear, never only colour (add icons/text for colour-blind users).
- **Animations**: subtle, 150-250 ms, CSS only; honour `prefers-reduced-motion`. Rewards may be bigger (2026-12-30): a correct answer makes the card hop with sparks, a wrong one shakes it, and
  two or more correct answers in a row show a streak counter. They never delay the next card.
- **Forgiving**: Undo for destructive actions where possible; confirm dialogs only for irreversible set deletion/reset; autosave everywhere (no "Save" bottom-of-page).
- **Empty states**: friendly, with the next action ("Create your first set").
- **Onboarding**: on first visit create a bundled example set (`src/data/example-sv-en.json`, ~20 words) and make it active, so the app is instantly usable. Written to IndexedDB through `storage/`.
- **Accessibility**: semantic HTML, ARIA where needed (live region announces correct/wrong), labels on all inputs, AA contrast, `lang` attribute follows UI language.
- **Errors**: never a blank screen. React error boundary with a friendly message and a "Reload" button. Storage errors shown as toasts.
- **Browser support**: latest 2 versions of Chrome, Edge, Firefox, Safari (iOS 16+). If IndexedDB is unavailable (e.g. private mode), show a clear message.

## 10. Testing requirements

Goal: as much of the code as possible is covered by **meaningful** tests that are linked to requirements.
Coverage numbers are a safety net, not the goal: a test must assert real behaviour (inputs, outputs, state changes,
user-visible effects). Tests that only execute code without meaningful assertions, or that snapshot everything, do not count.

### 10.1 Policy

- `FR-TEST-1` Tests are written together with the code (test-first for `core/`). A PR that adds or changes behaviour without tests is not done.
- `FR-TEST-2` Every functional requirement ID (`FR-*`) is linked to at least one test. Put the ID in the test title
  (e.g. `it("FR-WR-2: accepts alternative answers")`). Keep a traceability table in `tests/TRACEABILITY.md`
  (requirement ID -> test file(s)); update it in every PR that touches requirements.
- `FR-TEST-3` Bug fix = first a failing regression test that reproduces it, then the fix.
- `FR-TEST-4` Cover edge cases and error paths, not only the happy path: empty set, 1-3 words, duplicates, whitespace and Unicode
  input (Ã¥, Ã¤, Ã¶, emoji), very long text, storage failure, malformed import files, missing translation keys, no active set, reduced motion.
- `FR-TEST-5` Tests are deterministic: inject `now` and `rng`, use fake timers, never depend on real time, network or test order. No flaky tests.
- `FR-TEST-6` Tests are independent and fast (whole suite < 30 s). Each test sets up its own data via factory helpers (`tests/factories.ts`).
- `FR-TEST-7` Test code follows the same rules as production code (English, typed, no `any`, readable names, no copy-paste walls).

### 10.2 What to test per layer

| Layer                | Tooling                                                                  | Must cover                                                                                                                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core/` (pure logic) | Vitest unit tests                                                        | All branches: spaced repetition, session queue, direction, answer checking, quiz options, matching rounds, stats, import parsing, shuffle. Property-style tests where useful (shuffle keeps all items; options unique and contain the answer).                 |
| `storage/`           | Vitest + `fake-indexeddb` (installed, loaded in `tests/setup.vitest.ts`) | CRUD for all stores, cascade delete, transaction rollback on error, schema upgrade, export/import round-trip, localStorage mirror.                                                                                                                             |
| `hooks/`             | `renderHook` from React Testing Library                                  | State transitions and error handling with a fake storage layer.                                                                                                                                                                                                |
| `components/`        | React Testing Library + user-event                                       | Real user flows by role/label (not CSS class): create/rename/delete set with validation and undo, add/edit/remove pair, each training mode end-to-end (keyboard and pointer), session end screen, theme toggle, language switch, empty states, error boundary. |
| i18n                 | Vitest                                                                   | `sv` and `en` have identical keys; no empty strings; plural/format helpers.                                                                                                                                                                                    |
| Accessibility        | RTL queries + `vitest-axe` (installed, `toHaveNoViolations`)             | Labels, roles, focus handling, live-region announcements, no axe violations on each screen.                                                                                                                                                                    |

### 10.3 Coverage

- `@vitest/coverage-v8` is installed; `npm run test:coverage` runs in CI.
- Targets: `core/` >= 95% lines and branches; `storage/` and `hooks/` >= 90%; `components/` >= 80%; overall >= 85%.
  Enforced via `test.coverage.thresholds` in `vite.config.ts`, so CI fails when coverage drops.
- Excluded from coverage only: `main.tsx`, type-only files, and config files. Never exclude files to reach a target.

### 10.4 Conventions

- Unit tests sit next to the file (`foo.ts` -> `foo.test.ts`); UI flow tests, factories and helpers live in `tests/`.
- `describe("<unit>")` / `it("<behaviour in plain English>")`; one behaviour per test; Arrange-Act-Assert.
- Prefer user-centric queries (`getByRole`, `getByLabelText`) and `userEvent` over `fireEvent`.
- Import test APIs explicitly (`import { describe, expect, it, vi } from "vitest"`); do not rely on globals in type-checked code.
- Mock only at boundaries (storage, speech, clock, randomness). Do not mock `core/`.
- CI must pass: `npm run lint`, `npm run format:check`, tests (with coverage once added), `npm run build`.

## 11. Definition of done (per requirement and per PR)

- AC met, requirement ID referenced in commit/PR.
- Meaningful tests added/updated for all new or changed behaviour (edge cases and error paths included), linked to requirement IDs, `tests/TRACEABILITY.md` updated, coverage thresholds met; lint, format and build pass.
- Works at 360 px width and with keyboard only; both UI languages complete (no missing keys); checked in both light and dark theme; code, comments and tests in English, files UTF-8 (FR-LANG-*).
- No new dependencies unless approved; no `any`; no `console.log` left; best practices per technology followed (`FR-BP-*`).
- README and this file updated if behaviour or structure changed.

## 12. Delivery plan (suggested phases, one PR each)

- [x] **P0 Foundations**: folder structure, `types.ts`, hash router, app shell, i18n (sv/en), light/dark/system theme (`FR-THEME-*`), language/encoding conventions (`FR-LANG-*`), test tooling and `tests/TRACEABILITY.md`, error boundary, `storage/db.ts`.
- [x] **P1 Sets**: `FR-SET-*`, `FR-ACT-*`, example set, set list/editor screens, tests.
- [x] **P2 Core engine**: `shuffle`, `direction`, `checkAnswer`, `spacedRepetition`, `session`, `quiz`, `matching` with unit tests (no UI).
- [x] **P3 Training shell**: `FR-TRN-*`, mode picker, session end screen, progress persistence.
- [x] **P4 Modes**: Flashcards -> Writing -> Quiz -> Matching (one PR each).
- [x] **P5 Stats + import/export**: `FR-ST-*`, `FR-IO-*`.
- [x] **P6 Polish**: UX requirements audit (section 9), accessibility pass, performance check, README (screenshots skipped by decision), Pages deploy verified.
- [x] **P7 More themes**: Not just light/dark. Also ability to choose Christmas, Halloween, Minecraft, Fortnite, etc. (whatever is fun for a 10 year old learning the words, CSS variables only, no images). Optional, but a nice-to-have for the first release.
- [x] **P8 Nice-to-have**: NH-1 .. NH-8 in order, as time allows.

Time budget: about 6 weeks alongside full-time work. If behind schedule cut in this order: `NH-*`, `FR-ST-3`, `FR-SET-8`/`FR-SET-9`, `FR-IO-3`, then Matching polish. Never cut tests.

## 13. Decisions and open questions

Decisions (made by the product owner, 2026-10-15):

- Progress is tracked **per word pair**, not per direction. Rationale: direction is random per card, so over time both
  directions are practised; one record keeps the model, the stats and the weekly-list use case simple. Per-direction
  accuracy may be shown in stats later without changing the schema (would need `correctAtoB`/`correctBtoA` counters, ask first).
- Accent differences are not correct by default; a setting "Ignore accents" (off by default) makes them correct (FR-WR-2).
- Approved dev dependencies: `@vitest/coverage-v8`, `fake-indexeddb`, `vitest-axe` (installed), `eslint-plugin-jsx-a11y`
  (pending ESLint 10 support, see FR-BP-11).

Open questions (ask the user, do not guess):

- Exact example set content and language for onboarding (current: ~20 Swedish/English words).
- `vite-plugin-pwa` for NH-1 (ask when NH-1 starts).

## 14. Out of scope

Accounts, cloud sync, backend, multiplayer/leaderboards, AI-generated words, analytics/tracking, native apps, images/audio per word.
```
