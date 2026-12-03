import { spawnSync } from 'node:child_process'
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const ROOT = resolve(import.meta.dirname, '..', '..')
const SHARED = join(ROOT, 'scripts', 'lib', 'browser.sh')
const INSTALL_SH = join(ROOT, 'install.sh')
const START = '# irsim-browser-start\n'
const END = '# irsim-browser-end\n'

let root = ''
let bin = ''
let other = ''

const browser = (dir: string, name: string, body: string, mode = 0o755): string => {
  const path = join(dir, name)
  writeFileSync(path, `#!/bin/sh\n${body}\n`)
  chmodSync(path, mode)
  return path
}

const shell = (script: string, env: Record<string, string | undefined> = {}) =>
  spawnSync('/bin/bash', ['-c', script], {
    encoding: 'utf8',
    env: { PATH: bin, HOME: root, ...env },
  })

const detect = (env: Record<string, string | undefined> = {}) =>
  shell(`. ${JSON.stringify(SHARED)}; irsim_find_browser`, env)

const warn = (prefix: string, env: Record<string, string | undefined> = {}) =>
  shell(`. ${JSON.stringify(SHARED)}; irsim_warn_no_browser ${prefix}`, env)

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'irsim-install-browser-'))
  bin = join(root, 'bin')
  other = join(root, 'other')
  mkdirSync(bin)
  mkdirSync(other)
  const sleep = spawnSync('sh', ['-c', 'command -v sleep'], { encoding: 'utf8' }).stdout.trim()
  symlinkSync(sleep, join(bin, 'sleep'))
})

afterEach(() => {
  rmSync(root, { recursive: true, force: true })
})

describe('irsim_find_browser', () => {
  it('finds a browser on PATH', () => {
    const chrome = browser(bin, 'google-chrome', 'echo "Google Chrome 1"')
    const found = detect()
    expect(found.status).toBe(0)
    expect(found.stdout.trim()).toBe(chrome)
    expect(found.stderr).toBe('')
  })

  it('prefers IRSIM_BROWSER over PATH', () => {
    browser(bin, 'google-chrome', 'echo "Google Chrome 1"')
    const own = join(root, 'my-browser')
    writeFileSync(own, '#!/bin/sh\necho own\n')
    chmodSync(own, 0o755)
    const found = detect({ IRSIM_BROWSER: own })
    expect(found.status).toBe(0)
    expect(found.stdout.trim()).toBe(own)
  })

  it('reports nothing when IRSIM_BROWSER is set and does not run', () => {
    browser(bin, 'google-chrome', 'echo "Google Chrome 1"')
    for (const chosen of [join(root, 'missing'), browser(root, 'plain', 'exit 0', 0o644)]) {
      const found = detect({ IRSIM_BROWSER: chosen })
      expect(found.status).toBe(1)
      expect(found.stdout.trim()).toBe('')
    }
  })

  it('follows the name order inside one PATH directory', () => {
    browser(bin, 'brave-browser', 'echo "Brave 1"')
    const chrome = browser(bin, 'google-chrome', 'echo "Google Chrome 1"')
    expect(detect().stdout.trim()).toBe(chrome)
  })

  it('follows the PATH directory order', () => {
    const brave = browser(bin, 'brave', 'echo "Brave 1"')
    browser(other, 'google-chrome', 'echo "Google Chrome 1"')
    expect(detect({ PATH: `${bin}:${other}` }).stdout.trim()).toBe(brave)
    expect(detect({ PATH: `${other}:${bin}` }).stdout.trim()).toBe(join(other, 'google-chrome'))
  })

  it('skips a file that is not executable, and a browser that fails --version', () => {
    browser(bin, 'google-chrome', 'echo "Google Chrome 1"', 0o644)
    browser(bin, 'chromium', 'exit 1')
    const edge = browser(bin, 'microsoft-edge', 'echo "Edge 1"')
    expect(detect().stdout.trim()).toBe(edge)
  })

  it('gives a browser two seconds to answer --version, then takes the next one', () => {
    const hanging = browser(bin, 'google-chrome', 'sleep 30')
    const edge = browser(bin, 'microsoft-edge', 'echo "Edge 1"')
    const started = Date.now()
    const found = detect()
    const elapsed = Date.now() - started
    expect(found.stderr).toBe('')
    expect(found.stdout.trim(), hanging).toBe(edge)
    expect(elapsed).toBeGreaterThan(1_500)
    expect(elapsed).toBeLessThan(15_000)
  }, 20_000)

  it('reports nothing when there is no browser', () => {
    const found = detect()
    expect(found.status).toBe(1)
    expect(found.stdout.trim()).toBe('')
  })
})

describe('irsim_warn_no_browser', () => {
  it('warns and succeeds when there is no browser', () => {
    const warned = warn('install')
    expect(warned.status).toBe(0)
    expect(warned.stdout).toBe('')
    expect(warned.stderr).toContain('install: no Chrome, Chromium, Brave or Edge')
    expect(warned.stderr).toContain('docs/setup.md#browsers')
    expect(warned.stderr).toContain('this is a warning only')
  })

  it('names the IRSIM_BROWSER path when it does not run', () => {
    const chosen = join(root, 'missing')
    const warned = warn('install-agents', { IRSIM_BROWSER: chosen })
    expect(warned.status).toBe(0)
    expect(warned.stderr).toContain(`IRSIM_BROWSER is set to ${chosen}`)
  })

  it('says nothing when a browser is found', () => {
    browser(bin, 'chromium', 'echo "Chromium 1"')
    const warned = warn('install')
    expect(warned.status).toBe(0)
    expect(warned.stderr).toBe('')
  })
})

describe('install.sh', () => {
  it('carries the same detection text as scripts/lib/browser.sh', () => {
    const script = readFileSync(INSTALL_SH, 'utf8')
    const from = script.indexOf(START)
    const to = script.indexOf(END)
    expect(from).toBeGreaterThan(-1)
    expect(to).toBeGreaterThan(from)
    expect(script.slice(from + START.length, to)).toBe(readFileSync(SHARED, 'utf8'))
  })

  it('defines the same detection from its own copy', () => {
    const script = readFileSync(INSTALL_SH, 'utf8')
    const from = script.indexOf(START) + START.length
    const block = script.slice(from, script.indexOf(END))
    browser(bin, 'google-chrome', 'echo "Google Chrome 1"')
    const found = shell(`${block}\nirsim_find_browser`)
    expect(found.status).toBe(0)
    expect(found.stdout.trim()).toBe(join(bin, 'google-chrome'))
  })
})
