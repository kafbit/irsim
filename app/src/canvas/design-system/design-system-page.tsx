'use client'

import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import type {
  ComponentEntry,
  ComponentsOverview,
  CuratedSkill,
  DesignRule,
  DesignRuleStatus,
  InstalledSkill,
  RuleCategory,
  RuleEnforcement,
  RuleSeverity,
} from '../../lib/design-system'
import { Shell } from '../canvas'
import { copyPlainText } from '../clipboard'
import { SessionRow } from '../comments/session-row'
import { useSession } from '../comments/use-session'
import { SettingsDialog } from '../settings-dialog'

type TabId = 'components' | 'rules' | 'skills'
type ImportMode = 'url' | 'local' | 'paste'

const RULE_CATEGORIES: RuleCategory[] = ['Components', 'Tokens', 'Layout', 'Visual identity']

export function DesignSystemPage() {
  const [tab, setTab] = useState<TabId>('components')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const session = useSession()

  const [componentsData, setComponentsData] = useState<ComponentsOverview | null>(null)
  const [compFilter, setCompFilter] = useState('')
  const [compCategory, setCompCategory] = useState<string>('All')
  const [copiedName, setCopiedName] = useState<string | null>(null)

  const [rules, setRules] = useState<DesignRule[]>([])
  const [ruleStatuses, setRuleStatuses] = useState<DesignRuleStatus[]>([])
  const [ruleCategory, setRuleCategory] = useState<string>('All')
  const [ruleModalOpen, setRuleModalOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<DesignRule | null>(null)

  const [installedSkills, setInstalledSkills] = useState<InstalledSkill[]>([])
  const [curatedSkills, setCuratedSkills] = useState<CuratedSkill[]>([])
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [skillBusy, setSkillBusy] = useState<string | null>(null)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)

  const loadComponents = useCallback(async () => {
    const res = await fetch('/api/design-system/components', { cache: 'no-store' })
    if (res.ok) setComponentsData((await res.json()) as ComponentsOverview)
  }, [])

  const loadRules = useCallback(async () => {
    const res = await fetch('/api/design-system/rules', { cache: 'no-store' })
    if (res.ok) {
      const data = (await res.json()) as { rules: DesignRule[]; statuses: DesignRuleStatus[] }
      setRules(data.rules)
      setRuleStatuses(data.statuses)
    }
  }, [])

  const loadSkills = useCallback(async () => {
    const res = await fetch('/api/design-system/skills', { cache: 'no-store' })
    if (res.ok) {
      const data = (await res.json()) as { installed: InstalledSkill[]; curated: CuratedSkill[] }
      setInstalledSkills(data.installed)
      setCuratedSkills(data.curated)
    }
  }, [])

  useEffect(() => {
    void loadComponents()
    void loadRules()
    void loadSkills()
  }, [loadComponents, loadRules, loadSkills])

  const statusByRuleId = useMemo(
    () => new Map(ruleStatuses.map((s) => [s.ruleId, s])),
    [ruleStatuses],
  )

  const componentCategories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of componentsData?.components ?? []) {
      counts.set(c.category, (counts.get(c.category) ?? 0) + 1)
    }
    return Array.from(counts.entries())
  }, [componentsData])

  const filteredComponents = useMemo(() => {
    const q = compFilter.trim().toLowerCase()
    return (componentsData?.components ?? []).filter((c) => {
      if (compCategory !== 'All' && c.category !== compCategory) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      )
    })
  }, [componentsData, compFilter, compCategory])

  const filteredRules = useMemo(() => {
    if (ruleCategory === 'All') return rules
    return rules.filter((r) => r.category === ruleCategory)
  }, [rules, ruleCategory])

  const passingCount = ruleStatuses.filter((s) => s.status === 'passing').length
  const issueCount = ruleStatuses.filter((s) => s.status !== 'passing').length

  const handleCopyImport = async (comp: ComponentEntry) => {
    const snippet = `<import name="${comp.name}" theme="{{theme}}"></import>`
    try {
      await copyPlainText(snippet)
      setCopiedName(comp.name)
      setTimeout(() => setCopiedName((cur) => (cur === comp.name ? null : cur)), 1800)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleToggleRule = async (rule: DesignRule) => {
    const res = await fetch('/api/design-system/rules', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: rule.id, enabled: !rule.enabled }),
    })
    if (res.ok) {
      const data = (await res.json()) as { rules: DesignRule[]; statuses: DesignRuleStatus[] }
      setRules(data.rules)
      setRuleStatuses(data.statuses)
    }
  }

  const handleDeleteRule = async (id: string) => {
    const res = await fetch(`/api/design-system/rules?id=${encodeURIComponent(id)}`, {
      method: 'DELETE',
    })
    if (res.ok) {
      const data = (await res.json()) as { rules: DesignRule[]; statuses: DesignRuleStatus[] }
      setRules(data.rules)
      setRuleStatuses(data.statuses)
    }
  }

  const handleInstallCurated = async (id: string) => {
    setSkillBusy(id)
    setErrorBanner(null)
    try {
      const res = await fetch('/api/design-system/skills', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'install-curated', id }),
      })
      const data = (await res.json()) as {
        installed?: InstalledSkill[]
        curated?: CuratedSkill[]
        error?: string
      }
      if (!res.ok) {
        setErrorBanner(data.error || 'Failed to install skill')
      } else if (data.installed && data.curated) {
        setInstalledSkills(data.installed)
        setCuratedSkills(data.curated)
      }
    } finally {
      setSkillBusy(null)
    }
  }

  const handleRemoveSkill = async (name: string) => {
    setSkillBusy(name)
    setErrorBanner(null)
    try {
      const res = await fetch(`/api/design-system/skills?name=${encodeURIComponent(name)}`, {
        method: 'DELETE',
      })
      const data = (await res.json()) as {
        installed?: InstalledSkill[]
        curated?: CuratedSkill[]
        error?: string
      }
      if (!res.ok) {
        setErrorBanner(data.error || 'Failed to remove skill')
      } else if (data.installed && data.curated) {
        setInstalledSkills(data.installed)
        setCuratedSkills(data.curated)
      }
    } finally {
      setSkillBusy(null)
    }
  }

  const componentsCount = componentsData?.components.length ?? 0

  return (
    <Shell>
      <div className="min-h-screen w-full bg-surface text-foreground">
        <main className="mx-auto max-w-[1120px] px-8 py-7">
          {/* Header */}
          <div className="mb-5 flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border bg-card px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              ← Pages
            </Link>
            <h1 className="text-[22px] leading-7 font-semibold">Design system</h1>
            <div className="flex-1" />
            <div className="w-[240px] shrink-0">
              <SessionRow
                compact
                sessions={session.sessions}
                loaded={session.loaded}
                sessionId={session.sessionId}
                onPick={session.pick}
              />
            </div>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="h-[34px] rounded-lg border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground hover:bg-accent"
            >
              Settings
            </button>
          </div>

          {/* Tabs + primary action */}
          <div className="mb-5 flex items-center gap-3 border-b border-border pb-3">
            <div
              role="tablist"
              className="inline-flex gap-1 rounded-[10px] border border-border bg-muted p-[3px]"
            >
              {(
                [
                  { id: 'components', label: 'Components', count: componentsCount },
                  { id: 'rules', label: 'Rules', count: rules.length },
                  { id: 'skills', label: 'Skills', count: installedSkills.length },
                ] as const
              ).map((item) => {
                const active = tab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setTab(item.id)}
                    className={`inline-flex h-[30px] items-center gap-1.5 rounded-[7px] px-3 text-[13px] font-medium ${
                      active
                        ? 'bg-card text-foreground shadow-xs'
                        : 'bg-transparent text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <span>{item.label}</span>
                    <span
                      className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1.5 text-[11px] font-semibold ${
                        active
                          ? 'bg-muted text-foreground'
                          : 'bg-secondary text-muted-foreground'
                      }`}
                    >
                      {item.count}
                    </span>
                  </button>
                )
              })}
            </div>
            <div className="flex-1" />
            {tab === 'rules' && (
              <>
                <button
                  type="button"
                  onClick={() => void loadRules()}
                  className="h-[34px] rounded-lg border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground hover:bg-accent"
                >
                  Run check
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingRule(null)
                    setRuleModalOpen(true)
                  }}
                  className="h-[34px] rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-medium text-primary-foreground hover:opacity-90"
                >
                  + Add rule
                </button>
              </>
            )}
            {tab === 'skills' && (
              <button
                type="button"
                onClick={() => setImportModalOpen(true)}
                className="h-[34px] rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-medium text-primary-foreground hover:opacity-90"
              >
                Import skill
              </button>
            )}
          </div>

          {errorBanner ? (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-destructive/30 bg-destructive-tint px-3.5 py-2 text-[13px] text-destructive">
              <span>{errorBanner}</span>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-xs font-medium underline"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {/* COMPONENTS TAB */}
          {tab === 'components' && (
            <>
              {componentsCount === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-border-strong bg-card px-6 py-16 text-center">
                  <div className="mb-3.5 inline-flex size-11 items-center justify-center rounded-xl bg-muted text-xl text-foreground">
                    ❖
                  </div>
                  <div className="mb-1.5 text-base font-semibold">No reusable components yet</div>
                  <p className="mb-5 max-w-[440px] text-[13px] leading-5 text-muted-foreground">
                    Draw repeated UI elements like status pills, badges, and headers once as
                    component boards in a <code className="rounded bg-muted px-1">design-system</code>{' '}
                    or <code className="rounded bg-muted px-1">components</code> page/section, then
                    import them across screens so every board stays in sync.
                  </p>
                </div>
              ) : (
                <>
                  <div className="mb-4 flex items-center gap-3 rounded-[10px] border border-border bg-info px-3.5 py-2.5 text-[13px] text-info-foreground">
                    <span className="font-semibold">Component library</span>
                    <span className="flex-1">
                      Draw shared elements once and import them via{' '}
                      <code className="rounded bg-card px-1.5 py-0.5 text-xs text-foreground">
                        &lt;import name=&quot;...&quot;&gt;
                      </code>
                      . {componentsCount} components · {componentsData?.totalImports ?? 0} imports
                      across {componentsData?.pageCount ?? 0} pages.
                    </span>
                    {(componentsData?.unusedCount ?? 0) > 0 ? (
                      <span className="rounded-full bg-warning px-2 py-0.5 text-xs font-medium text-warning-foreground">
                        {componentsData?.unusedCount} unused
                      </span>
                    ) : null}
                  </div>

                  <div className="mb-4 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={compFilter}
                      onChange={(e) => setCompFilter(e.target.value)}
                      placeholder="Filter components..."
                      className="h-[34px] w-[240px] rounded-lg border border-border-strong bg-card px-2.5 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-ring"
                    />
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setCompCategory('All')}
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          compCategory === 'All'
                            ? 'bg-primary text-primary-foreground'
                            : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                        }`}
                      >
                        All ({componentsCount})
                      </button>
                      {componentCategories.map(([cat, count]) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCompCategory(cat)}
                          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            compCategory === cat
                              ? 'bg-primary text-primary-foreground'
                              : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                          }`}
                        >
                          {cat} ({count})
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                    {filteredComponents.map((comp) => {
                      const unused = comp.usedBy.length === 0
                      return (
                        <div
                          key={comp.name}
                          className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
                        >
                          <div className="flex h-24 items-center justify-center border-b border-border bg-shell p-3">
                            <div className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong bg-card px-3 py-1.5 text-xs font-medium text-foreground">
                              {comp.title}
                            </div>
                          </div>
                          <div className="flex flex-col gap-2 p-3.5">
                            <div className="flex items-center gap-2">
                              <div className="min-w-0 flex-1">
                                <div className="truncate text-sm font-semibold">{comp.title}</div>
                                <div className="truncate text-xs text-muted-foreground">
                                  {comp.file}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                  unused
                                    ? 'bg-warning text-warning-foreground'
                                    : 'bg-success text-success-foreground'
                                }`}
                              >
                                {unused ? 'Unused' : `Used by ${comp.usedBy.length}`}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                {comp.category}
                              </span>
                              {comp.props.length > 0 ? (
                                <span className="truncate rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">
                                  {comp.props.slice(0, 4).join(', ')}
                                </span>
                              ) : null}
                            </div>
                            <div className="flex items-center gap-1.5 border-t border-border pt-2">
                              <Link
                                href={`/p/${encodeURIComponent(comp.pageId)}?board=${encodeURIComponent(comp.name)}`}
                                className="inline-flex h-7 flex-1 items-center justify-center rounded-[7px] border border-border-strong bg-card text-xs font-medium text-foreground hover:bg-accent"
                              >
                                Open board
                              </Link>
                              <button
                                type="button"
                                onClick={() => void handleCopyImport(comp)}
                                className="h-7 flex-1 rounded-[7px] border border-border bg-secondary text-xs font-medium text-foreground hover:bg-accent"
                              >
                                {copiedName === comp.name ? 'Copied' : 'Copy import'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </>
          )}

          {/* RULES TAB */}
          {tab === 'rules' && (
            <>
              <div className="mb-4 flex flex-wrap items-center gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(['All', ...RULE_CATEGORIES] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setRuleCategory(cat)}
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        ruleCategory === cat
                          ? 'bg-primary text-primary-foreground'
                          : 'border border-border bg-card text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      {cat === 'All' ? `All (${rules.length})` : cat}
                    </button>
                  ))}
                </div>
                <div className="flex-1" />
                <span className="rounded-full bg-success px-2.5 py-1 text-xs font-medium text-success-foreground">
                  {passingCount} passing
                </span>
                {issueCount > 0 ? (
                  <span className="rounded-full bg-warning px-2.5 py-1 text-xs font-medium text-warning-foreground">
                    {issueCount} {issueCount === 1 ? 'warning' : 'warnings'}
                  </span>
                ) : null}
              </div>

              <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
                {filteredRules.map((rule) => {
                  const st = statusByRuleId.get(rule.id)
                  const sevClass =
                    rule.severity === 'error'
                      ? 'bg-destructive-tint text-destructive'
                      : rule.severity === 'warning'
                        ? 'bg-warning text-warning-foreground'
                        : 'bg-info text-info-foreground'
                  const modeLabel =
                    rule.enforcement === 'auto-lint'
                      ? 'Auto-lint'
                      : rule.enforcement === 'agent-lint'
                        ? 'Agent + lint'
                        : 'Agent rule'
                  return (
                    <div
                      key={rule.id}
                      className="flex items-start gap-3.5 border-b border-border px-4 py-3.5 last:border-b-0"
                    >
                      <button
                        type="button"
                        role="switch"
                        aria-checked={rule.enabled}
                        aria-label={`Toggle ${rule.title}`}
                        onClick={() => void handleToggleRule(rule)}
                        className={`mt-0.5 inline-flex h-[18px] w-8 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                          rule.enabled ? 'bg-primary' : 'bg-border-strong'
                        }`}
                      >
                        <span
                          className={`size-3.5 rounded-full bg-card transition-transform ${
                            rule.enabled ? 'translate-x-3.5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold">{rule.title}</span>
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {rule.category}
                          </span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold capitalize ${sevClass}`}
                          >
                            {rule.severity}
                          </span>
                          <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[11px] text-muted-foreground">
                            {modeLabel}
                          </span>
                        </div>
                        <p className="mt-1 text-[13px] leading-[18px] text-muted-foreground">
                          {rule.description}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            !st || st.status === 'passing'
                              ? 'bg-success text-success-foreground'
                              : st.status === 'error'
                                ? 'bg-destructive-tint text-destructive'
                                : 'bg-warning text-warning-foreground'
                          }`}
                        >
                          {!st || st.status === 'passing'
                            ? 'Passing'
                            : `${st.count} ${st.status === 'error' ? 'error' : 'warning'}${st.count === 1 ? '' : 's'}`}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRule(rule)
                            setRuleModalOpen(true)
                          }}
                          className="h-7 rounded-[7px] border border-border-strong bg-card px-2.5 text-xs font-medium text-foreground hover:bg-accent"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteRule(rule.id)}
                          className="h-7 rounded-[7px] border border-border bg-card px-2 text-xs text-muted-foreground hover:bg-destructive-tint hover:text-destructive"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </>
          )}

          {/* SKILLS TAB */}
          {tab === 'skills' && (
            <div className="flex flex-col gap-6">
              <section>
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="text-[13px] font-semibold text-muted-foreground">
                    Installed design skills ({installedSkills.length})
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    Stored in .agents/skills/ and loaded by connected coding agents
                  </span>
                </div>
                <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
                  {installedSkills.map((skill) => (
                    <div
                      key={skill.name}
                      className="flex items-center gap-3.5 border-b border-border px-4 py-3 last:border-b-0"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold">{skill.name}</span>
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                            {skill.source}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">{skill.description}</p>
                      </div>
                      <span className="rounded-full bg-success px-2 py-0.5 text-[11px] font-semibold text-success-foreground">
                        Active
                      </span>
                      {skill.removable ? (
                        <button
                          type="button"
                          disabled={skillBusy === skill.name}
                          onClick={() => void handleRemoveSkill(skill.name)}
                          className="h-7 rounded-[7px] border border-border-strong bg-card px-2.5 text-xs font-medium text-foreground hover:bg-destructive-tint hover:text-destructive disabled:opacity-50"
                        >
                          Remove
                        </button>
                      ) : null}
                    </div>
                  ))}
                </div>
              </section>

              <section>
                <div className="mb-2.5 flex items-center justify-between">
                  <h2 className="text-[13px] font-semibold text-muted-foreground">
                    Curated public design skills
                  </h2>
                  <span className="text-xs text-muted-foreground">
                    One-click install into .agents/skills/
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {curatedSkills.map((skill) => (
                    <div
                      key={skill.id}
                      className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold">{skill.title}</div>
                          <div className="text-xs text-muted-foreground">{skill.repo}</div>
                        </div>
                        <button
                          type="button"
                          disabled={skill.installed || skillBusy === skill.id}
                          onClick={() => void handleInstallCurated(skill.id)}
                          className={`h-7 rounded-[7px] px-3 text-xs font-medium ${
                            skill.installed
                              ? 'border border-border bg-secondary text-muted-foreground'
                              : 'border border-primary bg-primary text-primary-foreground hover:opacity-90'
                          }`}
                        >
                          {skill.installed
                            ? 'Installed'
                            : skillBusy === skill.id
                              ? 'Installing...'
                              : 'Install'}
                        </button>
                      </div>
                      <p className="text-xs leading-[18px] text-muted-foreground">
                        {skill.description}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </main>
      </div>

      {ruleModalOpen ? (
        <RuleDialog
          initial={editingRule}
          onClose={() => setRuleModalOpen(false)}
          onSaved={(nextRules, nextStatuses) => {
            setRules(nextRules)
            setRuleStatuses(nextStatuses)
            setRuleModalOpen(false)
          }}
        />
      ) : null}

      {importModalOpen ? (
        <ImportSkillDialog
          onClose={() => setImportModalOpen(false)}
          onImported={(installed, curated) => {
            setInstalledSkills(installed)
            setCuratedSkills(curated)
            setImportModalOpen(false)
          }}
        />
      ) : null}

      <SettingsDialog open={settingsOpen} onOpenChange={setSettingsOpen} />
    </Shell>
  )
}

function RuleDialog({
  initial,
  onClose,
  onSaved,
}: {
  initial: DesignRule | null
  onClose: () => void
  onSaved: (rules: DesignRule[], statuses: DesignRuleStatus[]) => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [category, setCategory] = useState<RuleCategory>(initial?.category ?? 'Components')
  const [severity, setSeverity] = useState<RuleSeverity>(initial?.severity ?? 'warning')
  const [enforcement, setEnforcement] = useState<RuleEnforcement>(
    initial?.enforcement ?? 'agent-lint',
  )
  const [description, setDescription] = useState(initial?.description ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async () => {
    if (!title.trim()) {
      setError('Rule title is required')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/design-system/rules', {
        method: initial ? 'PATCH' : 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          ...(initial ? { id: initial.id } : {}),
          title: title.trim(),
          category,
          severity,
          enforcement,
          description: description.trim(),
        }),
      })
      const data = (await res.json()) as {
        rules?: DesignRule[]
        statuses?: DesignRuleStatus[]
        error?: string
      }
      if (!res.ok || !data.rules || !data.statuses) {
        setError(data.error || 'Failed to save rule')
      } else {
        onSaved(data.rules, data.statuses)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label={initial ? 'Edit design system rule' : 'Add design system rule'}
        className="w-full max-w-[520px] overflow-hidden rounded-xl border border-border bg-card shadow-xl"
      >
        <div className="flex h-[50px] items-center border-b border-border px-4">
          <span className="flex-1 text-[15px] font-semibold">
            {initial ? 'Edit design system rule' : 'Add design system rule'}
          </span>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-7 items-center justify-center rounded-lg text-lg text-muted-foreground hover:bg-accent"
          >
            ×
          </button>
        </div>
        <div className="flex flex-col gap-3.5 p-4">
          {error ? (
            <div className="rounded-lg bg-destructive-tint px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          ) : null}
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              Rule title
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Use StatusPill component for status badges"
              className="h-[34px] w-full rounded-lg border border-border-strong bg-background px-2.5 text-[13px] text-foreground focus:outline-2 focus:outline-ring"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as RuleCategory)}
                className="h-[34px] w-full rounded-lg border border-border-strong bg-background px-2.5 text-[13px] text-foreground"
              >
                {RULE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                Severity
              </label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value as RuleSeverity)}
                className="h-[34px] w-full rounded-lg border border-border-strong bg-background px-2.5 text-[13px] text-foreground"
              >
                <option value="error">Error</option>
                <option value="warning">Warning</option>
                <option value="guidance">Guidance</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              Enforcement
            </label>
            <div className="flex gap-2">
              {(
                [
                  { id: 'agent-lint', label: 'Agent guidance + lint' },
                  { id: 'agent-only', label: 'Agent guidance only' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setEnforcement(opt.id)}
                  className={`flex-1 rounded-lg border px-2.5 py-2 text-xs font-medium ${
                    enforcement === opt.id
                      ? 'border-primary bg-secondary font-semibold text-foreground'
                      : 'border-border bg-background text-muted-foreground'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              Rule instructions
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what designers and agents should follow..."
              className="w-full rounded-lg border border-border-strong bg-background p-2.5 text-[13px] text-foreground focus:outline-2 focus:outline-ring"
            />
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border bg-surface px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-[34px] rounded-lg border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground hover:bg-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className="h-[34px] rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Save rule'}
          </button>
        </div>
      </div>
    </div>
  )
}

function ImportSkillDialog({
  onClose,
  onImported,
}: {
  onClose: () => void
  onImported: (installed: InstalledSkill[], curated: CuratedSkill[]) => void
}) {
  const [mode, setMode] = useState<ImportMode>('url')
  const [value, setValue] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleImport = async () => {
    if (!value.trim()) {
      setError('Please provide a URL, local path, or SKILL.md content')
      return
    }
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/design-system/skills', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          action: 'import',
          mode,
          value: value.trim(),
          ...(name.trim() ? { name: name.trim() } : {}),
        }),
      })
      const data = (await res.json()) as {
        installed?: InstalledSkill[]
        curated?: CuratedSkill[]
        error?: string
      }
      if (!res.ok || !data.installed || !data.curated) {
        setError(data.error || 'Failed to import skill')
      } else {
        onImported(data.installed, data.curated)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Import design skill"
        className="w-full max-w-[520px] overflow-hidden rounded-xl border border-border bg-card shadow-xl"
      >
        <div className="flex h-[50px] items-center border-b border-border px-4">
          <span className="flex-1 text-[15px] font-semibold">Import design skill</span>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="inline-flex size-7 items-center justify-center rounded-lg text-lg text-muted-foreground hover:bg-accent"
          >
            ×
          </button>
        </div>
        <div className="flex flex-col gap-3.5 p-4">
          {error ? (
            <div className="rounded-lg bg-destructive-tint px-3 py-2 text-xs text-destructive">
              {error}
            </div>
          ) : null}
          <div className="flex gap-1 rounded-[9px] border border-border bg-muted p-[3px]">
            {(
              [
                { id: 'url', label: 'GitHub / URL' },
                { id: 'local', label: 'Local folder' },
                { id: 'paste', label: 'Paste SKILL.md' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setMode(opt.id)}
                className={`flex-1 rounded-md px-2 py-1.5 text-xs font-medium ${
                  mode === opt.id
                    ? 'bg-card font-semibold text-foreground'
                    : 'text-muted-foreground'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {mode === 'paste' ? (
            <>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                  Skill name (slug)
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. brand-typography"
                  className="h-[34px] w-full rounded-lg border border-border-strong bg-background px-2.5 text-[13px] text-foreground"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                  SKILL.md content
                </label>
                <textarea
                  rows={5}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="---\nname: brand-typography\ndescription: ...\n---"
                  className="w-full rounded-lg border border-border-strong bg-background p-2.5 font-mono text-xs text-foreground"
                />
              </div>
            </>
          ) : (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
                {mode === 'url' ? 'Repository or skill URL' : 'Local folder or SKILL.md path'}
              </label>
              <input
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={
                  mode === 'url'
                    ? 'https://github.com/org/skills/tree/main/ui-craft'
                    : './path/to/skill-folder'
                }
                className="h-[34px] w-full rounded-lg border border-border-strong bg-background px-2.5 text-[13px] text-foreground"
              />
            </div>
          )}
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border bg-surface px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="h-[34px] rounded-lg border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground hover:bg-accent"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleImport()}
            className="h-[34px] rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {busy ? 'Importing...' : 'Import skill'}
          </button>
        </div>
      </div>
    </div>
  )
}
