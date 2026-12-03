import { createHash } from 'node:crypto'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { boardFileName, legacyFormOf } from './board-file.mjs'
import { designDir } from './design-dir'
import { readShared, type Shared } from './shared-folder'

/**
 * `hash` follows file stamps (mtime and size), cheap for caching. `content` follows the sources
 * only, so a touch, a checkout or a save with no change leaves it as it was. `render` is `content`
 * without the root board's name, so a byte-identical copy under another name shares a thumbnail.
 */
export type Closure = {
  boards: Record<string, string>
  missing: string[]
  hash: string
  content: string
  render: string
  shared: { css: string; modules: string[] }
}

type Entry = { closure: Closure; stamps: Map<string, string>; shared: string }

const IMPORT = /<(?:dc-import|import)\s+name=(?:"([^"]*)"|'([^']*)')/g

const cache = new Map<string, Entry>()

/** The `name` of every `<import>` or `<dc-import>` in a board source, unique, in order of first use. */
export const importsOf = (source: string): string[] => {
  const names = new Set<string>()
  for (const match of source.matchAll(IMPORT)) {
    const name = match[1] ?? match[2]
    if (name) names.add(name)
  }
  return [...names]
}

const stampOf = async (dir: string, name: string): Promise<string> => {
  try {
    const file = boardFileName(dir, name)
    if (file === null) return 'missing'
    const info = await stat(join(dir, file))
    return `${info.mtimeMs}:${info.size}`
  } catch {
    return 'missing'
  }
}

const unchanged = async (dir: string, entry: Entry, sharedStamp: string): Promise<boolean> => {
  if (entry.shared !== sharedStamp) return false
  const current = await Promise.all(
    [...entry.stamps.keys()].map(async (name) => [name, await stampOf(dir, name)] as const),
  )
  return current.every(([name, stamp]) => entry.stamps.get(name) === stamp)
}

const build = async (dir: string, board: string, shared: Shared): Promise<Entry> => {
  const boards: Record<string, string> = {}
  const stamps = new Map<string, string>()
  const missing: string[] = []
  const queue = [board]
  while (queue.length > 0) {
    const name = queue.shift() as string
    if (stamps.has(name)) continue
    const stamp = await stampOf(dir, name)
    stamps.set(name, stamp)
    if (stamp === 'missing') {
      missing.push(name)
      continue
    }
    const source = await readFile(join(dir, boardFileName(dir, name) ?? `${name}.html`), 'utf8')
    boards[name] = source
    queue.push(...importsOf(source))
  }
  const hash = createHash('sha1')
    .update(
      [...stamps]
        .filter(([, stamp]) => stamp !== 'missing')
        .sort(([a], [b]) => (a < b ? -1 : 1))
        .map(([name, stamp]) => `${name}:${stamp}`)
        .concat(`shared:${shared.stamp}`)
        .join('\n'),
    )
    .digest('hex')
    .slice(0, 12)
  // Hashing the legacy form keeps approvals, baselines and thumbnails recorded before the format change valid.
  const legacySource = (name: string) => legacyFormOf(boards[name] ?? '')
  const content = createHash('sha1')
    .update(
      Object.keys(boards)
        .sort()
        .map((name) => `${name}\n${legacySource(name)}`)
        .concat(`shared\n${shared.content}`)
        .join('\n\0'),
    )
    .digest('hex')
    .slice(0, 12)
  const render = createHash('sha1')
    .update(
      [
        legacySource(board),
        ...Object.keys(boards)
          .filter((name) => name !== board)
          .sort()
          .map((name) => `${name}\n${legacySource(name)}`),
        `shared\n${shared.content}`,
      ].join('\n\0'),
    )
    .digest('hex')
    .slice(0, 12)
  return {
    closure: { boards, missing, hash, content, render, shared: { css: shared.css, modules: shared.modules } },
    stamps,
    shared: shared.stamp,
  }
}

/**
 * The board and every board it imports, read from `design/`. A missing import is listed in
 * `missing`, not thrown. Each call stats the closure files; it reads them again only when one changed.
 */
export const closureOf = async (board: string): Promise<Closure> => {
  const dir = designDir()
  const key = `${dir}\n${board}`
  const cached = cache.get(key)
  const shared = await readShared()
  if (cached && (await unchanged(dir, cached, shared.stamp))) return cached.closure
  const entry = await build(dir, board, shared)
  cache.set(key, entry)
  return entry.closure
}
