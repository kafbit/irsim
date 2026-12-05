'use client'

import { useCallback, useState } from 'react'

export function useThumbs() {
  const [revs, setRevs] = useState<Record<string, number>>({})
  const [opens, setOpens] = useState(0)
  const [queued, setQueued] = useState<ReadonlySet<string>>(() => new Set())
  const onThumb = useCallback((name: string) => {
    setRevs((prev) => ({ ...prev, [name]: (prev[name] ?? 0) + 1 }))
  }, [])
  const onOpen = useCallback(() => setOpens((value) => value + 1), [])
  const onQueued = useCallback((name: string, waiting: boolean) => {
    setQueued((prev) => {
      if (prev.has(name) === waiting) return prev
      const next = new Set(prev)
      if (waiting) next.add(name)
      else next.delete(name)
      return next
    })
  }, [])
  return { revs, opens, queued: queued.size, onThumb, onOpen, onQueued }
}
