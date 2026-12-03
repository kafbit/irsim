import { afterEach, describe, expect, it } from 'vitest'
import { setTurnRunning, stopPolling, syncPoll } from '../../plugin/hooks/poll'
import type { Engine } from '../../plugin/hooks/api'

const SESSION = 's_pending'
const POLL_MS = 2000
const TTL_MS = 30_000

type Held = { settle: () => void }

const flush = () => new Promise<void>((resolve) => setTimeout(resolve, 0))

function world() {
  let now = 0
  let lastSeen = Number.NEGATIVE_INFINITY
  let held: Held | null = null
  let claimed = false
  const registrations: number[] = []
  const claims: number[] = []
  const timers: (() => Promise<void> | void)[] = []
  const store = new Map<string, unknown>([[`listening:${SESSION}`, true]])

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
        return { text: 'Design canvas: 1 comment.' }
      },
    },
    http: {
      fetch: async (url: string) => {
        const path = new URL(url).pathname
        if (path === '/api/sessions') {
          registrations.push(now)
          lastSeen = now
        }
        if (path === '/api/comments/claim') {
          claims.push(now)
          const first = !claimed
          claimed = true
          return {
            status: 200,
            ok: true,
            headers: {},
            text: JSON.stringify(
              first ? { count: 1, text: 'Design canvas: 1 comment.' } : { count: 0 },
            ),
          }
        }
        return { status: 200, ok: true, headers: {}, text: '{"ok":true}' }
      },
    },
  } as unknown as Engine

  return {
    $,
    registrations,
    claims,
    get held() {
      return held
    },
    async tick(steps = 1) {
      for (let step = 0; step < steps; step += 1) {
        now += POLL_MS
        for (const run of timers) void run()
        await flush()
      }
    },
    live: () => now - lastSeen < TTL_MS,
  }
}

let current: ReturnType<typeof world> | null = null

afterEach(async () => {
  current?.held?.settle()
  await flush()
  setTurnRunning(false)
  if (current) stopPolling(current.$)
  current = null
})

describe('a prompt submission that stays pending', () => {
  it('keeps the session registered across the 30 second timeout until the turn starts', async () => {
    const w = (current = world())
    await syncPoll(w.$)
    await w.tick()
    expect(w.claims).toHaveLength(1)
    expect(w.held).not.toBeNull()

    await w.tick(15)
    expect(w.registrations).toHaveLength(15)
    expect(w.live()).toBe(true)
    expect(w.claims).toHaveLength(1)

    w.held?.settle()
    await flush()
    setTurnRunning(true)
    const afterSubmit = w.registrations.length
    await w.tick(15)
    expect(w.registrations).toHaveLength(afterSubmit + 15)
    expect(w.live()).toBe(true)
    expect(w.claims).toHaveLength(1)

    setTurnRunning(false)
    stopPolling(w.$)
  })

  it('stops refreshing when the submission is abandoned, so a closed session expires', async () => {
    const w = (current = world())
    await syncPoll(w.$)
    await w.tick()
    expect(w.held).not.toBeNull()

    await w.tick(15)
    expect(w.live()).toBe(true)

    await w.tick(60)
    const stopped = w.registrations.length
    expect(w.live()).toBe(false)

    await w.tick(20)
    expect(w.registrations).toHaveLength(stopped)
    expect(w.live()).toBe(false)
    expect(w.claims).toHaveLength(1)

    w.held?.settle()
    await flush()
    stopPolling(w.$)
  })
})
