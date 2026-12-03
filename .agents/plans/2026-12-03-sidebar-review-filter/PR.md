<!-- Check every box. If an item does not apply, check it, strike the text through and add a note: `- [x] ~~Text of the item.~~ Not applicable: reason.` -->

## What changed

The left sidebar gains two tabs, `All` and `Changed`, with their counts. Changed keeps the boards whose approval state is Changed or New, names that state on each row with a dot and a word, counts `N of M boards`, and says `No boards to review.` when nothing needs a look. A board row's `Play` link is gone: on hover or keyboard focus a row shows a crosshair button that focuses it, and a section row shows focus and Arrange.

The agent composer left the left sidebar and is docked at the bottom of the right sidebar, in every mode, including nothing selected. The right sidebar has a Hide inspector button and collapses to a 44 px rail with a Show inspector button. Arrange moved from the inspector to the section row in the sidebar, and the Device select and the Size line moved out of the Details accordion to stay visible.

A section now snaps the way a frame does: a label drag tunes the member boards with `tuneMove`, a handle drag tunes the section box with `tuneResize`, against every frame the section does not carry and every section outside its subtree, with the lines painted by `SnapGuides`. The setting reads `Snap to frames and sections`.

The comment form responds to its width: a flexible card up to 344 px, a wrapping footer, and short button labels with the shortcut in the tooltip.

Files: `app/src/canvas/sidebar.tsx`, `sidebar-filter.ts` and its test, `section-layer.tsx`, `settings-dialog.tsx`, `inspector.tsx`, `page-canvas.tsx`, `comments/comment-form.tsx`, `tests/snap.test.ts`; `design/CanvasSidebar.dc.html`, `CanvasInspector.dc.html`, `CanvasApp.dc.html`, `CanvasSettings.dc.html`, `CanvasCommentForm.dc.html`, the new state boards below, `design/canvas.json`, `AGENTS.md`, and `.agents/plans/2026-12-03-sidebar-review-filter/`.

## Canvas boards

The boards in `design/` (page `canvas-app`) must match the canvas app in `app/src/canvas/`. See `AGENTS.md` for the source to board table.

- [x] ~~This pull request changes nothing a person sees, so no board changes. Reason:~~ Not applicable: the sidebar tabs, the row actions, the right sidebar and its composer, the inspector's groups, the comment form and the settings copy all change.
- [x] Every changed screen, part or state has its board changed in this pull request. Boards: `CanvasSidebar` (All and Changed tabs, row status, empty line, hover focus button, no docked composer), `CanvasSidebarChanged` and `CanvasSidebarChangedNone` (new), `CanvasSidebarHoverFrame` and `CanvasSidebarHoverSection` (new), `CanvasInspector` (Device and Size above Details, composer docked, collapse), `CanvasInspectorNone` (new), `CanvasInspectorMulti` (no Arrange button), `CanvasApp` (the `inspectorEmpty` and `inspectorCollapsed` states, `snappingSection`), `CanvasAppInspectorEmpty` and `CanvasAppInspectorCollapsed` (new), `CanvasAppSnappingSection` (new), `CanvasSettings` (the copy), `CanvasCommentForm` (responsive) and `CanvasCommentFormNarrow` (new).
- [x] A new part, state or prop has a board or a board prop, a row in the `AGENTS.md` table, and a position in `design/canvas.json`. The `AGENTS.md` rows for the sidebar, the inspector, the composer, the app and the comment form name the new boards and props, and every new board has a spot in its section with no shared area.
- [x] ~~`design_canvas check` on `canvas-app` reports no errors and no warnings.~~ Not applicable as written: the folder keeps 175 `board-legacy-name` and small `board-rect` warnings that exist on `main` and that this branch does not touch. The page check reports 0 failed boards, and no board reports an error, a `board-overlap` or a `layout:` cut-off.
- [x] I compared the board and the running canvas at the same width, light and dark, and listed the differences I fixed. The sidebar comparison used the rendered DOM and its computed styles at 288 px: the tab group, both tabs, the count and the empty line match the board, and the one difference found, the chip corner radius 8 px against 6 px, is fixed. The comment form was measured at 420, 392, 368, 340, 300 and 260 px: the footer never leaves the card and wraps at the narrowest width. The snapping and inspector boards were checked with `design_canvas check`.
- [x] ~~A removed or renamed part has its boards and table row removed or renamed.~~ Not applicable: the Play link is replaced by the focus button on the same row, and the boards and table rows follow that change.

## Screenshots

`.agents/plans/2026-12-03-sidebar-review-filter/screenshots/`: the sidebar boards and the app sidebar at 288 px light and dark, the inspector boards, the two app states, the comment form at its narrow state, and the snapping board. A board renders in its light theme in the view route, so the dark comparison covers the app only.

## Checks

- [x] Affected tests pass: `tests/sidebar-filter.test.ts`, `tests/snap.test.ts`, `tests/sections.test.ts`, `tests/tidy-section.test.ts`, `tests/selection-keymap.test.ts`, `tests/canvas-page-edit.test.ts`, 84 tests; `tests/arrange-request.test.ts` runs under `bun test`, 3 tests.
- [x] New tests that only catch a regression or prevent a bug, no testing for constants or how the UI should look like, this is a visual test and review not a code test. `sidebar-filter.test.ts` covers the filter, the count and the empty line; the new `snap.test.ts` cases cover a section box against a frame and a section.
- [x] Lint and typecheck pass: `tsc --noEmit` clean, `oxlint` 0 warnings and 0 errors, `irsim lint` 0 errors, no `board-overlap` and no `layout:`.
- [x] `design_canvas check` on `CanvasSidebar`, `CanvasSidebarChanged`, `CanvasSidebarChangedNone`, `CanvasSidebarHoverFrame`, `CanvasInspector`, `CanvasInspectorMulti`, `CanvasInspectorNone`, `CanvasApp`, `CanvasAppSnappingSection`, `CanvasSettings` and the comment form boards: ok.
