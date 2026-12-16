'use client'

import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import type {
  ComponentsOverview,
  CuratedSkill,
  DesignRule,
  DesignRuleStatus,
  DuplicateAuditResult,
  InstalledSkill,
} from '../../lib/design-system'
import { Shell } from '../canvas'
import { copyPlainText } from '../clipboard'
import { SessionRow } from '../comments/session-row'
import { useSession } from '../comments/use-session'
import { sendAsk } from '../page-requests'
import { SettingsDialog } from '../settings-dialog'
import { useThumbs } from '../use-thumbs'
import { ComponentsTab } from './components-tab'
import { ImportSkillDialog } from './import-skill-dialog'
import { NewComponentDialog } from './new-component-dialog'
import { RuleDialog } from './rule-dialog'
import { RulesTab } from './rules-tab'
import { SkillsTab } from './skills-tab'

type TabId = 'components' | 'rules' | 'skills'

export function DesignSystemPage() {
  const [tab, setTab] = useState<TabId>('components')
  const [settingsOpen, setSettingsOpen] = useState(false)
  const session = useSession()
  const thumbs = useThumbs()

  const [componentsData, setComponentsData] = useState<ComponentsOverview | null>(null)
  const [newCompOpen, setNewCompOpen] = useState(false)
  const [auditResult, setAuditResult] = useState<DuplicateAuditResult | null>(null)
  const [auditBusy, setAuditBusy] = useState(false)
  const [infoBanner, setInfoBanner] = useState<string | null>(null)
  const [rules, setRules] = useState<DesignRule[]>([])
  const [ruleStatuses, setRuleStatuses] = useState<DesignRuleStatus[]>([])
  const [ruleModalOpen, setRuleModalOpen] = useState(false)
  const [editingRule, setEditingRule] = useState<DesignRule | null>(null)

  const [installedSkills, setInstalledSkills] = useState<InstalledSkill[]>([])
  const [curatedSkills, setCuratedSkills] = useState<CuratedSkill[]>([])
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [skillBusy, setSkillBusy] = useState<string | null>(null)
  const [errorBanner, setErrorBanner] = useState<string | null>(null)

  const loadComponents = useCallback(async () => {
    try {
      const res = await fetch('/api/design-system/components', { cache: 'no-store' })
      if (!res.ok) {
        setErrorBanner(`Failed to load components (${res.status})`)
        return
      }
      setComponentsData((await res.json()) as ComponentsOverview)
    } catch {
      setErrorBanner('Network error while loading components')
    }
  }, [])

  const loadRules = useCallback(async () => {
    try {
      const res = await fetch('/api/design-system/rules', { cache: 'no-store' })
      if (!res.ok) {
        setErrorBanner(`Failed to load rules (${res.status})`)
        return
      }
      const data = (await res.json()) as { rules: DesignRule[]; statuses: DesignRuleStatus[] }
      setRules(data.rules)
      setRuleStatuses(data.statuses)
    } catch {
      setErrorBanner('Network error while loading rules')
    }
  }, [])

  const loadSkills = useCallback(async () => {
    try {
      const res = await fetch('/api/design-system/skills', { cache: 'no-store' })
      if (!res.ok) {
        setErrorBanner(`Failed to load skills (${res.status})`)
        return
      }
      const data = (await res.json()) as { installed: InstalledSkill[]; curated: CuratedSkill[] }
      setInstalledSkills(data.installed)
      setCuratedSkills(data.curated)
    } catch {
      setErrorBanner('Network error while loading skills')
    }
  }, [])

  useEffect(() => {
    void loadComponents()
    void loadRules()
    void loadSkills()
  }, [loadComponents, loadRules, loadSkills])

  useEffect(() => {
    const source = new EventSource('/api/events')
    const onThumb = (event: MessageEvent<string>) => {
      try {
        const data = JSON.parse(event.data) as { board?: string }
        if (data.board) thumbs.onThumb(data.board)
      } catch {
        // ignore malformed event
      }
    }
    const onBoards = () => {
      void loadComponents()
    }
    source.addEventListener('thumb', onThumb as EventListener)
    source.addEventListener('boards', onBoards)
    return () => {
      source.removeEventListener('thumb', onThumb as EventListener)
      source.removeEventListener('boards', onBoards)
      source.close()
    }
  }, [thumbs.onThumb, loadComponents])

  const handleToggleRule = async (rule: DesignRule) => {
    setErrorBanner(null)
    try {
      const res = await fetch('/api/design-system/rules', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: rule.id, enabled: !rule.enabled }),
      })
      const data = (await res.json().catch(() => ({}))) as {
        rules?: DesignRule[]
        statuses?: DesignRuleStatus[]
        error?: string
      }
      if (!res.ok || !data.rules || !data.statuses) {
        setErrorBanner(data.error || `Failed to update rule (${res.status})`)
        return
      }
      setRules(data.rules)
      setRuleStatuses(data.statuses)
    } catch {
      setErrorBanner('Network error while updating rule')
    }
  }

  const handleDeleteRule = async (id: string) => {
    setErrorBanner(null)
    try {
      const res = await fetch(`/api/design-system/rules?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      })
      const data = (await res.json().catch(() => ({}))) as {
        rules?: DesignRule[]
        statuses?: DesignRuleStatus[]
        error?: string
      }
      if (!res.ok || !data.rules || !data.statuses) {
        setErrorBanner(data.error || `Failed to delete rule (${res.status})`)
        return
      }
      setRules(data.rules)
      setRuleStatuses(data.statuses)
    } catch {
      setErrorBanner('Network error while deleting rule')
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
      const data = (await res.json().catch(() => ({}))) as {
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
    } catch {
      setErrorBanner('Network error while installing skill')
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
      const data = (await res.json().catch(() => ({}))) as {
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
    } catch {
      setErrorBanner('Network error while removing skill')
    } finally {
      setSkillBusy(null)
    }
  }

  const handleAuditDuplicates = async () => {
    setAuditBusy(true)
    setErrorBanner(null)
    try {
      const res = await fetch('/api/design-system/components/audit', { cache: 'no-store' })
      if (!res.ok) {
        setErrorBanner(`Failed to run duplicate audit (${res.status})`)
        return
      }
      setAuditResult((await res.json()) as DuplicateAuditResult)
    } catch {
      setErrorBanner('Network error while auditing duplicates')
    } finally {
      setAuditBusy(false)
    }
  }

  const handleExtractWithAgent = async (customPrompt?: string) => {
    const prompt =
      customPrompt ||
      'Audit all design boards for repeated UI elements (such as status pills, badges, headers, or cards), extract them into reusable component boards in the design-system section, and replace duplicated markup with <import> tags.'
    setErrorBanner(null)
    setInfoBanner(null)
    if (session.sessionId) {
      try {
        await sendAsk({ sessionId: session.sessionId, page: '', scope: 'page', prompt })
        setInfoBanner('Sent extraction request to the connected agent session.')
        return
      } catch {
        // Fall back to clipboard copy below
      }
    }
    try {
      await copyPlainText(prompt)
      setInfoBanner('No active agent session — copied the extraction prompt to your clipboard.')
    } catch {
      setErrorBanner('Could not send request or copy prompt to clipboard.')
    }
  }

  const componentsCount = componentsData?.components.length ?? 0

  return (
    <Shell>
      <div className="min-h-screen w-full bg-surface text-foreground">
        <main className="mx-auto max-w-[1120px] px-8 py-7">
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
            {tab === 'components' && (
              <>
                <button
                  type="button"
                  disabled={auditBusy}
                  onClick={() => void handleAuditDuplicates()}
                  className="h-[34px] rounded-lg border border-border-strong bg-card px-3 text-[13px] font-medium text-foreground hover:bg-accent disabled:opacity-50"
                >
                  {auditBusy ? 'Auditing...' : 'Audit duplicates'}
                </button>
                <button
                  type="button"
                  onClick={() => setNewCompOpen(true)}
                  className="h-[34px] rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-medium text-primary-foreground hover:opacity-90"
                >
                  + New component
                </button>
              </>
            )}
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

          {infoBanner ? (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-border bg-info px-3.5 py-2 text-[13px] text-info-foreground">
              <span>{infoBanner}</span>
              <button
                type="button"
                onClick={() => setInfoBanner(null)}
                className="text-xs font-medium underline"
              >
                Dismiss
              </button>
            </div>
          ) : null}

          {tab === 'components' && (
            <ComponentsTab
              data={componentsData}
              auditResult={auditResult}
              thumbRevs={thumbs.revs}
              onNewComponent={() => setNewCompOpen(true)}
              onExtractWithAgent={(p) => void handleExtractWithAgent(p)}
              onClearAudit={() => setAuditResult(null)}
            />
          )}
          {tab === 'rules' && (
            <RulesTab
              rules={rules}
              statuses={ruleStatuses}
              onToggle={(r) => void handleToggleRule(r)}
              onEdit={(r) => {
                setEditingRule(r)
                setRuleModalOpen(true)
              }}
              onDelete={(id) => void handleDeleteRule(id)}
            />
          )}
          {tab === 'skills' && (
            <SkillsTab
              installedSkills={installedSkills}
              curatedSkills={curatedSkills}
              skillBusy={skillBusy}
              onInstallCurated={(id) => void handleInstallCurated(id)}
              onRemoveSkill={(name) => void handleRemoveSkill(name)}
            />
          )}
        </main>
      </div>

      {newCompOpen ? (
        <NewComponentDialog
          onClose={() => setNewCompOpen(false)}
          onCreated={(overview) => {
            setComponentsData(overview)
            setNewCompOpen(false)
          }}
        />
      ) : null}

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
