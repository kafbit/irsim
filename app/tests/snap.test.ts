import { describe, expect, it } from 'vitest'
import { MIN_W } from '../src/canvas/frame-edit'
import {
  frameSnapTargets,
  sectionSnapTargets,
  tuneMove,
  tuneResize,
  tuneSectionMove,
  tuneSectionResize,
} from '../src/canvas/snap'

const options = { step: 0, snap: true, threshold: 6 }
const other = { x: 1000, y: 0, width: 400, height: 300 }

describe('tuneMove', () => {
  it('rounds the bounds origin to the grid step', () => {
    const result = tuneMove([{ x: 130, y: 61, width: 400, height: 300 }], [], {
      ...options,
      step: 24,
    })
    expect(result).toEqual({ dx: -10, dy: 11, guides: [] })
  })

  it('snaps the left edge to the right edge of another frame and spans both frames', () => {
    const moved = { x: 1403, y: 500, width: 200, height: 100 }
    const result = tuneMove([moved], [other], options)
    expect(result.dx).toBe(-3)
    expect(result.dy).toBe(0)
    expect(result.guides).toEqual([{ axis: 'x', at: 1400, from: 0, to: 600 }])
  })

  it('does not snap beyond the threshold', () => {
    const result = tuneMove([{ x: 1410, y: 500, width: 200, height: 100 }], [other], options)
    expect(result).toEqual({ dx: 0, dy: 0, guides: [] })
  })

  it('shifts several moved rects as one group by their bounds', () => {
    const moved = [
      { x: 1503, y: 500, width: 100, height: 100 },
      { x: 1203, y: 700, width: 100, height: 100 },
    ]
    const result = tuneMove(moved, [other], options)
    expect(result.dx).toBe(-3)
  })

  it('lets a snapped line win over the step', () => {
    const near = { x: 1010, y: 0, width: 400, height: 300 }
    const result = tuneMove([{ x: 1003, y: 500, width: 200, height: 100 }], [near], {
      ...options,
      step: 24,
    })
    expect(result.dx).toBe(7)
  })

  it('returns no guides when snapping is off', () => {
    const result = tuneMove([{ x: 1403, y: 500, width: 200, height: 100 }], [other], {
      ...options,
      snap: false,
    })
    expect(result).toEqual({ dx: 0, dy: 0, guides: [] })
  })
})

describe('tuneResize', () => {
  it('snaps the dragged right edge to another right edge and returns a guide', () => {
    const resized = { x: 0, y: 500, width: 1403, height: 200 }
    const result = tuneResize(resized, 'e', [other], options)
    expect(result.rect).toEqual({ x: 0, y: 500, width: 1400, height: 200 })
    expect(result.guides).toEqual([{ axis: 'x', at: 1400, from: 0, to: 700 }])
  })

  it('does not drop below the minimum width when snapping would cross', () => {
    const near = { x: MIN_W - 102, y: 0, width: 100, height: 100 }
    const resized = { x: 0, y: 0, width: MIN_W + 3, height: 200 }
    const result = tuneResize(resized, 'e', [near], options)
    expect(result.rect.width).toBe(MIN_W)
    expect(result.guides).toEqual([])
  })

  it('leaves the fixed edges untouched', () => {
    const resized = { x: 17, y: 503, width: 1403, height: 203 }
    const result = tuneResize(resized, 'e', [other], options)
    expect(result.rect.x).toBe(17)
    expect(result.rect.y).toBe(503)
    expect(result.rect.height).toBe(203)
  })
})

// A section box is tuned with the same helpers as a frame: the section layer passes every frame it
// does not carry and every section outside its subtree as `others`.
describe('a section among frames and sections', () => {
  const frame = { x: 1000, y: 0, width: 400, height: 300 }
  const section = { x: 1000, y: 400, width: 480, height: 248 }

  it('moves up to the bottom edge of the frame above it', () => {
    const moved = { x: 100, y: 303, width: 400, height: 200 }
    const result = tuneMove([moved], [frame], options)
    expect({ dx: result.dx, dy: result.dy }).toEqual({ dx: 0, dy: -3 })
    expect(result.guides).toEqual([{ axis: 'y', at: 300, from: 100, to: 1400 }])
  })

  it('moves right to the left edge of the section beside it', () => {
    const moved = { x: 997, y: 500, width: 400, height: 200 }
    const result = tuneMove([moved], [section], options)
    expect({ dx: result.dx, dy: result.dy }).toEqual({ dx: 3, dy: 0 })
    expect(result.guides).toEqual([{ axis: 'x', at: 1000, from: 400, to: 700 }])
  })

  it('keeps the boards it carries out of the targets, so it never snaps to itself', () => {
    const result = tuneMove([{ x: 997, y: 500, width: 400, height: 200 }], [], options)
    expect(result).toEqual({ dx: 0, dy: 0, guides: [] })
  })

  it('resizes its east edge onto the left edge of a frame', () => {
    const resized = { x: 400, y: 0, width: 597, height: 300 }
    const result = tuneResize(resized, 'e', [frame], options)
    expect(result.rect).toEqual({ x: 400, y: 0, width: 600, height: 300 })
    expect(result.guides).toEqual([{ axis: 'x', at: 1000, from: 0, to: 300 }])
  })

  it('resizes its top edge onto the bottom edge of a section', () => {
    const above = { x: 900, y: 0, width: 400, height: 300 }
    const resized = { x: 100, y: 303, width: 500, height: 200 }
    const result = tuneResize(resized, 'n', [above], options)
    expect(result.rect).toEqual({ x: 100, y: 300, width: 500, height: 203 })
    expect(result.guides).toEqual([{ axis: 'y', at: 300, from: 100, to: 1300 }])
  })

  it('never shrinks below the minimum width when a section edge would cross the other one', () => {
    const near = { x: MIN_W - 102, y: 0, width: 100, height: 100 }
    const resized = { x: 0, y: 0, width: MIN_W + 3, height: 200 }
    const result = tuneResize(resized, 'e', [near], options)
    expect(result.rect.width).toBe(MIN_W)
    expect(result.guides).toEqual([])
  })

  it('excludes both ancestor and descendant sections from snap targets', () => {
    const parentBounds = { x: 100, y: 100, width: 600, height: 400 }
    const subBounds = { x: 140, y: 160, width: 240, height: 200 }
    const siblingBounds = { x: 800, y: 100, width: 300, height: 240 }
    const looseBoard = { name: 'Loose', x: 1200, y: 100, width: 200, height: 160 }
    const carriedBoard = { name: 'Card', x: 164, y: 184, width: 192, height: 140 }
    const sections = [
      { section: { id: 'checkout', title: 'Checkout' }, bounds: parentBounds },
      { section: { id: 'details', title: 'Details', parent: 'checkout' }, bounds: subBounds },
      { section: { id: 'reports', title: 'Reports' }, bounds: siblingBounds },
    ]
    expect(
      sectionSnapTargets('details', ['Card'], [looseBoard, carriedBoard], sections),
    ).toEqual([
      { x: 1200, y: 100, width: 200, height: 160 },
      siblingBounds,
    ])
    expect(
      sectionSnapTargets('checkout', ['Card'], [looseBoard, carriedBoard], sections),
    ).toEqual([
      { x: 1200, y: 100, width: 200, height: 160 },
      siblingBounds,
    ])
  })
})

describe('tuneSectionMove', () => {
  const neighbour = { x: 0, y: 0, width: 600, height: 400 }
  const member = { x: 667, y: 90, width: 320, height: 240 }
  const box = { x: 603, y: 0, width: 448, height: 400 }

  it('stops the section box at the neighbour, so the two do not overlap', () => {
    const result = tuneSectionMove(box, [member], [neighbour], options)
    expect(box.x + result.dx).toBe(neighbour.x + neighbour.width)
    expect(result.dx).toBe(-3)
  })

  it('puts the boards on the grid step and not the section box', () => {
    const result = tuneSectionMove(box, [member], [], { ...options, step: 24 })
    expect(member.x + result.dx).toBe(672)
    expect(member.y + result.dy).toBe(96)
  })

  it('lets a snapped section edge win over the step', () => {
    const result = tuneSectionMove(box, [member], [neighbour], { ...options, step: 8 })
    expect(box.x + result.dx).toBe(600)
  })
})

describe('tuneSectionResize', () => {
  const target = { x: 500, y: 0, width: 200, height: 100 }
  const resized = { x: 0, y: 300, width: 497, height: 200 }

  it('keeps the guide of an edge that the fit leaves in place', () => {
    const fit = { x: 0, y: 300, width: 400, height: 200 }
    const result = tuneSectionResize(resized, 'e', [target], options, fit)
    expect(result.rect.width).toBe(500)
    expect(result.guides.map((guide) => guide.at)).toEqual([500])
  })

  it('drops the guide of an edge that the fit moves', () => {
    const fit = { x: 0, y: 300, width: 640, height: 200 }
    const result = tuneSectionResize(resized, 'e', [target], options, fit)
    expect(result.rect.width).toBe(640)
    expect(result.guides).toEqual([])
  })
})

describe('frameSnapTargets', () => {
  it('adds the sections that hold none of the moving frames', () => {
    const card = { name: 'Card', x: 164, y: 184, width: 192, height: 140 }
    const loose = { name: 'Loose', x: 1200, y: 100, width: 200, height: 160 }
    const own = { members: ['Card'], bounds: { x: 100, y: 100, width: 600, height: 400 } }
    const reports = { members: ['Report'], bounds: { x: 800, y: 100, width: 300, height: 240 } }
    expect(frameSnapTargets(new Set(['Card']), [card, loose], [own, reports])).toEqual([
      { x: 1200, y: 100, width: 200, height: 160 },
      reports.bounds,
    ])
  })
})
