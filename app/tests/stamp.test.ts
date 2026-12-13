import { describe, expect, it, vi } from 'vitest'
import { parseBoard, prepareSource, resetDeprecationWarnings } from '../public/runtime/parse.js'
import { stampLines } from '../public/runtime/stamp.js'

const board = [
  '<!doctype html>',
  '<html><head><script src="./support.js"></script></head>',
  '<body>',
  '<x-dc>',
  '<helmet>',
  '<style>.a > .b{color:red}</style>',
  '<div class="in-helmet"></div>',
  '</helmet>',
  '<div class="page">',
  '  <sc-for list="{{rows}}" as="row">',
  '    <span title="a > b">{{row.name}}</span>',
  '  </sc-for>',
  '  <dc-import name="Table"></dc-import>',
  '  <br/>',
  '  <sc-if value="{{open}}"><button>Go</button></sc-if>',
  '</div>',
  '<script type="text/x-dc" data-props="{}">',
  'const html = "<div>not a tag</div>"',
  '</script>',
  '</x-dc>',
  '<footer>outside</footer>',
  '</body></html>',
].join('\n')

const stamps = (source: string): [string, string][] =>
  [...source.matchAll(/<([a-z0-9-]+)\s[^>]*?data-irsim-at="([^"]+)"/gi)].map((m) => [
    m[1] ?? '',
    m[2] ?? '',
  ])

const importDoc = (source: string): Document => {
  const name = source.match(/<template data-irsim-tag="import" name="([^"]+)"/)?.[1] ?? ''
  const attrs = [
    { name: 'data-irsim-tag', value: 'import' },
    { name: 'name', value: name },
  ]
  const template = {
    nodeType: 1,
    localName: 'template',
    namespaceURI: 'http://www.w3.org/1999/xhtml',
    content: { childNodes: [] },
    attributes: attrs,
    getAttribute: (attr: string) => attrs.find((item) => item.name === attr)?.value ?? null,
  }
  const root = { nodeType: 1, localName: 'board', childNodes: [template] }
  return {
    querySelector: (selector: string) => (selector === 'board, x-dc' ? root : null),
  } as unknown as Document
}

describe('stampLines', () => {
  const out = stampLines(board, 'Leads')

  it('stamps each opening tag with the board and its line in the source', () => {
    expect(stamps(out)).toEqual([
      ['div', 'Leads:9'],
      ['span', 'Leads:11'],
      ['br', 'Leads:14'],
      ['button', 'Leads:15'],
    ])
  })

  it('keeps the number of lines', () => {
    expect(out.split('\n')).toHaveLength(board.split('\n').length)
  })

  it('leaves the control tags, helmet, script, style and x-dc alone', () => {
    expect(out).toContain('<x-dc>')
    expect(out).toContain('<helmet>')
    expect(out).toContain('<div class="in-helmet"></div>')
    expect(out).toContain('<style>')
    expect(out).toContain('<script type="text/x-dc" data-props="{}">')
    expect(out).toContain('<sc-for list="{{rows}}" as="row">')
    expect(out).toContain('<sc-if value="{{open}}">')
    expect(out).toContain('<dc-import name="Table">')
    expect(out).toContain('const html = "<div>not a tag</div>"')
  })

  it('changes nothing outside x-dc', () => {
    const [before] = out.split('<x-dc>')
    expect(before).toBe(board.split('<x-dc>')[0])
    expect(out.endsWith('</x-dc>\n<footer>outside</footer>\n</body></html>')).toBe(true)
  })

  it('puts the stamp right after the tag name and survives a quoted ">"', () => {
    expect(out).toContain('<span data-irsim-at="Leads:11" title="a > b">')
    expect(out).toContain('<br data-irsim-at="Leads:14"/>')
  })

  it('stamps inside a board root and leaves the board and import tags unstamped', () => {
    const source = [
      '<!doctype html>',
      '<html><body>',
      '<board>',
      '<div class="page">',
      '  <import name="Table"></import>',
      '  <span title="a > b">{{row.name}}</span>',
      '</div>',
      '</board>',
      '</body></html>',
    ].join('\n')
    const out = stampLines(source, 'Leads')
    expect(stamps(out)).toEqual([
      ['div', 'Leads:4'],
      ['span', 'Leads:6'],
    ])
    expect(out).toContain('<board>')
    expect(out).toContain('<import name="Table">')
    expect(out).not.toContain('<board data-irsim-at')
    expect(out).not.toContain('<import data-irsim-at')
  })

  it('returns a source without a board root untouched', () => {
    expect(stampLines('<div>plain</div>', 'Leads')).toBe('<div>plain</div>')
  })

  it('skips comments', () => {
    const source = '<x-dc>\n<!-- <div> -->\n<p>x</p>\n</x-dc>'
    expect(stamps(stampLines(source, 'B'))).toEqual([['p', 'B:3']])
  })
})

describe('prepareSource', () => {
  it('stamps before the control tags become templates', () => {
    const out = prepareSource(board, 'Leads')
    expect(out).toContain('<template data-irsim-tag="for" list="{{rows}}" as="row">')
    expect(out).toContain('<template data-irsim-tag="import" name="Table">')
    expect(out).toContain('<span data-irsim-at="Leads:11"')
    expect(out.split('\n')).toHaveLength(board.split('\n').length)
  })

  it('turns an import into the same template marker as dc-import', () => {
    const out = prepareSource('<board><import name="A" x="1"></import></board>')
    expect(out).toContain('<template data-irsim-tag="import" name="A" x="1">')
    expect(out).toContain('</template>')
    expect(out).not.toContain('<import')
    expect(prepareSource('<important>keep</important>')).toBe('<important>keep</important>')
  })

  it('keeps an import in a table row as a template and parses it as an import node', () => {
    const source = '<board><table><tr><import name="Cell"></import></tr></table></board>'
    const out = prepareSource(source)
    expect(out).toContain(
      '<table><tr><template data-irsim-tag="import" name="Cell"></template></tr></table>',
    )
    expect(parseBoard(importDoc(out)).template[0]).toMatchObject({ type: 'import', name: 'Cell' })
  })

  it('parses a direct import element when prepareSource did not rewrite it', () => {
    const attrs = [{ name: 'name', value: 'Cell' }]
    const child = {
      nodeType: 1,
      localName: 'import',
      namespaceURI: 'http://www.w3.org/1999/xhtml',
      childNodes: [],
      attributes: attrs,
      getAttribute: (attr: string) => attrs.find((item) => item.name === attr)?.value ?? null,
    }
    const root = { nodeType: 1, localName: 'board', childNodes: [child] }
    const doc = {
      querySelector: (selector: string) => (selector === 'board, x-dc' ? root : null),
    } as unknown as Document
    expect(parseBoard(doc).template[0]).toMatchObject({ type: 'import', name: 'Cell' })
  })

  it('does not stamp without a board name', () => {
    expect(prepareSource(board)).not.toContain('data-irsim-at')
  })

  it('warns once on legacy dc-import, x-dc, and text/x-dc, and stays silent on current forms', () => {
    resetDeprecationWarnings()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      prepareSource('<board><import name="A"></import></board>')
      expect(warn).not.toHaveBeenCalled()

      prepareSource('<x-dc><dc-import name="A"></dc-import></x-dc>')
      prepareSource('<x-dc><dc-import name="B"></dc-import></x-dc>')
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toContain('<dc-import> is deprecated')

      const legacyRoot = { nodeType: 1, localName: 'x-dc', childNodes: [] }
      const legacyScript = {
        getAttribute: (attr: string) => (attr === 'type' ? 'text/x-dc' : attr === 'data-props' ? '{}' : null),
        hasAttribute: (attr: string) => attr === 'data-dc-script',
        textContent: '',
      }
      const legacyDoc = {
        querySelector: (selector: string) =>
          selector === 'board, x-dc' ? legacyRoot : legacyScript,
      } as unknown as Document
      parseBoard(legacyDoc)
      parseBoard(legacyDoc)
      expect(warn).toHaveBeenCalledTimes(3)
      expect(warn.mock.calls[1]?.[0]).toContain('<x-dc> is deprecated')
      expect(warn.mock.calls[2]?.[0]).toContain('text/x-dc')
    } finally {
      warn.mockRestore()
    }
  })
})
