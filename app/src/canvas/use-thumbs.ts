'use client'

import { useCallback, useRef, useState } from 'react'

export function useThumbs() {
  const [revs, setRevs] = useState<Record<string, number>>({})
  const [reconnects, setReconnects] = useState(0)
  const opened = useRef(false)
  const [queued, setQueued] = useState<ReadonlySet<string>>(() => new Set())
  const onThumb = useCallback((name: string) => {
    setRevs((prev) => ({ ...prev, [name]: (prev[name] ?? 0) + 1 }))
  }, [])
  // The first opening is the page load. A later one follows a gap in which `thumb` events were lost.
  const onOpen = useCallback(() => {
    if (opened.current) setReconnects((value) => value + 1)
    opened.current = true
  }, [])
  const onQueued = useCallback((name: string, waiting: boolean) => {
    setQueued((prev) => {
      if (prev.has(name) === waiting) return prev
      const next = new Set(prev)
      if (waiting) next.add(name)
      else next.delete(name)
      return next
    })
  }, [])
  return { revs, reconnects, queued: queued.size, onThumb, onOpen, onQueued }
}
