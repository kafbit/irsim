# Migrate boards to the plain board format

## What changed

Boards drop the names carried over from the Claude Design artifact. Every reader accepts both forms, every writer emits the current form, and `irsim lint` reports the legacy form and reserved prop names.

| Legacy form | Current form |
|---|---|
| `<dc-import name="X" ...>` | `<import name="X" ...>` |
| `<x-dc>` ... `</x-dc>` | `<board>` ... `</board>` |
| `<script type="text/x-dc" data-dc-script data-props="...">` | `<script type="text/x-board" data-props="...">` |
| `class Component extends DCLogic` | `class Component extends BoardLogic` |
| `Name.dc.html` | `Name.html` |

- `bin/lib/board-file.mjs` and `app/src/lib/board-file.mjs` (byte-equal copies) gain `currentFormOf`, `legacyFormOf` and `hasLegacyForm`. `currentFormOf` replaces tokens in place and never adds or removes a newline. `isBoardSource` recognizes `<board>` and `text/x-board` as well as `<x-dc>` and `text/x-dc`.
- `app/src/lib/closure.ts` hashes `legacyFormOf(source)` for `content` and `render`. A migrated board keeps the hash it had before the rewrite, so approvals, baselines and thumbnails survive without a data migration in `.irsim/`.
- Runtime: `parse.js` rewrites `import` and `dc-import` to the same `<template data-sc="import">` and finds the root with `board, x-dc`; `stamp.js` stamps inside `<board>` or `<x-dc>` and leaves both roots and both import tags unstamped; `pick.js` stops at `<board>`; `component.js` exports `BoardLogic` and keeps `DCLogic` as an alias so `instantiate` runs a script of either form.
- Server and CLI readers accept both forms: the import regex in `closure.ts` and `bin/lib/export-site.mjs`, `app/src/lib/page-fill.ts`, the frame route `app/src/app/b/[board]/route.ts` and `bin/lib/export-site.mjs` (each writes a shell with the same root element the source uses), and `bin/lib/build-canvas.mjs` (reads `$preview` from either script type).
- Lint, in both byte-equal `lint-design.mjs` copies: `board-legacy-format` (warning) names a board that uses the legacy form, `board-prop-reserved` (error) rejects a `data-props` key that is `name` or an HTML global attribute, and `board-template` and `board-import-missing` accept both forms.
- `irsim lint --fix` rewrites each board with `currentFormOf` after renaming `.dc.html`, then runs the build.
- Repo migration: 152 `design/*.dc.html` files become `design/*.html` with the markup rewritten line for line, and `.gitattributes` now covers `design/*.html`.
- `CanvasFocusBar` prop `title` is renamed `heading`, and its use in `CanvasApp` follows, because `title` is a reserved prop name now.
- Docs (`docs/README.md`, `01-runtime.md`, `02-pages-bridge-performance.md`, `03-preview-site.md`), both skill sets (`plugin/skills` and the codex and antigravity copies), `templates/agents-block.md`, `AGENTS.md`, `.github/copilot-instructions.md`, `README.md` and the trailer scripts teach and emit the current form.
- Tests cover both directions of the rewrite, the unchanged line count, an `<import>` inside a `<tr>`, a `<board>` root, `BoardLogic` and the legacy `DCLogic`, the unchanged closure hash for a migrated board, and both lint rules.

`data-dc-at`, `#dc-root`, `#dc-bundle`, `sc-import`, `sc-for` and `sc-if` keep their names. A board never contains the first three, and renaming them would move stored comment targets and cached frames.

## Canvas boards

The boards in `design/` (page `canvas-app`) must match the canvas app in `app/src/canvas/`. See `AGENTS.md` for the source to board table.

- [x] This pull request changes nothing a person sees, so no board changes. Reason: every board keeps its markup, props and position. The 152 boards only move from `Name.dc.html` to `Name.html` and from the legacy tags to the current ones. The board text that a person reads (for example the `design/Dialog.dc.html` sample path in `CanvasInspector`) is unchanged board copy and was not rewritten.
- [x] ~~Every changed screen, part or state has its board changed in this pull request. Boards:~~ Not applicable: no screen, part or state changes what it shows.
- [x] ~~A new part, state or prop has a board or a board prop, a row in the `AGENTS.md` table, and a position in `design/canvas.json`.~~ Not applicable: no part, state or prop is added. `CanvasFocusBar` keeps its board and only renames the `title` prop to `heading`.
- [x] `design_canvas check` on `canvas-app` reports no errors and no warnings. 138 boards checked, 0 errors, 0 warnings. `canvas-system` checked too: 14 boards, 0 errors, 0 warnings.
- [x] ~~I compared the board and the running canvas at the same width, light and dark, and listed the differences I fixed.~~ Not applicable: no board renders differently, because `currentFormOf` rewrites tokens in place and the closure hash is computed on the legacy form. The page checks above re-rendered every board from the migrated files.
- [x] ~~A removed or renamed part has its boards and table row removed or renamed.~~ Not applicable: no board, part or state is removed or renamed. The files are renamed from `.dc.html` to `.html`, which `design/canvas.json` does not name.

## Screenshots

No screen changes. The page checks wrote one screenshot per board to `.irsim/checks/` in the worktree, for `canvas-app` (138) and `canvas-system` (14).

## Checks

- [x] Affected tests pass. `ajq submit --cwd app -- bun test --isolate` on 22 touched or dependent test files: 260 tests, 0 fail.
  - Format readers and writers: `board-file`, `closure`, `component`, `stamp`, `pick`, `play`, `build-canvas`, `export-site`, `frame-route`, `page-fill` users (`variants`, `approvals`), `export-favicon`.
  - Lint and CLI: `lint-design`, `lint-cli`, `board-check`, `design-dir`.
  - Hash dependent: `board-status`, `thumbs-route`, `thumbs-index`.
  - Rules and copies: `doctor`, `doctor-route`, `plugin-lint`.
- [x] New tests catch a regression and do not test constants: the rewrite in both directions, the kept line count, the kept closure hash, the import in a table row, the reserved prop rule and the legacy format warning.
- [x] Lint and typecheck pass. `bun run typecheck` (`tsc --noEmit`) reports nothing. `bun run lint` (`oxlint src/ public/runtime/` plus `bin/lib/export-site.mjs`, `bin/lib/lint-design.mjs`, `bin/lib/dev-checkout.mjs`, `bin/lib/preview/`) reports 0 warnings and 0 errors.
- [x] `./bin/irsim lint` reports 0 errors and 14 warnings, and no `board-legacy-*`, `board-prop-reserved` or `board-overlap` problem. The 14 warnings are the same warnings `origin/main` reports with the legacy file names mapped to the current ones: one `board-preview` on `CanvasContextMenu` and 13 `board-rect` warnings on deliberate small state boards. The 152 `board-legacy-name` warnings the branch removes are gone.
- [x] Both design canvas page checks report no errors and no warnings: `canvas-app` and `canvas-system`, one screenshot per board in `.irsim/checks/`.

Not run: full `bun test` suite, because a full run is CI's job and every test file that imports the touched modules was run instead. Not run: `bun run build` / `next build`.

## After merge

`chore/cloud-app` adds 34 boards in the legacy form. Run `irsim lint --fix` on it after this branch merges.
