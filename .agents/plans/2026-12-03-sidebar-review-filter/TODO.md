# Sidebar review filter

- [x] `CanvasSidebar` All and Changed chips, row status, count and empty text; the docked composer stays
- [x] `CanvasSidebarChanged` and `CanvasSidebarChangedNone`, placed in `sidebar-and-pages-sidebar`
- [x] `sidebar-filter.ts` and `sidebar-filter.test.ts`
- [x] `sidebar.tsx` filter state, chips, count, row status, empty text
- [x] `page-canvas.tsx` passes `statusOf={approvals.stateOf}`
- [x] `AGENTS.md` sidebar row
- [x] Boards checked after the change: `CanvasSidebar`, `CanvasSidebarChanged`, `CanvasSidebarChangedNone` all ok
- [x] Compared the board and the app at 288 px through the checkout's dev server, by rendered DOM and computed styles. One difference found and fixed: the chip radius was 8 px against the board's 6 px. Screenshots are in `screenshots/`.
- [ ] A person looks at the screenshots and the canvas

## Checks
- [x] `bunx vitest run tests/sidebar-filter.test.ts`
- [x] `bun run typecheck` and `bun run lint`
- [x] `irsim lint`: 0 errors, no `board-overlap`, no `layout:`
- [x] Page `canvas-app`: 140 boards, 0 failed
- [x] Page `canvas-system`: 14 ok, 0 failed
- [x] Pull request description: `PR.md`

## Parked, not in this branch
- `feat/section-snapping` 3bc74db
- `feat/composer-context-tags` b84ff93
- `chore/connector-double-load` 5981ac1
- The legacy `.dc.html` rename
