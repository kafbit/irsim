import { describe, expect, test } from 'bun:test'
import {
  closeNarrowDrawers,
  hasOpenNarrowDrawer,
  isMinimapVisible,
  isNarrowLayout,
  layoutModeForWidth,
  openNarrowInspector,
  PHONE_MAX_WIDTH,
  TABLET_MAX_WIDTH,
  toggleNarrowInspector,
  toggleNarrowSidebar,
} from '../src/canvas/use-layout-mode'

describe('layoutModeForWidth', () => {
  test('classifies phone (<640px), tablet (640-1023px), and desktop (>=1024px)', () => {
    expect(layoutModeForWidth(320)).toBe('phone')
    expect(layoutModeForWidth(PHONE_MAX_WIDTH)).toBe('phone')
    expect(layoutModeForWidth(PHONE_MAX_WIDTH + 1)).toBe('tablet')
    expect(layoutModeForWidth(768)).toBe('tablet')
    expect(layoutModeForWidth(TABLET_MAX_WIDTH)).toBe('tablet')
    expect(layoutModeForWidth(TABLET_MAX_WIDTH + 1)).toBe('desktop')
    expect(layoutModeForWidth(1440)).toBe('desktop')
  })

  test('isNarrowLayout is true for phone and tablet only', () => {
    expect(isNarrowLayout('phone')).toBe(true)
    expect(isNarrowLayout('tablet')).toBe(true)
    expect(isNarrowLayout('desktop')).toBe(false)
  })

  test('isMinimapVisible hides minimap when resizing from 640 to 639 and restores at 640', () => {
    expect(isMinimapVisible(layoutModeForWidth(640), true)).toBe(true)
    expect(isMinimapVisible(layoutModeForWidth(639), true)).toBe(false)
    expect(isMinimapVisible(layoutModeForWidth(640), true)).toBe(true)
  })
})

describe('narrow drawer transitions', () => {
  test('switches between sidebar and inspector mutually exclusively and closes back to canvas', () => {
    const closed = { sidebarShown: false, inspectorCollapsed: true, panelOpen: false }

    // Open sidebar
    const withSidebar = toggleNarrowSidebar(closed)
    expect(withSidebar).toEqual({ sidebarShown: true, inspectorCollapsed: true, panelOpen: false })

    // Open inspector while sidebar is open -> closes sidebar
    const withInspector = toggleNarrowInspector(withSidebar)
    expect(withInspector).toEqual({ sidebarShown: false, inspectorCollapsed: false, panelOpen: false })

    // Toggle inspector while comments are open -> closes comments drawer back to canvas
    const withComments = { sidebarShown: false, inspectorCollapsed: true, panelOpen: true }
    const closedFromComments = toggleNarrowInspector(withComments)
    expect(closedFromComments).toEqual({ sidebarShown: false, inspectorCollapsed: true, panelOpen: false })

    // showComposer from sidebar frame menu -> closes sidebar and opens inspector
    const composerFromSidebar = openNarrowInspector(withSidebar)
    expect(composerFromSidebar).toEqual({ sidebarShown: false, inspectorCollapsed: false, panelOpen: false })

    // Open sidebar while inspector is open -> closes inspector
    const backToSidebar = toggleNarrowSidebar(composerFromSidebar)
    expect(backToSidebar).toEqual({ sidebarShown: true, inspectorCollapsed: true, panelOpen: false })

    // Close sidebar back to canvas
    const backToCanvas = toggleNarrowSidebar(backToSidebar)
    expect(backToCanvas).toEqual({ sidebarShown: false, inspectorCollapsed: true, panelOpen: false })
  })

  test('detects open narrow drawers and closes all drawers on Escape', () => {
    const closed = { sidebarShown: false, inspectorCollapsed: true, panelOpen: false }
    expect(hasOpenNarrowDrawer(closed)).toBe(false)
    expect(hasOpenNarrowDrawer({ sidebarShown: true, inspectorCollapsed: true, panelOpen: false })).toBe(true)
    expect(hasOpenNarrowDrawer({ sidebarShown: false, inspectorCollapsed: false, panelOpen: false })).toBe(true)
    expect(hasOpenNarrowDrawer({ sidebarShown: false, inspectorCollapsed: true, panelOpen: true })).toBe(true)
    expect(closeNarrowDrawers()).toEqual(closed)
  })
})
