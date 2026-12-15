import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs'
import { basename, isAbsolute, join, relative, resolve } from 'node:path'
import { readCanvasPages } from './canvas-pages'
import { designDir, projectRoot } from './design-dir'
import { lintDesign } from './lint-design.mjs'

export type RuleCategory = 'Components' | 'Tokens' | 'Layout' | 'Visual identity'
export type RuleSeverity = 'error' | 'warning' | 'guidance'
export type RuleEnforcement = 'auto-lint' | 'agent-lint' | 'agent-only'

export interface DesignRule {
  id: string
  title: string
  category: RuleCategory
  severity: RuleSeverity
  enforcement: RuleEnforcement
  enabled: boolean
  description: string
  lintCode?: string
}

export interface DesignRuleStatus {
  ruleId: string
  status: 'passing' | 'warning' | 'error'
  count: number
}

export interface ComponentEntry {
  name: string
  title: string
  file: string
  pageId: string
  sectionId?: string
  category: string
  props: string[]
  usedBy: string[]
  width: number
  height: number
}

export interface ComponentsOverview {
  components: ComponentEntry[]
  totalImports: number
  unusedCount: number
  pageCount: number
}

export interface InstalledSkill {
  name: string
  source: 'Built-in' | 'Curated' | 'Imported'
  description: string
  path: string
  removable: boolean
}

export interface CuratedSkill {
  id: string
  title: string
  repo: string
  description: string
  installed: boolean
}

export const DEFAULT_DESIGN_RULES: DesignRule[] = [
  {
    id: 'reuse-repeated-elements',
    title: 'Reuse repeated UI elements as components',
    category: 'Components',
    severity: 'warning',
    enforcement: 'agent-lint',
    enabled: true,
    description:
      'Extract UI elements repeated across 2 or more boards into a component board in the design system and import it instead of duplicating markup.',
    lintCode: 'board-import-missing',
  },
  {
    id: 'use-design-tokens-only',
    title: 'Use design tokens only',
    category: 'Tokens',
    severity: 'error',
    enforcement: 'auto-lint',
    enabled: true,
    description:
      'Boards must reference var(--token) from the project token sheet rather than hard-coded hex colors or arbitrary radii.',
  },
  {
    id: 'support-light-dark-themes',
    title: 'Support light and dark themes',
    category: 'Tokens',
    severity: 'error',
    enforcement: 'auto-lint',
    enabled: true,
    description:
      'Every board exposes a theme prop (light or dark) and passes theme="{{theme}}" to imported components.',
  },
  {
    id: 'no-decorative-slop',
    title: 'No decorative slop or ungrounded gradients',
    category: 'Visual identity',
    severity: 'guidance',
    enforcement: 'agent-only',
    enabled: true,
    description:
      'Keep surfaces calm, use consistent 1px borders and restrained elevation, and avoid generic rainbow gradients.',
  },
  {
    id: 'keep-within-preview-bounds',
    title: 'Keep frame content within preview bounds',
    category: 'Layout',
    severity: 'warning',
    enforcement: 'auto-lint',
    enabled: false,
    description:
      'Rendered board content should fit its $preview dimensions without horizontal or vertical clipping.',
    lintCode: 'board-rect',
  },
]

const CURATED_SKILL_CATALOG: Array<Omit<CuratedSkill, 'installed'> & { content: string }> = [
  {
    id: 'anti-slop-ui',
    title: 'Anti-Slop UI Craft',
    repo: 'kafbit/irsim-skills/anti-slop-ui',
    description:
      'Eliminate generic AI-looking UI patterns with crisp hierarchy, typography, and surface discipline.',
    content: `---
name: anti-slop-ui
description: Visual identity craft, spacing discipline, and restraint guidelines for generated UI boards.
---

# Anti-Slop UI Craft

- Prefer calm, high-contrast surfaces using project design tokens (\`var(--surface)\`, \`var(--card)\`, \`var(--border)\`).
- Avoid ungrounded rainbow gradients, neon glows, and decorative glassmorphism.
- Use a strict spacing scale (4/8/12/16/24/32 px) and clear typographic hierarchy.
- Keep copy concise and functional; never add filler marketing paragraphs inside product screens.
`,
  },
  {
    id: 'a11y-wcag-aa',
    title: 'Accessibility (WCAG AA)',
    repo: 'kafbit/irsim-skills/a11y-wcag-aa',
    description:
      'Contrast ratios, focus rings, semantic landmarks, and keyboard-first interactive states.',
    content: `---
name: a11y-wcag-aa
description: Accessibility guidelines for irsim boards and UI components targeting WCAG 2.1 AA.
---

# Accessibility (WCAG AA)

- Maintain at least 4.5:1 contrast for normal text and 3:1 for large text and UI controls.
- Use semantic HTML landmarks (\`<main>\`, \`<nav>\`, \`<aside>\`, \`<button>\`, \`role="dialog"\`).
- Ensure every interactive element has a visible focus indicator (\`outline: 2px solid var(--ring)\`).
- Never rely on color alone to communicate status; pair color with text or an icon.
`,
  },
  {
    id: 'component-library',
    title: 'Component Library Patterns',
    repo: 'kafbit/irsim-skills/component-library',
    description:
      'Guidelines for designing composable, prop-driven component boards and avoiding duplication.',
    content: `---
name: component-library
description: Patterns for building reusable component boards in the design system and importing them across screens.
---

# Component Library Patterns

- Extract any UI element used on 2 or more screens (pills, badges, nav bars, dialogs, cards) into a dedicated component board in the \`design-system\` or \`components\` section/page.
- Import components with \`<import name="ComponentName" theme="{{theme}}" ...></import>\` instead of copy-pasting markup.
- Expose clean, minimal props via \`data-props\` and always forward \`theme="{{theme}}"\`.
`,
  },
  {
    id: 'responsive-layout',
    title: 'Responsive Breakpoints',
    repo: 'kafbit/irsim-skills/responsive-layout',
    description:
      'Desktop, tablet, and mobile layout rules with clean state boards for each viewport.',
    content: `---
name: responsive-layout
description: Responsive layout conventions and multi-viewport state boards for irsim designs.
---

# Responsive Breakpoints

- Design primary screens for desktop (1120–1440 px) and add dedicated state boards for tablet (768 px) and mobile (390 px) when layout changes.
- Avoid horizontal overflow; verify with \`design_canvas {action: "check"}\` that no content is clipped.
- Stack toolbars and filter rows cleanly on narrow viewports.
`,
  },
]

const IMPORT_TAG_RE = /<(?:dc-)?import\b[^>]*\bname=["']([A-Za-z][A-Za-z0-9]*)["']/g
const DATA_PROPS_RE = /data-props='([^']*)'/

export const computeUsedByMap = (dir: string = designDir()): Map<string, string[]> => {
  const usedBy = new Map<string, string[]>()
  if (!existsSync(dir)) return usedBy
  const files = readdirSync(dir).filter((f) => f.endsWith('.html'))
  for (const file of files) {
    const boardName = file.replace(/(?:\.dc)?\.html$/, '')
    let text = ''
    try {
      text = readFileSync(join(dir, file), 'utf8')
    } catch {
      continue
    }
    const seen = new Set<string>()
    IMPORT_TAG_RE.lastIndex = 0
    let match: RegExpExecArray | null
    while ((match = IMPORT_TAG_RE.exec(text)) !== null) {
      const target = match[1]
      if (!target || target === boardName || seen.has(target)) continue
      seen.add(target)
      const list = usedBy.get(target) ?? []
      list.push(boardName)
      usedBy.set(target, list)
    }
  }
  return usedBy
}

const extractBoardProps = (filePath: string): string[] => {
  try {
    const text = readFileSync(filePath, 'utf8')
    const match = DATA_PROPS_RE.exec(text)
    if (!match?.[1]) return []
    const parsed = JSON.parse(match[1]) as Record<string, unknown>
    return Object.keys(parsed).filter((k) => !k.startsWith('$'))
  } catch {
    return []
  }
}

const isComponentContainer = (id?: string, title?: string): boolean => {
  const v = `${id ?? ''} ${title ?? ''}`.toLowerCase()
  return /\b(design[- ]?system|components?)\b/.test(v)
}

export const listDesignSystemComponents = async (
  dir: string = designDir(),
): Promise<ComponentsOverview> => {
  const pages = await readCanvasPages()
  const usedByMap = computeUsedByMap(dir)
  const components: ComponentEntry[] = []

  for (const page of pages) {
    const pageIsComponentLib = isComponentContainer(page.id, page.title)
    const sectionById = new Map((page.sections ?? []).map((s) => [s.id, s]))

    const sectionIsComponentLib = (sectionId?: string): boolean => {
      let cur = sectionId
      const visited = new Set<string>()
      while (cur && !visited.has(cur)) {
        visited.add(cur)
        const sec = sectionById.get(cur)
        if (!sec) break
        if (isComponentContainer(sec.id, sec.title)) return true
        cur = sec.parent
      }
      return false
    }

    for (const board of page.boards) {
      if (!pageIsComponentLib && !sectionIsComponentLib(board.section)) continue
      const htmlPath = join(dir, `${board.name}.html`)
      const legacyPath = join(dir, `${board.name}.dc.html`)
      const file = existsSync(htmlPath)
        ? `${board.name}.html`
        : existsSync(legacyPath)
          ? `${board.name}.dc.html`
          : `${board.name}.html`
      const sec = board.section ? sectionById.get(board.section) : undefined
      const usedBy = (usedByMap.get(board.name) ?? []).sort()
      components.push({
        name: board.name,
        title: board.title || board.name,
        file,
        pageId: page.id,
        ...(board.section ? { sectionId: board.section } : {}),
        category: sec?.title ?? (pageIsComponentLib ? page.title : 'Components'),
        props: extractBoardProps(join(dir, file)),
        usedBy,
        width: board.width,
        height: board.height,
      })
    }
  }

  const totalImports = components.reduce((sum, c) => sum + c.usedBy.length, 0)
  const unusedCount = components.filter((c) => c.usedBy.length === 0).length
  return {
    components,
    totalImports,
    unusedCount,
    pageCount: pages.length,
  }
}

export const rulesFilePath = (dir: string = designDir()): string => join(dir, 'rules.json')

export const readDesignRules = (dir: string = designDir()): DesignRule[] => {
  const file = rulesFilePath(dir)
  if (!existsSync(file)) return DEFAULT_DESIGN_RULES.map((r) => ({ ...r }))
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as { rules?: unknown } | unknown[]
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray((parsed as { rules?: unknown })?.rules)
        ? (parsed as { rules: unknown[] }).rules
        : []
    return list.filter(
      (item): item is DesignRule =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as DesignRule).id === 'string' &&
        typeof (item as DesignRule).title === 'string',
    )
  } catch {
    return DEFAULT_DESIGN_RULES.map((r) => ({ ...r }))
  }
}

export const writeDesignRules = (rules: DesignRule[], dir: string = designDir()): void => {
  mkdirSync(dir, { recursive: true })
  writeFileSync(rulesFilePath(dir), `${JSON.stringify({ version: 1, rules }, null, 2)}\n`, 'utf8')
}

export const slugifyId = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48) || `rule-${Date.now()}`

export const checkDesignRules = (dir: string = designDir()): DesignRuleStatus[] => {
  const rules = readDesignRules(dir)
  const { problems } = lintDesign(dir)
  return rules.map((rule) => {
    if (!rule.enabled || !rule.lintCode) {
      return { ruleId: rule.id, status: 'passing', count: 0 }
    }
    const matching = problems.filter((f) => f.rule === rule.lintCode)
    if (matching.length === 0) {
      return { ruleId: rule.id, status: 'passing', count: 0 }
    }
    const hasError = matching.some((f) => f.severity === 'error')
    return {
      ruleId: rule.id,
      status: hasError ? 'error' : 'warning',
      count: matching.length,
    }
  })
}

const VALID_SKILL_NAME = /^[a-z0-9][a-z0-9-_]{0,63}$/

export const skillsDir = (root: string = projectRoot()): string => join(root, '.agents', 'skills')

const parseSkillFrontmatter = (
  content: string,
): { name?: string | undefined; description?: string | undefined } => {
  const match = /^---\s*\n([\s\S]*?)\n---/.exec(content)
  if (!match?.[1]) return {}
  const nameMatch = /^name:\s*(.+)$/m.exec(match[1])
  const descMatch = /^description:\s*(.+)$/m.exec(match[1])
  return {
    name: nameMatch?.[1]?.trim().replace(/^["']|["']$/g, ''),
    description: descMatch?.[1]?.trim().replace(/^["']|["']$/g, ''),
  }
}

export const listDesignSkills = (
  root: string = projectRoot(),
): { installed: InstalledSkill[]; curated: CuratedSkill[] } => {
  const curatedIds = new Set(CURATED_SKILL_CATALOG.map((s) => s.id))
  const installed: InstalledSkill[] = [
    {
      name: 'irsim-design',
      source: 'Built-in',
      description: 'Board file format, component imports, tokens, and canvas.json layout rules.',
      path: 'plugin/skills/irsim-design/SKILL.md',
      removable: false,
    },
    {
      name: 'irsim-workflow',
      source: 'Built-in',
      description: 'Design-first workflow: update boards, check screenshots, confirm, then implement.',
      path: 'plugin/skills/irsim-workflow/SKILL.md',
      removable: false,
    },
  ]

  const installedNames = new Set<string>(installed.map((s) => s.name))
  const dir = skillsDir(root)
  if (existsSync(dir)) {
    for (const entry of readdirSync(dir)) {
      if (!VALID_SKILL_NAME.test(entry) || installedNames.has(entry)) continue
      const skillFile = join(dir, entry, 'SKILL.md')
      if (!existsSync(skillFile)) continue
      let description = 'Project design skill'
      try {
        const meta = parseSkillFrontmatter(readFileSync(skillFile, 'utf8'))
        if (meta.description) description = meta.description
      } catch {
        // ignore
      }
      installedNames.add(entry)
      installed.push({
        name: entry,
        source: curatedIds.has(entry) ? 'Curated' : 'Imported',
        description,
        path: `.agents/skills/${entry}/SKILL.md`,
        removable: true,
      })
    }
  }

  const curated: CuratedSkill[] = CURATED_SKILL_CATALOG.map((s) => ({
    id: s.id,
    title: s.title,
    repo: s.repo,
    description: s.description,
    installed: installedNames.has(s.id),
  }))

  return { installed, curated }
}

export const installCuratedSkill = (id: string, root: string = projectRoot()): InstalledSkill => {
  const item = CURATED_SKILL_CATALOG.find((s) => s.id === id)
  if (!item) throw new Error(`Unknown curated skill: ${id}`)
  const targetDir = join(skillsDir(root), item.id)
  mkdirSync(targetDir, { recursive: true })
  writeFileSync(join(targetDir, 'SKILL.md'), item.content, 'utf8')
  return {
    name: item.id,
    source: 'Curated',
    description: item.description,
    path: `.agents/skills/${item.id}/SKILL.md`,
    removable: true,
  }
}

const toRawSkillUrl = (input: string): string => {
  const trimmed = input.trim()
  const ghTree = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/tree\/([^/]+)\/(.+?)\/?$/.exec(trimmed)
  if (ghTree) {
    return `https://raw.githubusercontent.com/${ghTree[1]}/${ghTree[2]}/${ghTree[3]}/${ghTree[4]}/SKILL.md`
  }
  const ghBlob = /^https:\/\/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)$/.exec(trimmed)
  if (ghBlob) {
    return `https://raw.githubusercontent.com/${ghBlob[1]}/${ghBlob[2]}/${ghBlob[3]}/${ghBlob[4]}`
  }
  return trimmed
}

const isPrivateHost = (hostname: string): boolean => {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '')
  if (h === 'localhost' || h === '::1' || h === '0.0.0.0' || h.endsWith('.local')) return true
  if (/^127\./.test(h) || /^10\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h)) {
    return true
  }
  const m172 = /^172\.(\d+)\./.exec(h)
  if (m172 && Number(m172[1]) >= 16 && Number(m172[1]) <= 31) return true
  return false
}

const isInsideRoot = (candidate: string, root: string): boolean => {
  const realRoot = existsSync(root) ? realpathSync(root) : resolve(root)
  const realCandidate = existsSync(candidate) ? realpathSync(candidate) : resolve(candidate)
  const rel = relative(realRoot, realCandidate)
  return rel !== '' && !rel.startsWith('..') && !isAbsolute(rel)
}

export const importDesignSkill = async (
  input: { mode: 'url' | 'local' | 'paste'; value: string; name?: string | undefined },
  root: string = projectRoot(),
): Promise<InstalledSkill> => {
  let content = ''
  let inferredName = input.name?.trim() || ''

  if (input.mode === 'paste') {
    content = input.value.trim()
    if (!content) throw new Error('SKILL.md content is required')
  } else if (input.mode === 'local') {
    const resolved = resolve(root, input.value.trim())
    if (!existsSync(resolved)) throw new Error('Local path not found')
    if (!isInsideRoot(resolved, root)) throw new Error('Local path must stay inside project root')
    const stat = statSync(resolved)
    const file = stat.isDirectory() ? join(resolved, 'SKILL.md') : resolved
    if (!existsSync(file)) throw new Error('SKILL.md not found at local path')
    if (!isInsideRoot(file, root)) throw new Error('Skill file must stay inside project root')
    content = readFileSync(file, 'utf8')
    if (!inferredName) {
      inferredName = stat.isDirectory() ? basename(resolved) : basename(resolved, '.md')
    }
  } else if (input.mode === 'url') {
    const rawUrl = toRawSkillUrl(input.value)
    let parsed: URL
    try {
      parsed = new URL(rawUrl)
    } catch {
      throw new Error('Invalid URL')
    }
    if (parsed.protocol !== 'https:') throw new Error('URL must start with https://')
    if (isPrivateHost(parsed.hostname)) throw new Error('Private or local URLs are not allowed')
    const res = await fetch(parsed.toString())
    if (!res.ok) throw new Error(`Failed to fetch skill (${res.status})`)
    content = await res.text()
    if (!inferredName) {
      const parts = rawUrl.replace(/\/SKILL\.md$/i, '').split('/').filter(Boolean)
      inferredName = parts[parts.length - 1] ?? ''
    }
  }

  const meta = parseSkillFrontmatter(content)
  const slug = slugifyId(meta.name || inferredName || 'custom-skill')
  if (!VALID_SKILL_NAME.test(slug)) throw new Error('Invalid skill name')

  const targetDir = join(skillsDir(root), slug)
  mkdirSync(targetDir, { recursive: true })
  writeFileSync(join(targetDir, 'SKILL.md'), `${content.trim()}\n`, 'utf8')

  return {
    name: slug,
    source: 'Imported',
    description: meta.description || 'Imported design skill',
    path: `.agents/skills/${slug}/SKILL.md`,
    removable: true,
  }
}

export const removeDesignSkill = (name: string, root: string = projectRoot()): void => {
  if (!VALID_SKILL_NAME.test(name)) throw new Error('Invalid skill name')
  if (name === 'irsim-design' || name === 'irsim-workflow') {
    throw new Error('Cannot remove built-in skill')
  }
  const targetDir = join(skillsDir(root), name)
  if (existsSync(targetDir)) {
    rmSync(targetDir, { recursive: true, force: true })
  }
}
