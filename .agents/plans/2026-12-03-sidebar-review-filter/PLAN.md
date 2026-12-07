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
- `app/src/canvas/section-layer.tsx`: a label drag uses `tuneSectionMove` (grid step on the carried boards, snapping on the section box); a handle drag uses `tuneSectionResize` (`tuneResize`, then the fit clamp). The targets are every frame the section does not carry and every section that is not the section, a descendant or an ancestor. The guides go out through the new `onGuides` prop and are cleared when the gesture ends. `Ctrl` or `Cmd` frees a gesture, and a step with snapping off skips both, as a frame drag does.
- `app/src/canvas/page-canvas.tsx`: passes `onGuides={showGuides}` to `SectionLayer`, so `SnapGuides` paints the lines.
- `app/src/canvas/settings-dialog.tsx`: the copy the board shows.
- `app/tests/snap.test.ts`: a section box against a frame and against a section, a move on each axis, a resize on two handles, no self snap, and the minimum width.

### Decisions
- The same preference, threshold and step apply to frames and sections, because `CanvasSettings` has one setting.
- A section snaps by the box the canvas draws, title bar included, which is what a person sees.
- A sub-section is not a target for its own parent and the other way round.
- A resize is clamped to the section's fit before and after the tune, so a snap cannot cut a board out.
- A guide is dropped when the fit clamp moves its edge.
- A dragged or resized frame also snaps to every section that holds none of the moving frames.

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

## Right sidebar: the composer moves there, and it collapses
From the canvas comment on `CanvasSidebar` line 60. App code is not written yet; the boards are.

### Boards
- `design/CanvasSidebar.html`: the docked composer and its `composerScope` value are gone, so the left sidebar ends at `UpdateNotice`.
- `design/CanvasInspector.html`: the right sidebar is a full height column with a header row that carries a Hide inspector button, a scrolling body, and the agent composer docked at the bottom in every mode. Prop `mode` gains `none` for nothing selected, where the header reads `Nothing selected` and the body is empty. Prop `collapsed` draws a 44 px rail with a Show inspector button instead of the panel.
- `design/CanvasApp.html`: states `inspectorEmpty` and `inspectorCollapsed`, so the whole app shows the right sidebar with nothing selected and the collapsed rail. The panel wrapper width follows the state, 288 px or 44 px.
- New state boards: `CanvasInspectorNone` (mode `none`), `CanvasAppInspectorEmpty`, `CanvasAppInspectorCollapsed`.
- `AGENTS.md`: the inspector row names the two modes, the collapse and the docked composer; the composer row no longer lists `CanvasSidebar` and names the inspector dock; the app row names the two new state boards.

### App work to follow
- `app/src/canvas/page-canvas.tsx`: mount the right sidebar with no selection, so `InspectorHost` returns an inspector in mode `none` instead of `null`, and carry a `collapsed` state with its toggle. The left sidebar loses its composer, which frees the bottom of `sidebar.tsx`.
- `app/src/canvas/inspector.tsx`: move `AgentComposer` to a footer outside the scrolling body, keep it mounted in every mode, add the `none` header and the collapse button and rail, and take the scope from the mode: `board`, `boards` or `page`.
- Tests: none for the layout; the scope choice can go through the existing `composer-model` tests if it moves there.

## Sidebar rows: Play goes, a focus button shows on hover
From the canvas comment on `CanvasSidebar` line 38. Board only; app code follows once confirmed.

### Boards
- `design/CanvasSidebar.html`: the `Play` link leaves every board row. Each board row and each section header row gains a 24 px crosshair icon button, `Focus <title>`, hidden at rest and shown on row hover or when the row holds keyboard focus. The button carries `class="cv-focus"` and the row `class="cv-row" data-hover`, so the rule lives in the board style block; `prefers-reduced-motion` drops the fade.
- Prop `hover` (`none`, `frame`, `section`) forces the reveal for the two states a static board cannot hover into.
- New state boards: `CanvasSidebarHoverFrame` (a frame row hovered) and `CanvasSidebarHoverSection` (a section row hovered), both in `sidebar-and-pages-sidebar`.
- `AGENTS.md`: the sidebar row names the two new boards and prop `hover`.

### App work to follow
- `app/src/canvas/sidebar.tsx`: drop the `playHref` link and its Play icon. Add the button with `group-hover:opacity-100 opacity-0 focus-visible:opacity-100`, `aria-label={`Focus ${board.title}`}`, and `onClick={() => onFocusBoard(board.name)}`; on a section header, `onFocusSection(id)`. The button must not swallow the row's select action, so it stays its own button.
- `app/src/canvas/page-canvas.tsx`: pass `onFocusSection`, which moves the camera to the section's placed bounds.

## Sidebar tabs: Boards, Waiting and Complete sessions
From the canvas comment on `CanvasSidebar` line 18. Board only; app code follows once confirmed.

### Boards
- `design/CanvasSidebar.html`: a tab strip under the search field, `Boards`, `Waiting (N)` and `Complete (N)`, in the same segmented style as the All and Changed chips. Boards keeps the count, the All and Changed chips and the board rows. Waiting and Complete replace the list with the agent sessions: a group label, then a row per session with a state dot, the session label, its branch and what it holds, and the count.
- Both lists scroll inside the sidebar, so a long list never grows the frame.
- New state boards: `CanvasSidebarWaiting` (two sessions), `CanvasSidebarComplete` (two sessions), `CanvasSidebarSessionsEmpty` (Waiting with nothing). Props `tab` (`boards`, `waiting`, `complete`) and `sessions` (`some`, `none`).
- `AGENTS.md`: the sidebar row names the three new boards and the two props.

### What waiting and complete mean
A session is waiting when something addressed to it is queued or delivered and not resolved: a comment (`CommentStatus`), an approval (`status: queued | delivered`) or a page request. It is complete when nothing addressed to it is left. The data is already in the store per session id, and `listSessions()` gives the live sessions.

### App work to follow
- `app/src/canvas/sidebar.tsx`: the `tab` state, the three tabs, and a session list built from `/api/sessions` plus the open comments, approvals and page requests of the page. A row opens the thread panel for that session, the same action the session picker uses.
- `app/src/canvas/page-canvas.tsx`: pass the sessions and the per-session counts, and keep the board filter working only on the Boards tab.
- If complete means a finished agent turn rather than nothing left for the session, the rule swaps to the session's turn state and the counts come from the session info instead.

## Arrange returns to the sidebar; Device and Size leave Details
From the canvas comment on `CanvasInspector` in `CanvasInspectorMulti`. Board only; app code follows once confirmed.

### Boards
- `design/CanvasInspector.html`: the `Arrange...` button leaves the section actions, which keep the Section menu. The `Device` select and the `Size` line move out of the Details accordion into an always-visible `Frame` section above it; `File` and `Imports` stay in Details. The `Frame` block is under `notMulti`, so the multi view shows the section actions only.
- `design/CanvasSidebar.html`: a section header row now carries a second hover button, `Arrange <section>`, a 14 px grid icon next to the focus button, in the same 24 px reveal group. Board rows get no Arrange, because a board has nothing to lay out.
- `CanvasArrange`, `CanvasArrangeGrid` and `CanvasArrangeWrap` are unchanged. They are the modal that the sidebar button opens.
- `AGENTS.md`: the inspector row says Device and Size sit above Details and that Arrange opens from the sidebar; the sidebar row names the Arrange button.

### App work to follow
- `app/src/canvas/inspector.tsx`: drop the `Arrange...` button from `InspectorMulti` and its `arranging` opener; move `Size` and `Device` out of the `details` block into a section that always renders.
- `app/src/canvas/sidebar.tsx`: an `onArrangeSection` prop on a section header row, with the same hover reveal as the focus button; `page-canvas.tsx` wires it to `tidySection(sectionId)`, the path the inspector used.
- Tests: `tidy-section` already covers the arrange request; no new test unless the entry point moves logic.

## Comment form: the card and the footer follow their width
From the canvas comment on `CanvasCommentForm` line 38, on `CanvasCommentFormAutoSendNone`. Board only; app code follows once confirmed.

### What was wrong, measured
The card had a fixed `width: 320px` and the footer could not shrink, so at 368 px the `Save (Ctrl+Enter)` button ended at 354, 10 px past the card's right edge at 344, and the card's own scroll width was 329 against 320. Below 320 the fixed card overflowed the preview.

### Boards
- `design/CanvasCommentForm.html`: the card is `width: 100%; max-width: 344px; min-width: 0` and `container-type: inline-size`. The footer is a wrapping row with a row gap, and both buttons may shrink, truncate and carry the full label in `title`. Below a 315 px card the buttons show `Cancel` and `Save` and hide the shortcut hints; above it they show `Cancel (Esc)` and `Save (Ctrl+Enter)`.
- New state board `CanvasCommentFormNarrow` at 260 px, where the footer wraps Save onto the second line, placed in `comments-comment-form`.
- `AGENTS.md`: the comment form row records the container, the label rule and the new board.

### Checked widths
368, 392 and 420: no overflow, the card's scroll width stays under its width, and at 392 and 420 the long labels fit. 340, 300 and 260: short labels, and at 260 the footer wraps to a second line with nothing past the card. The page never scrolls sideways.

### App work to follow
- `app/src/canvas/comments/comment-form.tsx`: the same two changes in Tailwind, `w-full max-w-[344px] min-w-0` plus `@container`, and a `flex-wrap` footer with `min-w-0` buttons and the short label under a container query, or the plain CSS the board uses.
- No test: the widths are the evidence, and there is no logic to unit test.
