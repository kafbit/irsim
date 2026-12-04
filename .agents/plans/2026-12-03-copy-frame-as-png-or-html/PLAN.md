# Copy a frame as a PNG or as HTML

## Goal

The Copy submenu of the frame context menu copies a frame's name today. Add two items that
copy the frame itself: its picture as a PNG, and its source as HTML. A frame only: a section, a
part of a section and a selection of several frames keep the name item alone.

## Boards

- `CanvasContextMenu` — the Copy submenu of a single frame gains `Copy as PNG` and
  `Copy as HTML` below `Copy frame name`. Every other target keeps one item.
- `CanvasFrameMenuCopy` — the state that draws that submenu. The frame grows from 344 to 424 px
  so the three-item submenu fits, and its title becomes `Frame: context menu, copy submenu`.
- `CanvasContextMenu` itself carried `"": {width, height}` instead of `$preview`, so it rendered
  at 1440 x 900 and covered the icon picker boards. Renamed to `$preview` at 240 x 300.

## App

- `app/src/canvas/context-menu-model.ts` — `copy-png` and `copy-html` join the Copy submenu of a
  single frame.
- `app/src/canvas/context-menu.tsx`, `app/src/ui/icons.ts` — `Image` and `FileCode` icons.
- `app/src/app/api/boards/[board]/image/route.ts` (new) — renders the board at the size it is
  placed at with the same `withBrowser` / `inspectBoard` path the check and thumbnails use, and
  answers the PNG. No store: it is always the current board.
- `app/src/app/api/boards/[board]/source/route.ts` (new) — answers the source of the board file,
  with `boardSource` in `app/src/lib/board-name.ts`.
- `app/src/canvas/clipboard.ts` (new) — writes an image to the clipboard, or offers it as a
  download when the browser cannot copy an image or refuses the write.
- `app/src/canvas/page-canvas.tsx` — the two handlers and their notices.
- Tests: `board-image-route`, `board-source-route`, `clipboard`, and the copy items in
  `context-menu-model`.

## Choices, as confirmed

1. The PNG goes to the clipboard, with a download fallback when the clipboard cannot take an
   image.
2. HTML is the source of the board file in the design folder, not the rendered frame markup.
3. Both items exist for a single frame only.
