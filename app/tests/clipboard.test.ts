import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { canCopyImage, copyImage, copyPlainText } from '../src/canvas/clipboard'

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

describe('copyPlainText', () => {
  afterEach(() => vi.unstubAllGlobals())

  const insecure = (copies: boolean) => {
    const field = {
      value: '',
      style: {},
      setAttribute: () => {},
      select: () => {},
      setSelectionRange: vi.fn(),
      remove: vi.fn(),
    }
    vi.stubGlobal('navigator', { clipboard: undefined })
    vi.stubGlobal('document', {
      activeElement: null,
      body: { appendChild: () => {} },
      createElement: () => field,
      execCommand: () => copies,
    })
    return field
  }

  it('copies through a hidden field where there is no async clipboard', async () => {
    const field = insecure(true)
    await copyPlainText('prompt')
    expect(field.value).toBe('prompt')
    expect(field.remove).toHaveBeenCalled()
  })

  it('uses the hidden field when the async clipboard refuses the write', async () => {
    const field = insecure(true)
    const writeText = vi.fn().mockRejectedValue(new Error('NotAllowedError'))
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    await copyPlainText('prompt')
    expect(writeText).toHaveBeenCalled()
    expect(field.value).toBe('prompt')
  })

  it('selects the whole text by range, which iOS Safari needs for a read-only field', async () => {
    const field = insecure(true)
    await copyPlainText('prompt')
    expect(field.setSelectionRange).toHaveBeenCalledWith(0, 6)
  })

  it('puts the field inside the open menu, which would take the focus back from outside', async () => {
    insecure(true)
    const inMenu = vi.fn()
    const inBody = vi.fn()
    const menu = { appendChild: inMenu }
    Object.assign(document, {
      activeElement: { closest: () => menu, focus: () => {} },
      body: { appendChild: inBody },
    })
    await copyPlainText('Home')
    expect(inMenu).toHaveBeenCalled()
    expect(inBody).not.toHaveBeenCalled()
  })

  it('puts the field in the body outside a menu, and gives the focus back without scrolling', async () => {
    insecure(true)
    const inBody = vi.fn()
    const focus = vi.fn()
    Object.assign(document, {
      activeElement: { closest: () => null, focus },
      body: { appendChild: inBody },
    })
    await copyPlainText('Home')
    expect(inBody).toHaveBeenCalled()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
  })

  it('removes the field and fails when the browser refuses the copy command', async () => {
    const field = insecure(false)
    await expect(copyPlainText('prompt')).rejects.toThrow('did not copy')
    expect(field.remove).toHaveBeenCalled()
  })
})

describe('copy actions', () => {
  it('write to the clipboard only in canvas/clipboard.ts, which handles plain HTTP', () => {
    const src = join(import.meta.dirname, '../src')
    const direct = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.tsx?$/.test(file) && !file.endsWith('canvas/clipboard.ts'))
      .filter((file) =>
        /clipboard\??\s*\.\s*write(Text)?\b|execCommand\(\s*['"]copy['"]/.test(
          readFileSync(join(src, file), 'utf8'),
        ),
      )
    expect(direct).toEqual([])
  })
})
