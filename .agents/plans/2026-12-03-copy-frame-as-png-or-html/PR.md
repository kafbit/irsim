<!-- Check every box. If an item does not apply, check it, strike the text through and add a note: `- [x] ~~Text of the item.~~ Not applicable: reason.` -->

## What changed

The Copy submenu of one frame now holds `Copy as PNG` and `Copy as HTML` below `Copy frame name`.

`Copy as PNG` renders the board at the size it is placed at in the canvas and writes the PNG to
the clipboard. A browser that cannot put an image on the clipboard, or that refuses the write,
gets the file as a download instead, so the frame is never lost. `Copy as HTML` copies the source
of the board file in the design folder, which is the file an agent or another tool pastes.

Both items belong to a single frame: a section, a part of a section and a selection of several
frames keep the name item alone, because a picture and a source file are one frame's.

Files: `app/src/canvas/context-menu-model.ts`, `app/src/canvas/context-menu.tsx`,
`app/src/canvas/clipboard.ts` (new), `app/src/canvas/page-canvas.tsx`,
`app/src/lib/board-name.ts`, `app/src/ui/icons.ts`,
`app/src/app/api/boards/[board]/image/route.ts` (new),
`app/src/app/api/boards/[board]/source/route.ts` (new), the three new test files and
`app/tests/context-menu-model.test.ts`, `design/CanvasContextMenu.dc.html`,
`design/CanvasFrameMenuCopy.dc.html`, `design/canvas.json`, and this folder.

The PNG route reuses the browser, the ready handshake and the settle wait of the board check, so
the picture is the board the check renders, not a second renderer.

The same pull request fixes a React warning that any selected board with a Changed or New approval
raised: the inspector's agent composer carried the same key as the approval box passed above it,
so two children shared the key of the board. The composer key is now namespaced, and the composer
still remounts on a board change, so a draft does not follow the selection.

## Canvas boards

The boards in `design/` (page `canvas-app`) must match the canvas app in `app/src/canvas/`. See `AGENTS.md` for the source to board table.

- [x] ~~This pull request changes nothing a person sees, so no board changes. Reason:~~ Not applicable: the Copy submenu grows two items.
- [x] Every changed screen, part or state has its board changed in this pull request. Boards: `CanvasContextMenu` (the copy group of a single frame) and `CanvasFrameMenuCopy` (the state that draws the open Copy submenu; taller, and titled `Frame: context menu, copy submenu`).
- [x] A new part, state or prop has a board or a board prop, a row in the `AGENTS.md` table, and a position in `design/canvas.json`. No board, part or prop is new: the two items join the existing Copy group on `CanvasContextMenu`, which the table already names, and `CanvasFrameMenuCopy` keeps its place in `frames-right-click-menu`.
- [x] ~~`design_canvas check` on `canvas-app` reports no errors and no warnings.~~ Not applicable as written: the page check times out on this folder's 140 boards and the folder keeps 166 `board-legacy-name` and small `board-rect` warnings that exist on `main`. The changed boards pass `design_canvas check` one by one: `CanvasFrameMenuCopy` ok, `CanvasContextMenu` ok, `CanvasFrameMenu` ok, `CanvasFrameMenuMany` ok, and the `canvas-system` page reports 14 ok, 0 failed. `irsim lint` reports 0 errors and no `board-overlap`, and no changed board reports a `layout:` cut-off.
- [x] I compared the board and the running canvas at the same width, light and dark, and listed the differences I fixed. Board and app match on the three labels, their order, the image and code icons, the 38 px rows and the submenu surface. Also checked in the running canvas: `Copy as HTML` puts the board source on the clipboard and shows `Copied CanvasFrameMenu as HTML`; `Copy as PNG` puts `image/png` on the clipboard and shows `Copied CanvasFrameMenu as a PNG`. No difference was left to fix.
- [x] ~~A removed or renamed part has its boards and table row removed or renamed.~~ Not applicable: nothing is removed or renamed. `CanvasFrameMenuCopy` is retitled, and its canvas entry follows the board.

## Screenshots

Six images belong in this description as GitHub user content, never as files in this repository: the `CanvasFrameMenuCopy` and `CanvasContextMenu` boards with the copy submenu open, the running canvas in light and dark with the same submenu, and the two notices `Copied CanvasFrameMenu as HTML` and `Copied CanvasFrameMenu as a PNG`.

## Checks

- [x] Affected tests pass: `board-image-route`, `board-source-route`, `clipboard`, `context-menu-model`, and the full suite at 1103 tests, 0 failures.
- [x] New tests that only catch a regression or prevent a bug, no testing for constants or how the UI should look like, this is a visual test and review not a code test. The new tests cover: the menu gives the two extra items to one frame and not to a selection or a section; the source route answers the file for both name suffixes and 404s a file that is not a board; the image route answers the PNG at the placed size and 502s a board that renders no picture; the helper downloads the PNG when the browser cannot copy an image and when the write is refused.
- [x] Lint and typecheck pass: `tsc --noEmit` clean, `oxlint` 0 warnings and 0 errors, `irsim lint` 0 errors.
- [x] `design_canvas check` on the changed boards: ok, and `CanvasFrameMenu` and `CanvasFrameMenuMany` still ok.
- [x] The inspector key warning reproduced in this checkout's dev server with the `/api/approvals` response marked Changed for the selected board: three `Encountered two children with the same key` errors before the fix, none after, and a composer draft still clears when another board is selected.
