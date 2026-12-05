import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { boardFileName, boardNameOf as stripSuffix } from './board-file.mjs'
import { designDir } from './design-dir'

/** A board name: the file `<name>.html` (or the legacy `<name>.dc.html`) in the design folder. */
export const BOARD_NAME = /^[A-Za-z][A-Za-z0-9]*$/

/** `Leads.html`, `Leads.dc.html` and `Leads` all name the board `Leads`. */
export const boardNameOf = (value: string): string => stripSuffix(value)

export const boardExists = (name: string): boolean =>
  BOARD_NAME.test(name) && boardFileName(designDir(), name) !== null

/** The source of the board's file in the design folder, or null when no board has that name. */
export const boardSource = (name: string): string | null => {
  if (!BOARD_NAME.test(name)) return null
  const dir = designDir()
  const file = boardFileName(dir, name)
  if (file === null) return null
  try {
    return readFileSync(join(dir, file), 'utf8')
  } catch {
    return null
  }
}
