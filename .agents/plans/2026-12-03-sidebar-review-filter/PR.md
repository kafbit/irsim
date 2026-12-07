<!-- Check every box. If an item does not apply, check it, strike the text through and add a note: `- [x] ~~Text of the item.~~ Not applicable: reason.` -->

## What changed

The left sidebar gains two tabs, `All` and `Changed`, with their counts. Changed keeps the boards whose approval state is Changed or New, names that state on each row with a dot and a word, counts `N of M boards`, and says `No boards to review.` when nothing needs a look. A board row's `Play` link is gone: on hover or keyboard focus a row shows a crosshair button that focuses it, and a section row shows focus and Arrange.

The agent composer left the left sidebar and is docked at the bottom of the right sidebar, in every mode, including nothing selected. The right sidebar has a Hide inspector button and collapses to a 44 px rail with a Show inspector button. Arrange moved from the inspector to the section row in the sidebar, and the Device select and the Size line moved out of the Details accordion to stay visible.

Sections snap the way frames do. A section label drag puts the carried boards on the grid step and snaps the section box (`tuneSectionMove`). A handle drag snaps the dragged edges and then applies the section's fit (`tuneSectionResize`). A frame drag or resize also snaps to every section that holds none of the moving frames. The setting reads `Snap to frames and sections`.

The comment card is 344 px wide, narrower on a narrow canvas. Its buttons show `Cancel (Esc)` and `Save (Ctrl+Enter)`, and the short labels when the card content is narrower than 315 px.

Ask the agent and Generate variants open the right sidebar, including from a collapsed inspector or an open thread panel. A half typed message stays in the composer when the selection changes. The sidebar Arrange button is disabled for a section that has no direct board.

Files: `app/src/canvas/` (`sidebar.tsx`, `sidebar-filter.ts`, `section-layer.tsx`, `snap.ts`, `use-frame-edit.ts`, `settings-dialog.tsx`, `inspector.tsx`, `page-canvas.tsx`, `composer-model.ts`, `comments/`), their tests, the boards below, `design/canvas.json`, `AGENTS.md`, and `.agents/plans/2026-12-03-sidebar-review-filter/`.

## Canvas boards

The boards in `design/` (page `canvas-app`) must match the canvas app in `app/src/canvas/`. See `AGENTS.md` for the source to board table.

- [x] ~~This pull request changes nothing a person sees, so no board changes. Reason:~~ Not applicable: the sidebar tabs, the row actions, the right sidebar and its composer, the inspector's groups, the comment form and the settings copy all change.
- [x] Every changed screen, part or state has its board changed in this pull request. Boards: `CanvasSidebar` (All and Changed tabs, row status, empty line, hover focus button, no docked composer), `CanvasSidebarChanged` and `CanvasSidebarChangedNone` (new), `CanvasSidebarHoverFrame` and `CanvasSidebarHoverSection` (new), `CanvasInspector` (Device and Size above Details, composer docked, collapse), `CanvasInspectorNone` (new), `CanvasInspectorMulti` (no Arrange button), `CanvasApp` (the `inspectorEmpty` and `inspectorCollapsed` states, `snappingSection`), `CanvasAppInspectorEmpty` and `CanvasAppInspectorCollapsed` (new), `CanvasAppSnappingSection` (new), `CanvasSettings` (the copy), `CanvasCommentForm` (responsive) and `CanvasCommentFormNarrow` (new).
- [x] A new part, state or prop has a board or a board prop, a row in the `AGENTS.md` table, and a position in `design/canvas.json`. The `AGENTS.md` rows for the sidebar, the inspector, the composer, the app and the comment form name the new boards and props, and every new board has a spot in its section with no shared area.
- [x] `design_canvas check` on `canvas-app` reports no errors and no warnings. `canvas-app`: 156 boards, 0 failed. `canvas-system`: 15 boards, 0 failed.
- [x] I compared the board and the running canvas at the same width, light and dark, and listed the differences I fixed. Fixed: the review tabs are full width above the count, the comment card is 344 px with the shortcut labels, the nothing-selected hint appears once, and the docked composer was cut off by 48 px on the `CanvasApp` boards that show the inspector. Boards render in the light theme in the view route, so the dark comparison covers the app only.
- [x] ~~A removed or renamed part has its boards and table row removed or renamed.~~ Not applicable: the Play link is replaced by the focus button on the same row, and the boards and table rows follow that change.

## Screenshots

Board `CanvasAppSelected`:

![CanvasAppSelected board](https://github.com/user-attachments/assets/52e33520-40ac-4f0d-ba1a-12967b410c99)

Running canvas, light:

![Running canvas, light](https://github.com/user-attachments/assets/f09e60b1-2bd8-4402-b690-cf87709f2bc0)

Running canvas, dark:

![Running canvas, dark](https://github.com/user-attachments/assets/b7390e6c-6f16-497b-9206-ce10be3a0986)

Board `CanvasSidebarHoverSection`:

![CanvasSidebarHoverSection board](https://github.com/user-attachments/assets/29218cc7-5dfe-4df1-8c67-f2cbb650a3e2)

Comment card in the running canvas:

![Comment card](https://github.com/user-attachments/assets/682d073b-6d23-4368-9aca-0135477494bf)

## Checks

- [x] Affected tests pass: `bun test --isolate` on `snap`, `composer-model`, `sidebar-filter`, `sections`, `tidy-section`, `selection-keymap`, `canvas-page-edit`, `arrange-request`, `frame-edit`, `comments`, `context-menu-model` and `canvas-layout`: 212 passed, 0 failed.
- [x] New tests that only catch a regression or prevent a bug, no testing for constants or how the UI should look like, this is a visual test and review not a code test. They cover the section composer scope, the snap targets of sections and frames, a section move that stops at its neighbour, the grid step on a section move, and the dropped guide of a clamped resize.
- [x] Lint and typecheck pass: `tsc --noEmit` clean, `oxlint` 0 warnings and 0 errors, `irsim lint` 0 errors, 17 small `board-rect` warnings, no `board-overlap` and no `layout:`.
- [x] Checked in a browser against the running canvas: Ask the agent and Generate variants with the inspector shown, collapsed and replaced by the thread panel; the draft after a selection change; a section drag and a frame drag onto a section edge.

