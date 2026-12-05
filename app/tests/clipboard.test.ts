import { afterEach, describe, expect, it, vi } from 'vitest'
import { canCopyImage, copyImage } from '../src/canvas/clipboard'

const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' })

type Link = { href: string; download: string; clicked: number }
type Writing = { write: ReturnType<typeof vi.fn> }

const fakeDom = (write?: ReturnType<typeof vi.fn>) => {
  const links: Link[] = []
  vi.stubGlobal('URL', {
    ...URL,
    createObjectURL: () => 'blob:frame',
    revokeObjectURL: () => {},
  })
  vi.stubGlobal('document', {
    body: { appendChild: () => {} },
    createElement: () => {
      const link: Link = { href: '', download: '', clicked: 0 }
      links.push(link)
      return {
        set href(value: string) {
          link.href = value
        },
        set download(value: string) {
          link.download = value
        },
        click: () => {
          link.clicked += 1
        },
        remove: () => {},
      }
    },
  })
  vi.stubGlobal('navigator', { clipboard: write ? ({ write } as Writing) : undefined })
  return links
}

describe('copyImage', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('downloads the PNG in a browser that cannot copy an image', async () => {
    const links = fakeDom()
    vi.stubGlobal('ClipboardItem', undefined)
    expect(canCopyImage()).toBe(false)
    expect(await copyImage(blob, 'Leads.png')).toBe('downloaded')
    expect(links).toEqual([{ href: 'blob:frame', download: 'Leads.png', clicked: 1 }])
  })

  it('puts the PNG on the clipboard when the browser can', async () => {
    const write = vi.fn(async () => {})
    const links = fakeDom(write)
    vi.stubGlobal('ClipboardItem', class {
      constructor(readonly items: Record<string, Blob>) {}
    })
    expect(canCopyImage()).toBe(true)
    expect(await copyImage(blob, 'Leads.png')).toBe('copied')
    expect(write).toHaveBeenCalledTimes(1)
    expect(links).toHaveLength(0)
  })

  it('downloads the PNG when the clipboard refuses the write', async () => {
    const write = vi.fn(async () => {
      throw new Error('not allowed')
    })
    const links = fakeDom(write)
    vi.stubGlobal('ClipboardItem', class {
      constructor(readonly items: Record<string, Blob>) {}
    })
    expect(await copyImage(blob, 'Leads.png')).toBe('downloaded')
    expect(links[0]?.download).toBe('Leads.png')
  })
})
