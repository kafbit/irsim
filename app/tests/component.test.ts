import { describe, expect, it, vi } from 'vitest'
import {
  BoardLogic,
  DCLogic,
  instantiate,
  resetComponentDeprecationWarnings,
} from '../public/runtime/component.js'

const make = (state: Record<string, unknown>) => {
  const board = new BoardLogic({}) as BoardLogic & { __update?: () => void }
  board.state = state
  const update = vi.fn()
  board.__update = update
  return { board, update }
}

describe('BoardLogic.setState', () => {
  it('re-renders once and merges when a value changed', () => {
    const { board, update } = make({ hot: true, other: 1 })
    board.setState({ hot: false })
    expect(update).toHaveBeenCalledTimes(1)
    expect(board.state).toEqual({ hot: false, other: 1 })
  })

  it('re-renders for an empty update', () => {
    const { board, update } = make({ a: 1 })
    board.setState({})
    expect(update).toHaveBeenCalledTimes(1)
  })

  it('re-renders when an array is mutated in place and passed again', () => {
    const { board, update } = make({ items: [1] })
    ;(board.state.items as number[]).push(2)
    board.setState({ items: board.state.items })
    expect(update).toHaveBeenCalledTimes(1)
    expect(board.state.items).toEqual([1, 2])
  })
})

describe('instantiate', () => {
  it('gives the script the shared modules', () => {
    const Component = instantiate(
      'class Component extends DCLogic { renderVals() { return { total: shared.format.money(2) } } }',
      { format: { money: (n: number) => 'USD ' + n } },
    )
    expect(new Component({}).renderVals()).toEqual({ total: 'USD 2' })
  })

  it('runs without shared modules', () => {
    const Component = instantiate('class Component extends DCLogic { renderVals() { return {} } }')
    expect(new Component({}).renderVals()).toEqual({})
  })

  it('instantiates a script that extends BoardLogic', () => {
    const Component = instantiate(
      'class Component extends BoardLogic { renderVals() { return { base: true } } }',
    )
    expect(new Component({}).renderVals()).toEqual({ base: true })
  })

  it('instantiates a script that extends the legacy DCLogic and warns once', () => {
    resetComponentDeprecationWarnings()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      const Component = instantiate(
        'class Component extends DCLogic { renderVals() { return { legacy: true } } }',
      )
      expect(new Component({}).renderVals()).toEqual({ legacy: true })
      instantiate('class Component extends DCLogic { renderVals() { return {} } }')
      expect(warn).toHaveBeenCalledTimes(1)
      expect(warn.mock.calls[0]?.[0]).toContain('DCLogic is deprecated')
    } finally {
      warn.mockRestore()
    }
  })

  it('does not warn when extending BoardLogic', () => {
    resetComponentDeprecationWarnings()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    try {
      instantiate('class Component extends BoardLogic { renderVals() { return {} } }')
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })
})
