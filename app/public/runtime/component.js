// @ts-check
/**
 * The base every board script extends, and the one place a board's `class Component` is turned
 * into a constructor. The boards use exactly three members of it (`props`, `state`, `setState`);
 * everything else they touch is their own field.
 */

/**
 * @typedef {BoardLogic & {
 *   renderVals?: () => Record<string, unknown>,
 *   componentDidUpdate?: () => void,
 *   componentWillUnmount?: () => void,
 * }} ComponentInstance
 */
/** @typedef {new (props: Record<string, unknown>) => ComponentInstance} ComponentClass */

export class BoardLogic {
  /** @param {Record<string, unknown>} props */
  constructor(props) {
    this.props = props
    /** @type {Record<string, unknown>} */
    this.state = {}
    /** @type {(() => void) | undefined} */
    this.__update = undefined
  }

  /**
   * Merge into `state` and re-render this component. The boards call it several times in a row,
   * so the update is queued rather than nested.
   *
   * @param {Record<string, unknown>} next
   */
  setState(next) {
    this.state = { ...this.state, ...next }
    this.__update?.()
  }
}

export const DCLogic = BoardLogic

let warnedDCLogic = false

/** @internal */
export const resetComponentDeprecationWarnings = () => {
  warnedDCLogic = false
}

/**
 * Evaluate a board's `text/x-board` script (legacy `text/x-dc`) and hand back its Component class.
 *
 * @param {string} source
 * @param {Record<string, unknown>} [shared] the modules of `design/shared/`, by camelCased path
 * @returns {ComponentClass}
 */
export const instantiate = (source, shared = {}) => {
  if (source.trim() === '') return class extends BoardLogic {}
  if (!warnedDCLogic && /\bDCLogic\b/.test(source)) {
    warnedDCLogic = true
    console.warn('[irsim] DCLogic is deprecated; use BoardLogic (run "irsim lint --fix").')
  }
  // eslint-disable-next-line no-new-func -- the board's own code, and only in this local tool
  const factory = new Function('BoardLogic', 'DCLogic', 'shared', `${source}\nreturn Component;`)
  const Component = factory(BoardLogic, BoardLogic, shared)
  if (typeof Component !== 'function') throw new Error('board script does not declare Component')
  return Component
}
