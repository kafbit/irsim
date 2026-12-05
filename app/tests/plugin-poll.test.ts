import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setTurnRunning, stopPolling, syncPoll } from '../../plugin/hooks/poll'
import type { Engine } from '../../plugin/hooks/api'

const SESSION = 's_pending'
const POLL_MS = 2000
const TTL_MS = 30_000
const GRACE_MS = 60_000

const realNow = Date.now

const flush = async (rounds = 4): Promise<void> => {
  for (let round = 0; round < rounds; round += 1) await new Promise<void>((resolve) => setTimeout(resolve, 0))
}

function world(options: { slowRefreshMs?: number; submit?: 'drop' | 'reject' } = {}) {
  let nowMs = 1_700_000_000_000
  let lastSeen = Number.NEGATIVE_INFINITY
  let held: { settle: () => void } | null = null
  let claimedOnce = false
  const registrations: number[] = []
  const registrationStarts: number[] = []
  const claims: number[] = []
  const releases: number[] = []
  const timers: (() => Promise<void> | void)[] = []
  const store = new Map<string, unknown>([[`listening:${SESSION}`, true]])
  Date.now = () => nowMs

  const $ = {
    session: { id: async () => SESSION, cwd: async () => '/work' },
    store: { get: async (key: string) => store.get(key) },
    env: { get: async () => undefined },
    process: {
      run: async (argv: string[]) => ({
        exitCode: 0,
        stdout: argv.includes('rev-parse') ? '/work' : '3238',
        stderr: '',
      }),
    },
    ui: { status: () => undefined },
    clock: {
      every: (_ms: number, run: () => Promise<void> | void) => {
        timers.push(run)
        return { cancel: () => {} }
      },
      sleep: async () => undefined,
    },
    prompt: {
      submit: async () => {
        await new Promise<void>((resolve) => {
          held = { settle: resolve }
        })
        if (options.submit === 'reject') throw new Error('queue lost')
        if (options.submit === 'drop') return { drop: 'the turn was interrupted' }
        return { text: 'Design canvas: 1 comment.' }
      },
    },
    http: {
      fetch: async (url: string) => {
        const path = new URL(url).pathname
        const json = (data: unknown) => ({ status: 200, ok: true, headers: {}, text: JSON.stringify(data) })
        if (path === '/api/sessions') {
          registrationStarts.push(nowMs)
          if (options.slowRefreshMs) await new Promise<void>((resolve) => setTimeout(resolve, options.slowRefreshMs))
          registrations.push(nowMs)
          lastSeen = nowMs
          return json({ ok: true })
        }
        if (path === '/api/comments/claim') {
          claims.push(nowMs)
          lastSeen = nowMs
          const first = !claimedOnce
          claimedOnce = true
          if (!first) return json({ count: 0 })
          return json({
            count: 1,
            text: 'Design canvas: 1 comment.',
            comments: [{ id: 'c_1', newReplies: [] }],
            approvals: [],
            variants: [],
            pages: [],
          })
        }
        if (path === '/api/comments/release') {
          releases.push(nowMs)
          return json({ ok: true })
        }
        return json({ ok: true })
      },
    },
  } as unknown as Engine

  return {
    $,
    registrations,
    registrationStarts,
    claims,
    releases,
    get held() {
      return held
    },
    settle() {
      held?.settle()
      held = null
    },
    async tick(steps = 1) {
      for (let step = 0; step < steps; step += 1) {
        nowMs += POLL_MS
        for (const run of timers) void run()
        await flush()
      }
    },
    async burst(count: number) {
      for (let step = 0; step < count; step += 1) {
        nowMs += POLL_MS
        for (const run of timers) void run()
      }
      await flush()
    },
    async advance(ms: number) {
      nowMs += ms
      for (const run of timers) void run()
      await flush()
    },
    get live() {
      return nowMs - lastSeen < TTL_MS
    },
  }
}

let w: ReturnType<typeof world> | null = null

beforeEach(() => {
  setTurnRunning(false)
})

afterEach(async () => {
  w?.settle()
  await flush()
  setTurnRunning(false)
  if (w) stopPolling(w.$)
  w = null
  Date.now = realNow
})

describe('a prompt submission that stays pending', () => {
  it('keeps the session registered until the turn starts, then keeps it through the turn', async () => {
    w = world()
    await syncPoll(w.$)
    await w.tick()
    expect(w.claims).toHaveLength(1)
    expect(w.held).not.toBeNull()

    await w.tick(15)
    expect(w.registrations).toHaveLength(15)
    expect(w.live).toBe(true)
    expect(w.claims).toHaveLength(1)

    setTurnRunning(true)
    const duringTurn = w.registrations.length
    await w.tick(14)
    expect(w.registrations.length).toBe(duringTurn + 14)
    expect(w.live).toBe(true)
    expect(w.releases).toHaveLength(0)

    w.settle()
    await flush()
    setTurnRunning(false)
    await w.tick(2)
    expect(w.claims.length).toBeGreaterThan(1)
  })

  it('keeps refreshing when turn.start and turn.complete land while the submit is still pending', async () => {
    w = world({ submit: 'drop' })
    await syncPoll(w.$)
    await w.tick()
    expect(w.held).not.toBeNull()

    setTurnRunning(true)
    setTurnRunning(false)
    await w.tick(10)
    expect(w.live).toBe(true)
    expect(w.claims).toHaveLength(1)
    expect(w.releases).toHaveLength(0)

    w.settle()
    await flush()
    expect(w.releases).toHaveLength(1)

    await w.tick()
    expect(w.claims.length).toBeGreaterThan(1)
  })

  it('releases a dropped claim when polling stopped while the submit was pending', async () => {
    w = world({ submit: 'drop' })
    await syncPoll(w.$)
    await w.tick()
    stopPolling(w.$)
    w.settle()
    await flush()
    expect(w.releases).toHaveLength(1)
  })
})

describe('a submission that is abandoned', () => {
  it('stops refreshing and releases the claim after 60 s, so claiming resumes', async () => {
    w = world()
    await syncPoll(w.$)
    await w.tick()
    expect(w.held).not.toBeNull()

    await w.tick(29)
    expect(w.live).toBe(true)
    expect(w.releases).toHaveLength(0)

    const refreshing = w.registrations.length
    await w.advance(GRACE_MS + POLL_MS)
    expect(w.releases).toHaveLength(1)

    await w.tick(10)
    expect(w.registrations.length).toBe(refreshing)
    expect(w.claims.length).toBeGreaterThan(1)
  })

  it('cuts off on elapsed time, not on the number of ticks', async () => {
    w = world()
    await syncPoll(w.$)
    await w.tick()

    for (let step = 0; step < 40; step += 1) await w.advance(GRACE_MS / 20)
    expect(w.releases).toHaveLength(1)
  })

  it('counts the 60 s from the end of the last turn', async () => {
    w = world()
    await syncPoll(w.$)
    await w.tick()
    setTurnRunning(true)
    await w.advance(GRACE_MS * 2)
    setTurnRunning(false)
    await w.tick()
    expect(w.releases).toHaveLength(0)
    await w.tick(30)
    expect(w.releases).toHaveLength(1)
  })

  it('releases once when an abandoned submission is dropped later', async () => {
    w = world({ submit: 'drop' })
    await syncPoll(w.$)
    await w.tick()
    await w.advance(GRACE_MS + POLL_MS)
    expect(w.releases).toHaveLength(1)
    w.settle()
    await flush()
    expect(w.releases).toHaveLength(1)
  })

  it('does not stack overlapping refresh calls', async () => {
    w = world({ slowRefreshMs: 80 })
    await syncPoll(w.$)
    setTurnRunning(true)
    await w.burst(5)
    expect(w.registrationStarts.length).toBe(1)
  })
})
