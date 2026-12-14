import { describe, expect, test } from 'bun:test'
import {
  isNarrowLayout,
  layoutModeForWidth,
  PHONE_MAX_WIDTH,
  TABLET_MAX_WIDTH,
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
})
