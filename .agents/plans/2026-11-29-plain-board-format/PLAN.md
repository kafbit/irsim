# Plain board format

## Goal

Boards use plain names instead of the names carried over from the Claude Design artifact, and `irsim lint` rejects board props that collide with HTML attributes.

| Legacy form | Current form |
|---|---|
| `<dc-import name="X" ...>` | `<import name="X" ...>` |
| `<x-dc>` ... `</x-dc>` | `<board>` ... `</board>` |
| `<script type="text/x-dc" data-dc-script data-props='...'>` | `<script type="text/x-board" data-props='...'>` |
| `class Component extends DCLogic` | `class Component extends BoardLogic` |
| `Name.dc.html` | `Name.html` (already supported, `board-legacy-name`) |

Names that a board never contains stay as they are: `data-dc-at`, `#dc-root`, `#dc-bundle`, the `sc-import` marker, `sc-for`, `sc-if`.

## Approach

- Every reader accepts both forms. Boards in other repos keep rendering after an upgrade, with no migration step required.
- Writers (frame shell, export, `irsim init` template, skills, docs, trailer scripts) produce only the current form.
- One helper pair in `board-file.mjs` (both byte-equal copies): `currentFormOf(source)` rewrites the legacy forms to the current ones, line for line, and `legacyFormOf(source)` maps them back. `irsim lint --fix` uses `currentFormOf`.
- `closure.ts` hashes `legacyFormOf(source)` for `content` and `render`. A migrated board has the same hash as before, so its Approved or unchanged status and its thumbnail survive the rewrite.
- Runtime: `prepareSource` rewrites `import` and `dc-import` to the same `<template data-sc="import">`; `parse.js` and `support.js` query `board, x-dc` and `script[type="text/x-board"], script[type="text/x-dc"]`; `stamp.js` stamps inside `<board>` or `<x-dc>` and leaves `board` and `import` unstamped; `instantiate` passes one class as both `BoardLogic` and `DCLogic`.
- Lint, in both byte-equal `lint-design.mjs` copies:
  - `board-legacy-format` (warning): the board uses one of the legacy forms; fix text `irsim lint --fix rewrites it`.
  - `board-prop-reserved` (error): a `data-props` key is `name` or an HTML global attribute (`accesskey autocapitalize autofocus class contenteditable dir draggable enterkeyhint hidden id inert inputmode is itemid itemprop itemref itemscope itemtype lang nonce part popover slot spellcheck style tabindex title translate writingsuggestions`).
  - `board-template` and `board-import-missing` accept both forms.
- `irsim lint --fix` renames `.dc.html` to `.html` (as today) and rewrites every board with `currentFormOf`, then runs the build.
- Migrate this repo: `irsim lint --fix` on `design/`, rename the `title` prop of `CanvasFocusBar` to `heading` (and its use in `CanvasApp`), switch `.gitattributes` to `design/*.html`.

## Decisions

- Read both forms, write the current one: irsim is published (0.10.0) and users have legacy boards.
- `<board>` for the root: a plain word with no existing use in code or markup; the HTML parser keeps an unknown element in `<body>`.
- `text/x-board`: keeps the `x-` prefix that marks a non-standard script type, so browsers do not run it.
- `BoardLogic`: a descriptive name for the base class; no existing identifier uses it.
- `data-dc-script` is dropped: no code reads it.
- Hash on the legacy form: keeps existing approvals and baselines valid without a data migration in `.irsim/`.
- `board-legacy-format` is a warning, not an error: an old repo still passes `irsim lint`.
- `board-prop-reserved` is an error: such a prop is ambiguous on `<import>` and the fix is a rename.
- No runtime filtering of reserved names: the lint rule is enough and keeps `render.js` unchanged.
- Rejected: renaming `data-dc-at`, `#dc-root`, `#dc-bundle`. Boards never contain them; renaming them only adds risk to cached frames and stored comment targets.
- Rejected: dropping legacy reading. Every upgraded repo would break until it ran `--fix`.

## Milestones

1. Runtime and lib readers accept both forms; writers emit the current form; tests cover both.
2. Lint rules and `--fix` rewrite.
3. Docs, skills (source, then `scripts/sync-skills.sh`), template, AGENTS.md, trailer scripts.
4. Repo boards migrated, lint clean of `board-legacy-*`, visual check of rendered boards before and after.

## Risks

- A board source not rewritten line for line moves `data-dc-at` stamps and breaks stored comment targets. `currentFormOf` replaces tokens in place and never adds or removes a newline; a test checks the line count.
- `<import>` inside a table row is moved by the HTML parser if `prepareSource` misses it. A test covers `<import>` in a `<tr>`.
- A hash that changes for migrated boards marks every approved board as Changed. A test checks that `content` is the same for the legacy and the current form of one board.
- The two byte-equal pairs (`board-file.mjs`, `lint-design.mjs`) drift. Their equality tests run in the final check.
- `cloud-app` adds 34 legacy-form boards. It is migrated with `irsim lint --fix` after this branch merges.
