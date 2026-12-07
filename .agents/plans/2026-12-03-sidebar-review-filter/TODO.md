# Sidebar review tabs, right sidebar, section snapping and the comment form

- [x] `CanvasSidebar` All and Changed chips, row status, count and empty text; the docked composer stays
- [x] `CanvasSidebarChanged` and `CanvasSidebarChangedNone`, placed in `sidebar-and-pages-sidebar`
- [x] `sidebar-filter.ts` and `sidebar-filter.test.ts`
- [x] `sidebar.tsx` filter state, chips, count, row status, empty text
- [x] `page-canvas.tsx` passes `statusOf={approvals.stateOf}`
- [x] `AGENTS.md` sidebar row
- [x] Boards checked after the change: `CanvasSidebar`, `CanvasSidebarChanged`, `CanvasSidebarChangedNone` all ok
- [x] Compared the board and the app at 288 px through the checkout's dev server, by rendered DOM and computed styles. One difference found and fixed: the chip radius was 8 px against the board's 6 px. Screenshots are in the pull request description.
- [ ] A person looks at the screenshots and the canvas

## Section snapping
- [x] `CanvasAppSnappingSection` board and the `snappingSection` state on `CanvasApp`
- [x] `CanvasSettings` copy names frames and sections
- [x] `AGENTS.md` snapping row
- [x] Cherry-picked the parked board commit and resolved `canvas.json` by hand, so the existing boards keep their placement
- [x] `section-layer.tsx` tunes a label move with `tuneMove` and a handle resize with `tuneResize` against the frames it does not carry and the sections outside its subtree, and reports the guides
- [x] `page-canvas.tsx` passes `onGuides={showGuides}`
- [x] `settings-dialog.tsx` copy matches the board
- [x] `snap.test.ts` covers a section box against a frame and a section, on both axes, and the minimum width

## Shipped in the app on this branch
- [x] Sidebar: All and Changed tabs, row status, empty line, the hover focus button, the section focus and Arrange buttons, no docked composer
- [x] Right sidebar: the composer docked at the bottom in every mode, the nothing selected state, the Hide inspector button and the 44 px rail
- [x] Inspector: Arrange out, Device and Size above the Details accordion
- [x] Comment form: flexible card, wrapping footer, short labels with the tooltip
- [x] Section snapping: `tuneMove`/`tuneResize` with the guides through `onGuides`

## Checks
- [x] `bunx vitest run tests/sidebar-filter.test.ts tests/snap.test.ts tests/sections.test.ts tests/tidy-section.test.ts tests/selection-keymap.test.ts tests/canvas-page-edit.test.ts`: 84 passed
- [x] `bun test tests/arrange-request.test.ts`: 3 passed
- [x] `design_canvas check` on `CanvasAppSnappingSection`, `CanvasSettings` and `CanvasApp`: all ok
- [x] `bun run typecheck` and `bun run lint`
- [x] `irsim lint`: 0 errors, no `board-overlap`, no `layout:`
- [x] Page `canvas-app`: 147 boards, 0 failed
- [x] Page `canvas-system`: 14 ok, 0 failed
- [x] Pull request description: `PR.md`
- [x] CI on the pull request: `build` pass, `check` pass twice
- [x] Pull request #40 updated with this change, not merged

## Parked, not in this branch
- `feat/composer-context-tags` b84ff93
- `chore/connector-double-load` 5981ac1
- The legacy `.dc.html` rename
