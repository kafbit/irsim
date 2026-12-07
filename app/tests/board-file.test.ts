import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  boardFileName,
  boardNameOf,
  BOARD_SUFFIX,
  currentFormOf,
  hasLegacyForm,
  isBoardSource,
  LEGACY_SUFFIX,
  legacyFormOf,
  listBoards,
} from '../src/lib/board-file.mjs'

const BOARD = '<x-dc><div>board</div></x-dc>'

const LEGACY_BOARD = `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="utf-8"><title>Leads</title>
<script src="./support.js"></script></head><body>
<x-dc><table><tr><td><dc-import name="Row" a="1"></dc-import></td></tr></table></x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":800,"height":600}}'>
class Component extends DCLogic { renderVals() { return {} } }
</script></body></html>`

const CURRENT_BOARD = `<!doctype html>
<html lang="en" dir="ltr"><head><meta charset="utf-8"><title>Leads</title>
<script src="./support.js"></script></head><body>
<board><table><tr><td><import name="Row" a="1"></import></td></tr></table></board>
<script type="text/x-board" data-props='{"$preview":{"width":800,"height":600}}'>
class Component extends BoardLogic { renderVals() { return {} } }
</script></body></html>`

describe('suffixes and names', () => {
  it('exposes both suffixes', () => {
    expect(BOARD_SUFFIX).toBe('.html')
    expect(LEGACY_SUFFIX).toBe('.dc.html')
  })

  it('strips either suffix and leaves a bare name', () => {
    expect(boardNameOf('Leads.html')).toBe('Leads')
    expect(boardNameOf('Leads.dc.html')).toBe('Leads')
    expect(boardNameOf('Leads')).toBe('Leads')
  })

  it('recognises the board marker', () => {
    expect(isBoardSource('<x-dc>a</x-dc>')).toBe(true)
    expect(isBoardSource('<script type="text/x-dc" data-props="{}"></script>')).toBe(true)
    expect(isBoardSource('<html><body>plain page</body></html>')).toBe(false)
  })

  it('recognises both current-form markers', () => {
    expect(isBoardSource('<board>a</board>')).toBe(true)
    expect(isBoardSource('<script type="text/x-board" data-props="{}"></script>')).toBe(true)
    expect(isBoardSource("<script type='text/x-board'></script>")).toBe(true)
  })
})

describe('board formats', () => {
  it('currentFormOf rewrites a full legacy board in place', () => {
    const result = currentFormOf(LEGACY_BOARD)
    expect(result).toBe(CURRENT_BOARD)
    expect(result.split('\n')).toHaveLength(LEGACY_BOARD.split('\n').length)
  })

  it('currentFormOf is idempotent', () => {
    expect(currentFormOf(currentFormOf(LEGACY_BOARD))).toBe(CURRENT_BOARD)
  })

  it('legacyFormOf reverses currentFormOf and leaves a legacy source alone', () => {
    expect(legacyFormOf(currentFormOf(LEGACY_BOARD))).toBe(LEGACY_BOARD)
    expect(legacyFormOf(LEGACY_BOARD)).toBe(LEGACY_BOARD)
  })

  it.each([
    `<script type="text/x-dc" data-dc-script data-props='{}'>`,
    `<script type='text/x-dc' data-dc-script data-props='{}'>`,
    `<script type="text/x-dc" data-dc-script>`,
    `<script type="text/x-dc" data-props='{}'>`,
    `<script data-dc-script type="text/x-dc">`,
    `<script type="text/x-dc"\n  data-dc-script>`,
    `<script type="text/x-dc"\tdata-dc-script>`,
    `<script type="text/x-dc" data-dc-script="">`,
  ])('maps the rewrite of %s back to the same bytes', (tag) => {
    const source = `<x-dc></x-dc>${tag}</script>`
    expect(legacyFormOf(currentFormOf(source))).toBe(source)
  })

  it('currentFormOf keeps the quotes and leaves a spelling it cannot map back', () => {
    expect(currentFormOf(`<script type='text/x-dc' data-dc-script>`)).toBe(`<script type='text/x-board'>`)
    expect(currentFormOf(`<script type="text/x-dc">`)).toBe(`<script type="text/x-dc">`)
  })

  it('legacyFormOf keeps single quotes and scopes script rewrites to script tags', () => {
    const single = `<board></board><script type='text/x-board' data-props="{}"></script>`
    expect(legacyFormOf(single)).toBe(
      `<x-dc></x-dc><script type='text/x-dc' data-dc-script data-props="{}"></script>`,
    )
    const prose = `<board><pre> type="text/x-board"</pre></board><script type="text/x-board" data-props="{}"></script>`
    expect(legacyFormOf(prose)).toBe(
      `<x-dc><pre> type="text/x-board"</pre></x-dc><script type="text/x-dc" data-dc-script data-props="{}"></script>`,
    )
  })

  it('hasLegacyForm finds every legacy token and accepts the current form', () => {
    expect(hasLegacyForm(LEGACY_BOARD)).toBe(true)
    expect(hasLegacyForm(CURRENT_BOARD)).toBe(false)
    for (const token of ['<dc-import', '<x-dc', 'text/x-dc', 'data-dc-script', 'extends DCLogic']) {
      expect(hasLegacyForm(`<html>${token}</html>`)).toBe(true)
    }
    expect(hasLegacyForm('<board><import name="A"></import></board>')).toBe(false)
  })
})

describe('board files on disk', () => {
  let dir = ''
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'board-file-'))
  })
  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('finds a file with only the new suffix', () => {
    writeFileSync(join(dir, 'A.html'), BOARD)
    expect(boardFileName(dir, 'A')).toBe('A.html')
  })

  it('finds a file with only the legacy suffix', () => {
    writeFileSync(join(dir, 'A.dc.html'), BOARD)
    expect(boardFileName(dir, 'A')).toBe('A.dc.html')
  })

  it('prefers the new suffix when both exist', () => {
    writeFileSync(join(dir, 'A.html'), BOARD)
    writeFileSync(join(dir, 'A.dc.html'), BOARD)
    expect(boardFileName(dir, 'A')).toBe('A.html')
  })

  it('uses the legacy file when the new name holds a page that is not a board', () => {
    writeFileSync(join(dir, 'A.html'), '<html><body>plain page</body></html>')
    writeFileSync(join(dir, 'A.dc.html'), BOARD)
    expect(boardFileName(dir, 'A')).toBe('A.dc.html')
  })

  it('returns null when the new name is not a board and no legacy file exists', () => {
    writeFileSync(join(dir, 'A.html'), '<html><body>plain page</body></html>')
    expect(boardFileName(dir, 'A')).toBeNull()
  })

  it('returns null for no file and for a bad name', () => {
    expect(boardFileName(dir, 'A')).toBeNull()
    writeFileSync(join(dir, 'a-b.html'), BOARD)
    expect(boardFileName(dir, 'a-b')).toBeNull()
    expect(boardFileName(dir, '../A')).toBeNull()
  })

  it('lists a mixed folder sorted, once per name', () => {
    writeFileSync(join(dir, 'Zed.html'), BOARD)
    writeFileSync(join(dir, 'Old.dc.html'), BOARD)
    writeFileSync(join(dir, 'Both.html'), BOARD)
    writeFileSync(join(dir, 'Both.dc.html'), BOARD)
    writeFileSync(join(dir, 'Notes.html'), '<html><body>not a board</body></html>')
    writeFileSync(join(dir, 'canvas.json'), '{}')
    expect(listBoards(dir)).toEqual([
      { name: 'Both', file: 'Both.html', legacy: false },
      { name: 'Old', file: 'Old.dc.html', legacy: true },
      { name: 'Zed', file: 'Zed.html', legacy: false },
    ])
  })

  it('lists nothing for a missing folder', () => {
    mkdirSync(join(dir, 'x'))
    expect(listBoards(join(dir, 'missing'))).toEqual([])
  })
})

describe('the two copies of the helper', () => {
  it('are byte-equal', () => {
    const bin = readFileSync(join(import.meta.dirname, '../../bin/lib/board-file.mjs'))
    const app = readFileSync(join(import.meta.dirname, '../src/lib/board-file.mjs'))
    expect(app.equals(bin)).toBe(true)
  })
})
