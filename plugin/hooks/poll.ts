import { api, listenKey, publicBaseUrl, registerSession } from './api'
import type { Claim, Engine, Release } from './api'

const POLL_MS = 2000
const SUBMIT_GRACE_MS = 60_000
const SUBMIT_GRACE_TICKS = SUBMIT_GRACE_MS / POLL_MS
const statusLine = (url: string): string =>
  url ? `canvas ${url} · listening` : 'canvas · listening'

let timer: { cancel: () => void } | null = null
let isPolling = false
let turnRunning = false
let pendingSubmitTicks: number | null = null

export const setTurnRunning = (running: boolean): void => {
  turnRunning = running
  if (running) pendingSubmitTicks = null
}

const releaseOf = (sessionId: string, claim: Claim): Release => ({
  sessionId,
  comments: (claim.comments ?? []).map((comment) => comment.id),
  approvals: (claim.approvals ?? []).map((approval) => approval.id),
  variants: (claim.variants ?? []).map((request) => request.id),
  pages: (claim.pages ?? []).map((request) => request.id),
  replies: (claim.comments ?? []).flatMap((comment) =>
    (comment.newReplies ?? []).map((reply) => ({ comment: comment.id, at: reply.at })),
  ),
})

export async function syncPoll($: Engine): Promise<void> {
  const sessionId = await $.session.id()
  const isOn = Boolean(await $.store.get(listenKey(sessionId)))
  if (isOn && !timer) {
    timer = $.clock.every(POLL_MS, () => poll($))
    const url = await publicBaseUrl($).catch(() => '')
    if (timer) $.ui.status(statusLine(url))
  } else if (!isOn && timer) {
    timer.cancel()
    timer = null
    $.ui.status(undefined)
  }
}

async function poll($: Engine): Promise<void> {
  const sessionId = await $.session.id()
  if (!(await $.store.get(listenKey(sessionId)))) return await syncPoll($)
  if (turnRunning) {
    await registerSession($, await $.session.cwd(), sessionId).catch(() => undefined)
    return
  }
  if (pendingSubmitTicks !== null) {
    if (pendingSubmitTicks >= SUBMIT_GRACE_TICKS) {
      pendingSubmitTicks = null
      return
    }
    pendingSubmitTicks += 1
    await registerSession($, await $.session.cwd(), sessionId).catch(() => undefined)
    return
  }
  if (isPolling) return
  isPolling = true
  try {
    const claim = await api<Claim>($, '/api/comments/claim', {
      method: 'POST',
      body: { sessionId },
    })
    if (claim.count > 0 && claim.text) {
      pendingSubmitTicks = 0
      let delivered = false
      try {
        delivered = await $.prompt
          .submit({ text: claim.text })
          .then((result) => result?.drop === undefined)
          .catch(() => false)
      } finally {
        pendingSubmitTicks = null
      }
      if (!delivered)
        await api($, '/api/comments/release', {
          method: 'POST',
          body: releaseOf(sessionId, claim),
        }).catch(() => undefined)
    }
  } catch {
    return
  } finally {
    isPolling = false
  }
}

export function stopPolling($: Engine): void {
  timer?.cancel()
  timer = null
  pendingSubmitTicks = null
  $.ui.status(undefined)
}
