import { describe, expect, it } from 'vitest'
import {
  readThumbError,
  type Seen,
  thumbFix,
  thumbPrompt,
  thumbUrl,
  thumbView,
} from '../src/canvas/thumb-model'
import { NO_CHROMIUM } from '../src/lib/board-check'

describe('thumbView', () => {
  const src = '/api/thumbs/Tiny?h=a'
  const url = thumbUrl(src, 0, 0, 0)
  const failed: Seen = { url, status: 'failed', reason: 'board error: x' }

  it('asks again after a board change or a reconnect, and draws the old answer until then', () => {
    expect(thumbView(failed, url).requested).toBe(false)
    for (const next of [thumbUrl('/api/thumbs/Tiny?h=b', 0, 0, 0), thumbUrl(src, 0, 1, 0)]) {
      expect(thumbView(failed, next)).toMatchObject({ requested: true, reason: 'board error: x' })
      expect(thumbView({ url, status: 'loaded' }, next)).toMatchObject({
        requested: true,
        picture: 'loaded',
      })
      expect(thumbView({ url, status: 'pending' }, next).requested).toBe(true)
    }
  })

  it('counts only what the server is rendering, not an image that did not load yet', () => {
    expect(thumbView({ url, status: 'pending' }, url).waiting).toBe(true)
    expect(thumbView({ url, status: 'stale' }, url).waiting).toBe(true)
    expect(thumbView({ url, status: 'checking' }, url).waiting).toBe(false)
    expect(thumbView(failed, url).waiting).toBe(false)
  })
})

describe('readThumbError', () => {
  const read = (body: string, status: number, type = 'text/plain;charset=UTF-8') =>
    readThumbError(new Response(body, { status, headers: { 'Content-Type': type } }))

  it('tells a queued render from a finished one and from a failure', async () => {
    expect(await read('pending', 202)).toEqual({ status: 'pending' })
    expect(await read('bytes', 200, 'image/webp')).toEqual({ status: 'ready' })
    expect(await read('board error: x\n    at y', 404)).toEqual({
      status: 'failed',
      reason: 'board error: x',
    })
  })

  it('does not show an HTML error page as the reason', async () => {
    expect(await read('<!doctype html>', 500, 'text/html')).toEqual({
      status: 'failed',
      reason: 'the thumbnail request failed (500)',
    })
  })
})

describe('thumbFix', () => {
  it('asks for a restart for the failures the server keeps until it restarts', () => {
    expect(thumbFix(NO_CHROMIUM, 'Tiny')).toContain('restart irsim serve')
    expect(thumbFix('IRSIM_BROWSER is not an executable file: /x', 'Tiny')).toContain(
      'restart irsim serve',
    )
  })
})

describe('thumbPrompt', () => {
  it('names the board, the error, the URLs and the check, with the names encoded in the URLs', () => {
    const prompt = thumbPrompt({
      board: 'Tiny',
      reason: 'board error: x',
      origin: 'http://box:3000',
      page: 'my page',
    })
    expect(prompt).toContain('board Tiny')
    expect(prompt).toContain('Error: board error: x')
    expect(prompt).toContain('Page: http://box:3000/p/my%20page\n')
    expect(prompt).toContain('Board: http://box:3000/p/my%20page?board=Tiny')
    expect(prompt).toContain('irsim bridge tool --action check --board Tiny')
  })
})
