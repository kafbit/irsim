<!-- Check every box. If an item does not apply, check it, strike the text through and add a note: `- [x] ~~Text of the item.~~ Not applicable: reason.` -->

## What changed

The sidebar gains an All and Changed filter beside the board count. Changed keeps the boards whose approval state is Changed or New, names that state on each row with a dot and a word, counts `N of M boards`, and says `No boards to review.` when nothing needs a look. The state is the one the frames already show, so the filter adds no second notion of changed.

A section now snaps the way a frame does. Dragging a section label tunes the member boards with `tuneMove`, and dragging a handle tunes the section box with `tuneResize`, against every frame the section does not carry and every section outside its subtree. The matched lines are painted by `SnapGuides`. The setting and its copy now cover frames and sections, and the copy reads `Snap to frames and sections`.

Files: `app/src/canvas/sidebar-filter.ts` (new), `app/src/canvas/sidebar.tsx`, `app/src/canvas/section-layer.tsx`, `app/src/canvas/settings-dialog.tsx`, `app/src/canvas/page-canvas.tsx` (two props), `app/tests/sidebar-filter.test.ts` (new), `app/tests/snap.test.ts`, `design/CanvasSidebar.dc.html`, `design/CanvasApp.dc.html`, `design/CanvasSettings.dc.html`, `design/CanvasSidebarChanged.dc.html`, `design/CanvasSidebarChangedNone.dc.html` and `design/CanvasAppSnappingSection.dc.html` (new), `design/canvas.json`, `AGENTS.md`, and `.agents/plans/2026-12-03-sidebar-review-filter/`.

The layout checks this branch started from are already in main (#29): `board-overlap` in `irsim lint`, the `layout:` warning in the board check, and a drag that moves only the frames it names. Neither change here touches them.

## Canvas boards

The boards in `design/` (page `canvas-app`) must match the canvas app in `app/src/canvas/`. See `AGENTS.md` for the source to board table.

- [x] ~~This pull request changes nothing a person sees, so no board changes. Reason:~~ Not applicable: the sidebar count, its filter, its rows and its empty line change, and the settings copy and the snapping state change.
- [x] Every changed screen, part or state has its board changed in this pull request. Boards: `CanvasSidebar` (the All and Changed filter, the Changed or New mark on a row, the count, the empty line, the docked composer kept), `CanvasSidebarChanged` and `CanvasSidebarChangedNone` (new), `CanvasApp` (the `snappingSection` state, with the dragged section, the ring border and both guide lines), `CanvasAppSnappingSection` (new state board), `CanvasSettings` (the copy).
- [x] A new part, state or prop has a board or a board prop, a row in the `AGENTS.md` table, and a position in `design/canvas.json`. The sidebar boards have a row in the sidebar line and a spot in `sidebar-and-pages-sidebar`. The snapping row names `canvas/section-layer.tsx` and `CanvasAppSnappingSection`, and the new board sits in `app-screens-interaction`. No two boards share area.
- [x] ~~`design_canvas check` on `canvas-app` reports no errors and no warnings.~~ Not applicable as written: the folder keeps 169 `board-legacy-name` and small `board-rect` warnings that exist on `main` and that this branch does not touch. The page check reports 141 boards, 0 failed, and no board reports an error, a `board-overlap` or a `layout:` cut-off.
- [x] I compared the board and the running canvas at the same width, light and dark, and listed the differences I fixed. The sidebar comparison used the rendered DOM and its computed styles at 288 px rather than a person looking at pixels: the chip group, both buttons, the count and the empty line now match the board. The one difference found was the chip corner radius, 8 px in the app and 6 px on the board, and it is fixed. The snapping boards were checked with `design_canvas check`, and the guides and the ring colors come from the same tokens on both sides. The screenshots below are for the pixel review.
- [x] ~~A removed or renamed part has its boards and table row removed or renamed.~~ Not applicable: nothing is removed or renamed.

## Screenshots

`.agents/plans/2026-12-03-sidebar-review-filter/screenshots/`:

| Board | Running app |
|---|---|
| `board-sidebar.png` (All) | `app-light.png`, `app-dark.png` |
| `board-changed.png` (Changed, 4 of 6) | `app-light-changed.png`, `app-dark-changed.png`, 0 of 141 |
| `board-changed-none.png` (Changed, nothing) | `app-light-changed.png`, `app-dark-changed.png` |
| `CanvasAppSnappingSection.png` | no app screenshot: a drag in progress cannot be captured from the running canvas without a recording |
| `CanvasSettings.png` | not captured, the copy is the only change |

The app sidebar screenshots come from the checkout's dev server and show `0 of 141 boards` with the empty line, because this project has no Changed or New board to show; the boards draw that state with demo data. A board renders in its light theme in the view route, so the dark comparison covers the app.

## Checks

- [x] Affected tests pass: `app/tests/sidebar-filter.test.ts` and `app/tests/snap.test.ts`, with `sections`, `selection-keymap` and `tidy-section`, 77 tests in 5 files.
- [x] New tests that only catch a regression or prevent a bug, no testing for constants or how the UI should look like, this is a visual test and review not a code test. `sidebar-filter.test.ts` covers which boards a filter and a search keep, the count line and the empty line. `snap.test.ts` covers a section box against a frame and against a section, on both axes, that a section does not snap to itself, and the minimum width.
- [x] Lint and typecheck pass: `tsc --noEmit` clean, `oxlint` 0 warnings and 0 errors on 229 files and on the 4 `bin/lib` files, `irsim lint` 0 errors, no `board-overlap` and no `layout:`.
- [x] `design_canvas check` on `CanvasSidebar`, `CanvasSidebarChanged`, `CanvasSidebarChangedNone`, `CanvasApp`, `CanvasAppSnappingSection` and `CanvasSettings`: ok. Page `canvas-app`: 141 boards, 0 failed. Page `canvas-system`: 14 ok, 0 failed.
