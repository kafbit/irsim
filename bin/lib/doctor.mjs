import { execFileSync } from 'node:child_process'
import { accessSync, constants, existsSync, readFileSync, statSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { boardFileName, listBoards } from './board-file.mjs'
import { resolvePublicHost } from './public-host.mjs'

const CONFIG_FILE = '.irsim.json'
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const TEMPLATE = join(ROOT, 'templates', 'agents-block.md')
const START = '<!-- IRSIM_START -->'
const END = '<!-- IRSIM_END -->'
const PORT_TIMEOUT_MS = 500

const BROWSERS = [
  'google-chrome',
  'google-chrome-stable',
  'chromium',
  'chromium-browser',
  'brave',
  'brave-browser',
  'microsoft-edge',
  'microsoft-edge-stable',
]

const run = (command, args, options = {}) =>
  execFileSync(command, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    ...options,
  }).trim()

const read = (file) => readFileSync(file, 'utf8')

const parseJson = (file) => {
  try {
    return { value: JSON.parse(read(file)) }
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) }
  }
}

const findConfigDir = (from) => {
  let dir = resolve(from)
  for (;;) {
    if (existsSync(join(dir, CONFIG_FILE))) return dir
    const parent = dirname(dir)
    if (parent === dir) return null
    dir = parent
  }
}

const gitToplevel = (cwd) => {
  try {
    return run('git', ['rev-parse', '--show-toplevel'], { cwd }) || null
  } catch {
    return null
  }
}

/**
 * The folder the project is checked from, by the same rule the canvas uses: `IRSIM_ROOT`, then the
 * folder with `.irsim.json` above `cwd`, then the git toplevel, then `cwd`.
 */
export const projectRoot = (cwd, env = process.env) =>
  env.IRSIM_ROOT || (findConfigDir(cwd) ?? gitToplevel(resolve(cwd)) ?? resolve(cwd))

const designDirOf = (root, env) => {
  const override = env.IRSIM_DESIGN_DIR || env.CANVAS_DESIGN_DIR
  if (override) return resolve(root, override)
  const configDir = findConfigDir(root)
  if (configDir) {
    const parsed = parseJson(join(configDir, CONFIG_FILE))
    const value = parsed.value?.designDir
    return resolve(configDir, typeof value === 'string' && value ? value : 'design')
  }
  const fallback = join(root, 'design')
  return existsSync(fallback) ? fallback : null
}

const check = (id, group, title, status, detail, fix) => ({
  id,
  group,
  title,
  status,
  detail,
  ...(fix ? { fix } : {}),
})

const ignored = (file, names) => {
  try {
    return read(file)
      .split(/\r?\n/)
      .some((line) => names.includes(line.trim().replace(/\/$/, '')))
  } catch {
    return false
  }
}

const managedBlock = (text) => {
  const start = text.indexOf(START)
  if (start === -1) return null
  const end = text.indexOf(END, start)
  if (end === -1) return null
  return text.slice(start, end + END.length).trim()
}

const templateBlock = () => {
  try {
    return managedBlock(read(TEMPLATE))
  } catch {
    return null
  }
}

const remoteOf = (root) => {
  let url = null
  try {
    url = run('git', ['-C', root, 'remote', 'get-url', 'origin'])
  } catch {
    return { url: null, slug: null }
  }
  const match = /[/:]([^/:]+\/[^/]+?)(?:\.git)?$/.exec(url)
  return { url, slug: match?.[1] ?? null }
}

const branchOf = (root) => {
  try {
    const name = run('git', ['-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'])
    const commit = run('git', ['-C', root, 'rev-parse', '--short', 'HEAD'])
    return { name: name === 'HEAD' ? null : name, commit, detached: name === 'HEAD' }
  } catch {
    return { name: null, commit: null, detached: false }
  }
}

const dirtyCount = (root) => {
  try {
    const lines = run('git', ['-C', root, 'status', '--porcelain'])
    return lines ? lines.split('\n').length : 0
  } catch {
    return 0
  }
}

const BROWSER_APPS = [
  'Google Chrome.app/Contents/MacOS/Google Chrome',
  'Chromium.app/Contents/MacOS/Chromium',
  'Brave Browser.app/Contents/MacOS/Brave Browser',
  'Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
]

const isExecutable = (path) => {
  try {
    if (!statSync(path).isFile()) return false
    accessSync(path, constants.X_OK)
    return true
  } catch {
    return false
  }
}

/**
 * The browser the canvas would run for a check or a thumbnail, by the rule of
 * app/src/lib/browser-path.ts: IRSIM_BROWSER, then the browser names on PATH, then the macOS
 * application folders, each accepted when it is an executable file. A set IRSIM_BROWSER that is not
 * an executable file yields null, because the app never replaces it with another browser. The app
 * itself does not run the file, so this check only says whether a path exists to run.
 */
export const browserOf = (env = process.env, platform = process.platform) => {
  const chosen = env.IRSIM_BROWSER
  if (chosen) return isExecutable(chosen) ? chosen : null
  for (const dir of (env.PATH ?? '').split(':')) {
    if (!dir) continue
    for (const name of BROWSERS) {
      const candidate = join(dir, name)
      if (isExecutable(candidate)) return candidate
    }
  }
  if (platform === 'darwin') {
    for (const root of ['/Applications', join(env.HOME || homedir(), 'Applications')]) {
      for (const app of BROWSER_APPS) {
        const candidate = join(root, app)
        if (isExecutable(candidate)) return candidate
      }
    }
  }
  return null
}

const portOf = (root) => {
  try {
    const port = Number(read(join(root, '.irsim', 'port')).trim())
    return Number.isInteger(port) && port > 0 ? port : null
  } catch {
    return null
  }
}

const probeCanvas = async (port) => {
  if (port === null) return null
  try {
    const response = await fetch(`http://localhost:${port}/api/health`, {
      signal: AbortSignal.timeout(PORT_TIMEOUT_MS),
    })
    const body = await response.json()
    return body?.ok === true ? body : null
  } catch {
    return null
  }
}

const versionOf = () => {
  for (const file of [join(ROOT, 'VERSION'), join(ROOT, 'app', 'package.json')]) {
    if (!existsSync(file)) continue
    const text = read(file)
    return file.endsWith('.json') ? JSON.parse(text).version : text.trim()
  }
  return 'unknown'
}

const configChecks = (root, design, env) => {
  const checks = []
  const configFile = join(root, CONFIG_FILE)
  if (!existsSync(configFile)) {
    checks.push(check('config-file', 'config', '.irsim.json', 'fail', 'no .irsim.json in the project', 'irsim init'))
  } else {
    const parsed = parseJson(configFile)
    if (parsed.error) {
      checks.push(check('config-file', 'config', '.irsim.json', 'fail', `not valid JSON: ${parsed.error}`, 'irsim init'))
    } else {
      const designDir = parsed.value?.designDir
      checks.push(
        typeof designDir === 'string' && designDir
          ? check('config-file', 'config', '.irsim.json', 'ok', `designDir ${designDir}`)
          : check('config-file', 'config', '.irsim.json', 'warn', 'no designDir, so design is the default', 'irsim init'),
      )
    }
  }

  if (design === null || !existsSync(design)) {
    checks.push(
      check(
        'design-dir',
        'config',
        'design folder',
        'fail',
        'no design folder found',
        'pass --design-dir, set IRSIM_DESIGN_DIR or add .irsim.json (irsim init)',
      ),
    )
  } else {
    let boards = 0
    try {
      boards = listBoards(design).length
    } catch {}
    checks.push(check('design-dir', 'config', 'design folder', 'ok', `${basename(design)}, ${boards} boards`))
  }

  const canvasFile = design === null ? null : join(design, 'canvas.json')
  let listed = []
  if (canvasFile === null || !existsSync(canvasFile)) {
    checks.push(check('canvas-json', 'config', 'canvas.json', 'fail', 'missing, the boards are not registered', 'irsim build'))
  } else {
    const parsed = parseJson(canvasFile)
    const pages = parsed.value?.pages
    if (parsed.error || !Array.isArray(pages)) {
      checks.push(
        check('canvas-json', 'config', 'canvas.json', 'fail', parsed.error ?? 'no pages', 'irsim build'),
      )
    } else {
      listed = pages.flatMap((page) => page?.boards ?? []).map((board) => board?.name).filter(Boolean)
      checks.push(check('canvas-json', 'config', 'canvas.json', 'ok', `${pages.length} pages, ${listed.length} boards`))
    }
  }

  if (design !== null && listed.length > 0) {
    const missing = listed.filter((name) => boardFileName(design, name) === null)
    checks.push(
      missing.length === 0
        ? check('board-files', 'config', 'board files', 'ok', 'every board in canvas.json has a file')
        : check(
            'board-files',
            'config',
            'board files',
            'fail',
            `${missing.length} ${missing.length === 1 ? 'board has' : 'boards have'} no file: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? '…' : ''}`,
            'irsim build',
          ),
    )
  }

  checks.push(
    ignored(join(root, '.gitignore'), ['.irsim'])
      ? check('gitignore', 'config', '.gitignore', 'ok', '.irsim/ is ignored')
      : check('gitignore', 'config', '.gitignore', 'warn', '.irsim/ is not ignored', 'irsim init'),
  )

  return checks
}

const ruleChecks = (root, design) => {
  const checks = []
  const template = templateBlock()
  for (const name of ['AGENTS.md', 'CLAUDE.md']) {
    const file = join(root, name)
    const id = `${name === 'AGENTS.md' ? 'agents' : 'claude'}-block`
    if (!existsSync(file)) {
      checks.push(
        name === 'CLAUDE.md'
          ? check(id, 'rules', name, 'ok', 'no file, nothing to keep in step')
          : check(id, 'rules', name, 'warn', 'no file, agents get no project rules', 'irsim init'),
      )
      continue
    }
    const block = managedBlock(read(file))
    if (block === null) {
      checks.push(check(id, 'rules', name, 'warn', 'no managed block', 'irsim init'))
    } else if (template !== null && block !== template) {
      checks.push(check(id, 'rules', name, 'warn', 'the managed block is out of date', 'irsim init --refresh-block'))
    } else {
      checks.push(check(id, 'rules', name, 'ok', 'the managed block matches the template'))
    }
  }

  const gitattributes = join(root, '.gitattributes')
  const used = design !== null && existsSync(design) ? listBoards(design) : []
  const rel = (design === null ? 'design' : relative(root, design) || '.').split('\\').join('/')
  const prefix = rel === '.' ? '' : `${rel}/`
  const current = [`${prefix}*.html`, `${prefix}**/*.html`, '*.html', '**/*.html']
  const legacy = [`${prefix}*.dc.html`, '*.dc.html', '**/*.dc.html']
  const covers = (pattern) =>
    current.includes(pattern) || (legacy.includes(pattern) && used.every((board) => board.legacy))
  const generated = existsSync(gitattributes)
    ? read(gitattributes)
        .split('\n')
        .map((line) => line.trim().split(/\s+/))
        .find(
          ([pattern, ...flags]) =>
            covers(pattern) &&
            flags.some((flag) => flag.startsWith('linguist-generated') || flag === 'gitlab-generated'),
        )?.[0]
    : undefined
  checks.push(
    generated
      ? check('collapse-board-diffs', 'rules', 'board diffs', 'ok', `${generated} is marked generated`)
      : check(
          'collapse-board-diffs',
          'rules',
          'board diffs',
          'warn',
          `no ${prefix}*.html pattern covering the board files is marked generated, so reviews show the board markup`,
          'see README, Review boards in pull requests',
        ),
  )

  checks.push(
    existsSync(join(root, '.github', 'copilot-instructions.md'))
      ? check('review-copilot', 'rules', 'Copilot review', 'ok', '.github/copilot-instructions.md')
      : check(
          'review-copilot',
          'rules',
          'Copilot review',
          'warn',
          'no .github/copilot-instructions.md',
          'see README, Review boards in pull requests',
        ),
  )

  checks.push(
    existsSync(join(root, '.coderabbit.yaml'))
      ? check('review-coderabbit', 'rules', 'CodeRabbit review', 'ok', '.coderabbit.yaml')
      : check(
          'review-coderabbit',
          'rules',
          'CodeRabbit review',
          'warn',
          'no .coderabbit.yaml',
          'see README, Review boards in pull requests',
        ),
  )

  return checks
}

const gitChecks = (root) => {
  const checks = []
  let hasGit = true
  try {
    run('git', ['--version'])
    checks.push(check('git-tools', 'git', 'git', 'ok', run('git', ['--version'])))
  } catch {
    hasGit = false
    checks.push(check('git-tools', 'git', 'git', 'fail', 'git is not on PATH'))
  }

  if (!hasGit || gitToplevel(root) === null) {
    checks.push(check('git-repo', 'git', 'repository', hasGit ? 'fail' : 'skip', hasGit ? 'the project root is not in a git work tree' : 'no git'))
  } else {
    const branch = branchOf(root)
    checks.push(check('git-repo', 'git', 'repository', 'ok', gitToplevel(root)))
    checks.push(
      branch.detached
        ? check('git-branch', 'git', 'branch', 'warn', `detached HEAD at ${branch.commit}`)
        : branch.name === null
          ? check('git-branch', 'git', 'branch', 'warn', 'no commit yet')
          : check('git-branch', 'git', 'branch', 'ok', branch.name),
    )
    const remote = remoteOf(root)
    checks.push(
      remote.url === null
        ? check('git-remote', 'git', 'remote', 'warn', 'no origin remote')
        : check('git-remote', 'git', 'remote', 'ok', remote.slug ?? remote.url),
    )
  }

  let gh = null
  try {
    gh = run('gh', ['auth', 'status'])
    checks.push(check('gh', 'git', 'gh', 'ok', 'authenticated'))
  } catch (error) {
    const text = `${error?.stderr ?? ''}${error?.stdout ?? ''}`
    checks.push(
      /not logged|no oauth|authentication/i.test(text)
        ? check('gh', 'git', 'gh', 'warn', 'not authenticated, so irsim update cannot download', 'gh auth login')
        : check('gh', 'git', 'gh', 'warn', 'not installed, so irsim update cannot download', 'https://cli.github.com'),
    )
  }

  return checks
}

const runtimeChecks = async (root, env) => {
  const checks = []
  const port = portOf(root)
  const canvas = await probeCanvas(port)
  checks.push(
    canvas
      ? check(
          'canvas',
          'runtime',
          'canvas',
          'ok',
          `http://${canvas.publicHost?.trim() || resolvePublicHost(env, env.IRSIM_HOST?.trim() || '0.0.0.0')}:${port}`,
        )
      : check(
          'canvas',
          'runtime',
          'canvas',
          'skip',
          port === null ? 'not running here yet' : `not answering on ${port}`,
          'irsim serve',
        ),
  )
  const browser = browserOf(env)
  const badOverride = !browser && !!env.IRSIM_BROWSER
  checks.push(
    browser
      ? check('browser', 'runtime', 'browser', 'ok', basename(browser))
      : check(
          'browser',
          'runtime',
          'browser',
          'warn',
          badOverride
            ? `IRSIM_BROWSER is set to ${env.IRSIM_BROWSER}, which is not an executable file, so check and thumbnails fail`
            : 'no Chrome, Chromium, Brave or Edge, so check and thumbnails fail',
          badOverride
            ? 'point IRSIM_BROWSER at an executable file, or unset it'
            : 'install a Chromium-family browser or set IRSIM_BROWSER',
        ),
  )
  return checks
}

const summarize = (checks) =>
  checks.reduce(
    (counts, one) => ({ ...counts, [one.status]: (counts[one.status] ?? 0) + 1 }),
    { ok: 0, warn: 0, fail: 0, skip: 0 },
  )

/**
 * Checks the project's config, the rules that keep its boards and reviews in step, the git setup and
 * the runtime. Reads only: every fix is a command the caller runs, and a warning never fails the
 * report.
 */
export const runDoctor = async ({ cwd = process.cwd(), env = process.env } = {}) => {
  const root = projectRoot(cwd, env)
  const design = designDirOf(root, env)
  const checks = [
    ...configChecks(root, design, env),
    ...ruleChecks(root, design),
    ...gitChecks(root),
    ...(await runtimeChecks(root, env)),
  ]
  const summary = summarize(checks)
  const branch = branchOf(root)
  const remote = remoteOf(root)
  const port = portOf(root)
  return {
    ok: summary.fail === 0,
    root,
    summary,
    checks,
    context: {
      root,
      designDir: design,
      boards: design === null || !existsSync(design) ? 0 : listBoards(design).length,
      repo: remote.slug,
      remote: remote.url,
      branch: branch.name,
      commit: branch.commit,
      detached: branch.detached,
      dirty: dirtyCount(root),
      port,
      running: await probeCanvas(port),
      irsim: versionOf(),
      node: process.version,
      platform: `${process.platform}-${process.arch}`,
      home: homedir(),
    },
  }
}

const GROUP_TITLES = { config: 'Config', rules: 'Rules', git: 'Git', runtime: 'Runtime' }
const MARKS = { ok: '✓', warn: '!', fail: '✗', skip: '-' }

/** One line per check, grouped, with the fix command indented under the check it resolves. */
export const formatDoctor = (report) => {
  const lines = []
  for (const group of ['config', 'rules', 'git', 'runtime']) {
    const members = report.checks.filter((one) => one.group === group)
    if (members.length === 0) continue
    lines.push(GROUP_TITLES[group])
    for (const one of members) {
      lines.push(`  ${MARKS[one.status] ?? '?'} ${one.title}: ${one.detail}`)
      if (one.fix) lines.push(`      fix: ${one.fix}`)
    }
  }
  const { ok, warn, fail, skip } = report.summary
  const parts = [`${ok} ok`]
  if (warn > 0) parts.push(`${warn} ${warn === 1 ? 'warning' : 'warnings'}`)
  if (fail > 0) parts.push(`${fail} failed`)
  if (skip > 0) parts.push(`${skip} skipped`)
  lines.push('', parts.join(', '))
  return lines.join('\n')
}
