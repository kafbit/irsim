import { mkdtempSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import {
  computeUsedByMap,
  DEFAULT_DESIGN_RULES,
  importDesignSkill,
  installCuratedSkill,
  listDesignSkills,
  readDesignRules,
  removeDesignSkill,
  writeDesignRules,
} from './design-system'

const temps: string[] = []

const makeTemp = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'irsim-ds-'))
  temps.push(dir)
  return dir
}

afterEach(() => {
  while (temps.length > 0) {
    const dir = temps.pop()
    if (dir) rmSync(dir, { recursive: true, force: true })
  }
})

describe('design-system', () => {
  test('computeUsedByMap tracks reverse imports across boards', () => {
    const dir = makeTemp()
    writeFileSync(join(dir, 'StatusPill.html'), '<board><span>Active</span></board>')
    writeFileSync(
      join(dir, 'ScreenA.html'),
      '<board><import name="StatusPill" theme="{{theme}}"></import></board>',
    )
    writeFileSync(
      join(dir, 'ScreenB.html'),
      '<board><import name="StatusPill"></import><import name="StatusPill"></import></board>',
    )
    const map = computeUsedByMap(dir)
    expect(map.get('StatusPill')?.sort()).toEqual(['ScreenA', 'ScreenB'])
    expect(map.get('ScreenA')).toBeUndefined()
  })

  test('readDesignRules returns defaults and persists edits to design/rules.json', () => {
    const dir = makeTemp()
    expect(readDesignRules(dir).length).toBe(DEFAULT_DESIGN_RULES.length)

    const custom = [
      {
        id: 'use-status-pill',
        title: 'Use StatusPill',
        category: 'Components' as const,
        severity: 'warning' as const,
        enforcement: 'agent-lint' as const,
        enabled: true,
        description: 'Always import StatusPill.',
      },
    ]
    writeDesignRules(custom, dir)
    expect(existsSync(join(dir, 'rules.json'))).toBe(true)
    expect(readDesignRules(dir)).toEqual(custom)
  })

  test('curated skill install, paste import, and remove manage .agents/skills/<name>/SKILL.md', async () => {
    const root = makeTemp()
    const initial = listDesignSkills(root)
    expect(initial.curated.some((s) => s.id === 'anti-slop-ui' && !s.installed)).toBe(true)

    installCuratedSkill('anti-slop-ui', root)
    expect(existsSync(join(root, '.agents', 'skills', 'anti-slop-ui', 'SKILL.md'))).toBe(true)
    expect(listDesignSkills(root).curated.some((s) => s.id === 'anti-slop-ui' && s.installed)).toBe(
      true,
    )

    const imported = await importDesignSkill(
      {
        mode: 'paste',
        name: 'brand-voice',
        value: '---\nname: brand-voice\ndescription: Concise product copy.\n---\n# Brand voice',
      },
      root,
    )
    expect(imported.name).toBe('brand-voice')
    expect(existsSync(join(root, '.agents', 'skills', 'brand-voice', 'SKILL.md'))).toBe(true)

    removeDesignSkill('brand-voice', root)
    expect(existsSync(join(root, '.agents', 'skills', 'brand-voice'))).toBe(false)
  })
})
