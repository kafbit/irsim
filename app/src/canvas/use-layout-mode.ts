'use client'

import { useEffect, useState } from 'react'

export type LayoutMode = 'phone' | 'tablet' | 'desktop'

export const PHONE_MAX_WIDTH = 639
export const TABLET_MAX_WIDTH = 1023

export function layoutModeForWidth(width: number): LayoutMode {
  if (width <= PHONE_MAX_WIDTH) return 'phone'
  if (width <= TABLET_MAX_WIDTH) return 'tablet'
  return 'desktop'
}

export const isNarrowLayout = (mode: LayoutMode): boolean => mode !== 'desktop'

function readLayoutMode(): LayoutMode {
  if (typeof window === 'undefined') return 'desktop'
  return layoutModeForWidth(window.innerWidth)
}

export function useLayoutMode(): LayoutMode {
  const [mode, setMode] = useState<LayoutMode>(readLayoutMode)

  useEffect(() => {
    const sync = () => setMode(readLayoutMode())
    sync()
    window.addEventListener('resize', sync)
    return () => window.removeEventListener('resize', sync)
  }, [])

  return mode
}
