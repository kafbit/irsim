# Sidebar review filter and section snapping

## Goal
A review of a page can show only the boards that need a look: an All and Changed filter beside the board count, the state of a board on its sidebar row, and a line when nothing needs a look. A section dragged or resized sticks to the frames and sections around it, the way a frame already does.

## Base
The branch is rebased onto `origin/main` (`ac58ed0`, release 0.11.0). The layout checks this work started from are already in main: `irsim lint` gained `board-overlap` and the check gained the `layout:` warning in #29, and the frame sizes and positions they flagged were fixed there. What is left on this branch is the review filter.

## Boards
- `design/CanvasSidebar.html`: an All and Changed chip group next to the count, the review count on the Changed chip, a Changed or New dot and label on each board row, `N of M boards` in Changed, and the empty text. The docked composer stays.
- `design/CanvasSidebarChanged.html` and `CanvasSidebarChangedNone.html` (new): `filter="changed"`, and `review="none"` for the second. Both sit in `sidebar-and-pages-sidebar` beside `CanvasSidebarIconPicker`.
- `AGENTS.md`: the sidebar line of the source to board table names the two new boards.

## App
- `app/src/canvas/sidebar-filter.ts`: `reviewStatus`, `filterBoards`, `countLabel`, `emptyText`. Tests in `app/tests/sidebar-filter.test.ts`.
- `app/src/canvas/sidebar.tsx`: the `filter` state, which resets on a page change, the chips with `aria-pressed`, the count, the status on a row, and the empty text. `BoardRow` takes the status as a prop.
- `app/src/canvas/page-canvas.tsx`: passes `statusOf={approvals.stateOf}` to `Sidebar`. The state is the one the frames already show, `'changed'`, `'new'`, `'approved'` or nothing.

## Section snapping
### Boards
- `design/CanvasAppSnappingSection.html` (new): `CanvasApp` with `state="snappingSection"`, placed in `app-screens-interaction` beside `CanvasAppCanvasMenu`.
- `design/CanvasApp.html`: the `snappingSection` state draws a dragged Reports section on the top edge of the Data table frame, the section in the ring color, both guide lines, and the section sidebar.
- `design/CanvasSettings.html`: the checkbox reads `Snap to frames and sections`, and its description names a frame or a section.
- `AGENTS.md`: the snapping row lists `canvas/section-layer.tsx` and `CanvasAppSnappingSection`.

### App
- `app/src/canvas/section-layer.tsx`: a label drag tunes the carried members with `tuneMove`; a handle drag tunes the section box with `tuneResize`, after the fit clamp. The targets are every frame the section does not carry and every section outside its subtree. The guides go out through the new `onGuides` prop and are cleared when the gesture ends. `Ctrl` or `Cmd` frees a gesture, and a step with snapping off skips both, as a frame drag does.
- `app/src/canvas/page-canvas.tsx`: passes `onGuides={showGuides}` to `SectionLayer`, so `SnapGuides` paints the lines.
- `app/src/canvas/settings-dialog.tsx`: the copy the board shows.
- `app/tests/snap.test.ts`: a section box against a frame and against a section, a move on each axis, a resize on two handles, no self snap, and the minimum width.

### Decisions
- The same preference, threshold and step apply to frames and sections, because `CanvasSettings` has one setting.
- A section snaps by the box the canvas draws, title bar included, which is what a person sees.
- A sub-section is not a target for its own parent and the other way round.
- A resize is clamped to the section's fit before and after the tune, so a snap cannot cut a board out.
- A snapped guide that the fit clamp then moves is still reported for the gesture; the line shows where the pointer tried to land.

## Decisions
- A board is in the review when its state is Changed or New. An approved board, and one that is as it was first seen, is not.
- The filter and the search apply together. The review count on the chip ignores the search; the count label follows it.
- The count is `N of M boards` in Changed and `N boards` in All.
- The empty line is `No boards to review.` in Changed without a search, otherwise `No boards match`.
- The filter reads the approval state of the frames. It adds no second notion of changed.
- The docked composer stays in the sidebar.
- The chips fit the board at 288 px: 26 px high, 6 px radius, 10 px inline padding, 12 px text, 600 when pressed and 500 otherwise.

## Parked work, on its own branches
- `feat/composer-context-tags` (b84ff93): the composer tag and thread scope boards, with `.agents/plans/2026-12-03-composer-context-tags/`.
- `chore/connector-double-load` (5981ac1): the `README.md` and `scripts/install-agents.sh` warning.
- The legacy `.dc.html` rename is not done. `irsim lint` still reports the warnings that existed before this branch.

## Risks
- The snapping targets are rebuilt once per gesture from the sections and boards of the render, so a section that moves during another gesture is not a target until the next one.
- A filter that hides a board also hides its section, so a page whose only changed board sits in a sub-section shows the chain down to it. The indent comes from the existing renderer.
- The sidebar is redrawn on every approval change, because `statusOf` is a new prop on a component that already re-renders on a manifest or page change.

## Checks
See `TODO.md` and `PR.md`.
