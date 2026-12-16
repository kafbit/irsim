import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, test } from 'vitest'
import { PATCH as patchRule, POST as postRule } from '../app/api/design-system/rules/route'
import {
  auditDuplicateElements,
  checkDesignRules,
  computeUsedByMap,
  createComponentBoard,
  DEFAULT_DESIGN_RULES,
  fetchSafeSkillText,
  importDesignSkill,
  installCuratedSkill,
  isPrivateIp,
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

  test('readDesignRules returns defaults, recovers from malformed JSON, and persists atomically', () => {
    const dir = makeTemp()
    expect(readDesignRules(dir).length).toBe(DEFAULT_DESIGN_RULES.length)

    writeFileSync(join(dir, 'rules.json'), '{not valid json', 'utf8')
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

  test('checkDesignRules reports agent-only for rules without a lintCode', () => {
    const dir = makeTemp()
    const statuses = checkDesignRules(dir)
    const tokensRule = statuses.find((s) => s.ruleId === 'use-design-tokens-only')
    expect(tokensRule?.status).toBe('agent-only')
  })

  test('isPrivateIp blocks loopback, RFC1918, CGNAT, link-local, ULA, and IPv4-mapped IPv6', () => {
    for (const blocked of [
      '0.0.0.0',
      '127.0.0.1',
      '10.0.0.1',
      '100.64.0.1',
      '169.254.169.254',
      '172.16.0.1',
      '192.168.1.1',
      '::',
      '::1',
      'fc00::1',
      'fd12::1',
      'fe80::1',
      '::ffff:127.0.0.1',
      '::ffff:169.254.169.254',
    ]) {
      expect(isPrivateIp(blocked)).toBe(true)
    }
    expect(isPrivateIp('93.184.216.34')).toBe(false)
    expect(isPrivateIp('2606:2800:220:1::')).toBe(false)
  })

  test('fetchSafeSkillText blocks non-https, private hosts, redirects, and oversized bodies', async () => {
    await expect(fetchSafeSkillText('http://example.com/SKILL.md')).rejects.toThrow('https://')
    await expect(fetchSafeSkillText('https://localhost/SKILL.md')).rejects.toThrow('Private')
    await expect(fetchSafeSkillText('https://127.0.0.1/SKILL.md')).rejects.toThrow('Private')

    const bigFetch = (async () =>
      new Response('x'.repeat(300 * 1024), {
        status: 200,
        headers: { 'content-length': String(300 * 1024) },
      })) as unknown as typeof fetch
    await expect(fetchSafeSkillText('https://93.184.216.34/SKILL.md', bigFetch)).rejects.toThrow(
      'maximum size',
    )

    const redirectFetch = (async () =>
      new Response(null, {
        status: 302,
        headers: { location: 'https://127.0.0.1/secret' },
      })) as unknown as typeof fetch
    await expect(
      fetchSafeSkillText('https://93.184.216.34/SKILL.md', redirectFetch),
    ).rejects.toThrow('Private')
  })

  test('local skill import allows root directory, blocks traversal and symlink escapes', async () => {
    const root = makeTemp()
    const outside = makeTemp()
    writeFileSync(join(outside, 'SKILL.md'), '---\nname: outside\n---\n# Outside')
    writeFileSync(join(root, 'SKILL.md'), '---\nname: root-skill\n---\n# Root')

    const fromRoot = await importDesignSkill({ mode: 'local', value: '.' }, root)
    expect(fromRoot.name).toBe('root-skill')

    await expect(
      importDesignSkill({ mode: 'local', value: '../outside' }, root),
    ).rejects.toThrow()

    symlinkSync(join(outside, 'SKILL.md'), join(root, 'escape.md'))
    await expect(
      importDesignSkill({ mode: 'local', value: 'escape.md' }, root),
    ).rejects.toThrow('project root')
  })

  test('curated skill install, paste import, and remove guards', async () => {
    const root = makeTemp()
    const initial = listDesignSkills(root)
    expect(initial.curated.some((s) => s.id === 'anti-slop-ui' && !s.installed)).toBe(true)

    installCuratedSkill('anti-slop-ui', root)
    expect(existsSync(join(root, '.agents', 'skills', 'anti-slop-ui', 'SKILL.md'))).toBe(true)

    const imported = await importDesignSkill(
      {
        mode: 'paste',
        name: 'brand-voice',
        value: '---\nname: brand-voice\ndescription: Concise product copy.\n---\n# Brand voice',
      },
      root,
    )
    expect(imported.name).toBe('brand-voice')

    expect(() => removeDesignSkill('irsim-design', root)).toThrow('built-in')
    expect(() => removeDesignSkill('../evil', root)).toThrow('Invalid')

    removeDesignSkill('brand-voice', root)
    expect(existsSync(join(root, '.agents', 'skills', 'brand-voice'))).toBe(false)
  })

  test('rules API rejects invalid category, severity, enforcement, and lintCode with 400', async () => {
    const makeReq = (body: unknown) =>
      new Request('http://localhost/api/design-system/rules', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      })

    expect((await postRule(makeReq({ title: 'X', category: 'Bogus' }))).status).toBe(400)
    expect((await postRule(makeReq({ title: 'X', severity: 'critical' }))).status).toBe(400)
    expect((await postRule(makeReq({ title: 'X', enforcement: 'magic' }))).status).toBe(400)
    expect((await postRule(makeReq({ title: 'X', lintCode: '../bad' }))).status).toBe(400)

    const patchReq = new Request('http://localhost/api/design-system/rules', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'use-design-tokens-only', severity: 'invalid' }),
    })
    expect((await patchRule(patchReq)).status).toBe(400)
  })

  test('createComponentBoard validates name, scaffolds board, and registers in canvas.json', () => {
    const dir = makeTemp()
    writeFileSync(
      join(dir, 'canvas.json'),
      JSON.stringify({ version: 1, pages: [], overrides: { colors: {}, radius: {}, type: {} }, bindings: {} }),
    )
    const created = createComponentBoard({ name: 'StatusPill', title: 'Status pill' }, dir)
    expect(created.name).toBe('StatusPill')
    expect(created.pageId).toBe('design-system')
    expect(existsSync(join(dir, 'StatusPill.html'))).toBe(true)

    expect(() => createComponentBoard({ name: 'StatusPill' }, dir)).toThrow('already exists')
    expect(() => createComponentBoard({ name: '../Evil' }, dir)).toThrow('start with a letter')
  })

  test('auditDuplicateElements detects repeated styled elements across 2+ boards', () => {
    const dir = makeTemp()
    const pill = '<span style="padding:2px 8px;border-radius:999px;background:var(--success)">Active</span>'
    writeFileSync(join(dir, 'BoardA.html'), `<board><div>${pill}</div></board>`)
    writeFileSync(join(dir, 'BoardB.html'), `<board><div>${pill}</div></board>`)
    writeFileSync(join(dir, 'BoardC.html'), '<board><span style="padding:4px 12px;border-radius:6px;background:var(--muted)">Unique</span></board>')

    const audit = auditDuplicateElements(dir)
    expect(audit.scannedBoards).toBe(3)
    expect(audit.candidates.length).toBe(1)
    expect(audit.candidates[0]?.boards).toEqual(['BoardA', 'BoardB'])
  })
})
