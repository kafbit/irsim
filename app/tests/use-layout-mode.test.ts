import { describe, expect, test } from 'bun:test'
import {
  isNarrowLayout,
  layoutModeForWidth,
  openNarrowComments,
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

  test('transitions cleanly when resizing from 640 to 639 and back', () => {
    expect(layoutModeForWidth(640)).toBe('tablet')
    expect(layoutModeForWidth(639)).toBe('phone')
    expect(layoutModeForWidth(640)).toBe('tablet')
  })
})

describe('narrow drawer transitions', () => {
  test('switches between sidebar, comments, and inspector mutually exclusively and closes back to canvas', () => {
    const closed = { sidebarShown: false, inspectorCollapsed: true, panelOpen: false }

    // Open sidebar
    const withSidebar = toggleNarrowSidebar(closed)
    expect(withSidebar).toEqual({ sidebarShown: true, inspectorCollapsed: true, panelOpen: false })

    // Open inspector while sidebar is open -> closes sidebar
    const withInspector = toggleNarrowInspector(withSidebar)
    expect(withInspector).toEqual({ sidebarShown: false, inspectorCollapsed: false, panelOpen: false })

    // Open comments while inspector is open -> closes inspector/sidebar, opens comments
    const withComments = openNarrowComments(withInspector)
    expect(withComments).toEqual({ sidebarShown: false, inspectorCollapsed: false, panelOpen: true })

    // Toggle inspector while comments are open -> closes comments drawer back to canvas
    const closedFromComments = toggleNarrowInspector(withComments)
    expect(closedFromComments).toEqual({ sidebarShown: false, inspectorCollapsed: true, panelOpen: false })

    // Open comments again, then open sidebar -> closes comments
    const withCommentsAgain = openNarrowComments(closedFromComments)
    const backToSidebar = toggleNarrowSidebar(withCommentsAgain)
    expect(backToSidebar).toEqual({ sidebarShown: true, inspectorCollapsed: true, panelOpen: false })

    // Close sidebar back to canvas
    const backToCanvas = toggleNarrowSidebar(backToSidebar)
    expect(backToCanvas).toEqual({ sidebarShown: false, inspectorCollapsed: true, panelOpen: false })
  })
})
