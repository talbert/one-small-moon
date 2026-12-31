# Build, check, install

| Command | What it does |
|---|---|
| `npm test` | all tests in Node |
| `npm run includes` | client script includes and the engine version, from the plain modules |
| `npm run pages [name ...]` | `src/native/pages/<name>.mjs` to `src/fluent/native/<name>.now.ts`, with the page checks |
| `npm run build` | builds in a copy in the temp folder and checks the package. `-- --only play,shell,brokers` builds a part that you cannot install. `-- --to <folder>` builds somewhere else |
| `npm run check` | checks the built copy again |
| `npm run deploy` | installs the built copy on the developer instance (alias `pdi`, always) |
| `npm run prove` | plays nights in Node, saves them on the instance, compares, and deletes its own rows |

`node scripts/native.mjs privileges` lists the rights that the platform wrote by itself and that the package lacks.
Never call `now-sdk` without `-a pdi`: without it the SDK uses your default alias, which can be another instance.
The build finds the page tools in `prompt/tools` of a project beside this one, or in `UIB_TOOLS`.

Several builders, one instance: before `build` and `deploy` make a lock folder that all agree on (`mkdir`, which fails when it is there), and remove it after the install.
An install writes the whole app, so it also takes the half written files of others. Run `npm test` first.

## Pages

- A page is `src/native/pages/<name>.mjs` with `export const records`. Its parts come from `src/native/kit.mjs`, each export has a comment. Its scripts are in `src/native/scripts/<folder>/<script>.js`.
- Keep the page names: `Small Moon Play`, `Small Moon Almanac`, `Small Moon Sky`, `Small Moon One Moon` (its address is `moon/{id}`).
- A new include needs a line in `MODULES` in `scripts/build-includes.mjs`.
- When a page loses a row, such as the script `name` of a placeholder, the build stops with "the install would delete rows". Read the list. When it is right, use `npm run build -- --allow-delete` and `npm run deploy -- --allow-delete`.

## What the server answers

Each broker gives `{ ok: true, round, data }` or `{ ok: false, round, code, message }`. `message` is a sentence for the player. REST gives the same `data` inside `result`.

- **card** (a moon in a list): sys_id, number, name, grower, mine, score, turns, best, ended, shape, cells, night_key, created (UTC), day (Denver).
- `save_moon` {seed, shape, first, moves, night_key}: a card and rank, of, fit (`new`, `same`), is_best, my_best, next {name, score, sys_id} or null, night {rank, of, score} or null, grown.
  Codes: invalid_body, bad_moves, not_finished, wrong_night, night_gone, taken, first_taken, save_failed. Only save_failed is worth another try. `first` goes only with the shape `full` and no night_key.
- `tonight`: key, seed, shape, name, best (10 cards, the best try of each player), mine (a card with rank and of, or null), of (players), ms_left until midnight in Denver.
- `me`: nights, best (a card with rank and of), found {thing: {count, first}}, goal, goals (rising: the own best as `{ mine: true, score }`, the next moons above it, the top of the sky), history (the last 100 nights, the oldest first).
- `sky` {tab: tonight, all, mine; page from 0; limit up to 48}: tab, page, limit, of, moons (cards).
- `moon` {id}: a card and rank, of, seed, first, moves, hidden, grown, same_rules, notes, notes_count. `hidden` is true for tonight's moon of another player: its moves come after midnight, or everybody could copy the best night. `same_rules` is false when the engine has changed since: the moves can give another moon now.
- `leave_note` {moon, text}: notes, notes_count. Codes: note_empty, note_too_long, note_limit, no_moon, note_failed.

`found` and `grown` also count sprouts and moonbeams, which the engine does not count.
One night is one row: `claim` (seed, hash of the replayed result) has a unique index, so no other player can save the same moon. `once` (unique) gives one first night per player, and `slot` of a note (unique) at most 3 notes per author and moon. A night of yesterday is taken for one hour after Denver midnight. The seed of tonight is chance, made at the first question of the night, in a table that only an admin can read.

## Traps

- No part may be called `root`: the page stays at "Loading..." with an empty console.
- No `'use strict'` in a client script or an include.
- Keep `src/fluent/generated/keys.ts`. Without it the next install makes parts of the tables and the role new.
- The name and the version in `package.json` stand in the paths of `src/fluent/api.now.ts`. Change both together.
- The server gets only the folders in `serverModulesIncludePatterns` of `now.config.json`. A module from elsewhere builds well and fails at the first call.
- Attachments made with `Record()` are dropped with no message, so logo and fonts ship as XML from `scripts/make-theme-files.mjs`.
- The platform keeps theme files by the id of the asset, so a picture has an id of its contents.
- The header with its three links is 628 px wide, so a 390 px phone slides sideways. Pages need their own links there, or the links must leave the header (LINKS in `src/native/pages/shell.mjs`).
- A preference written on the server does not reach an open page. Write it with `savePreference()` of the kit.
- `GlideRecord.deleteRecord` in the list of `privileges` comes from the proof. The app never deletes.
