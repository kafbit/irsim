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

export type NarrowDrawerState = {
  sidebarShown: boolean
  inspectorCollapsed: boolean
  panelOpen: boolean
}

export function toggleNarrowSidebar(state: NarrowDrawerState): NarrowDrawerState {
  const next = !state.sidebarShown
  return {
    sidebarShown: next,
    inspectorCollapsed: next ? true : state.inspectorCollapsed,
    panelOpen: next ? false : state.panelOpen,
  }
}

export function toggleNarrowInspector(state: NarrowDrawerState): NarrowDrawerState {
  const open = state.panelOpen || !state.inspectorCollapsed
  if (open) {
    return {
      sidebarShown: state.sidebarShown,
      inspectorCollapsed: true,
      panelOpen: false,
    }
  }
  return {
    sidebarShown: false,
    inspectorCollapsed: false,
    panelOpen: false,
  }
}

export function isMinimapVisible(mode: LayoutMode, minimap: boolean): boolean {
  return mode !== 'phone' && minimap
}

export function openNarrowInspector(state: NarrowDrawerState): NarrowDrawerState {
  void state
  return {
    sidebarShown: false,
    inspectorCollapsed: false,
    panelOpen: false,
  }
}

export function hasOpenNarrowDrawer(state: NarrowDrawerState): boolean {
  return state.sidebarShown || state.panelOpen || !state.inspectorCollapsed
}

export function closeNarrowDrawers(): NarrowDrawerState {
  return {
    sidebarShown: false,
    inspectorCollapsed: true,
    panelOpen: false,
  }
}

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
