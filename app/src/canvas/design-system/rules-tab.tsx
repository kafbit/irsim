'use client'

import { useMemo, useState } from 'react'
import type { DesignRule, DesignRuleStatus } from '../../lib/design-system'
import { RULE_CATEGORIES } from './rule-dialog'

export function RulesTab({
  rules,
  statuses,
  onToggle,
  onEdit,
  onDelete,
}: {
  rules: DesignRule[]
  statuses: DesignRuleStatus[]
  onToggle: (rule: DesignRule) => void
  onEdit: (rule: DesignRule) => void
  onDelete: (id: string) => void
}) {
  const [category, setCategory] = useState<string>('All')

  const statusByRuleId = useMemo(() => new Map(statuses.map((s) => [s.ruleId, s])), [statuses])

  const filtered = useMemo(() => {
    if (category === 'All') return rules
    return rules.filter((r) => r.category === category)
  }, [rules, category])

  const passingCount = statuses.filter((s) => s.status === 'passing').length
  const issueCount = statuses.filter((s) => s.status === 'warning' || s.status === 'error').length

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {(['All', ...RULE_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                category === cat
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
        {filtered.map((rule) => {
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
          const badgeClass =
            !st || st.status === 'agent-only'
              ? 'bg-muted text-muted-foreground'
              : st.status === 'passing'
                ? 'bg-success text-success-foreground'
                : st.status === 'error'
                  ? 'bg-destructive-tint text-destructive'
                  : 'bg-warning text-warning-foreground'
          const badgeText =
            !st || st.status === 'agent-only'
              ? 'Agent rule'
              : st.status === 'passing'
                ? 'Passing'
                : `${st.count} ${st.status === 'error' ? 'error' : 'warning'}${st.count === 1 ? '' : 's'}`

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
                onClick={() => onToggle(rule)}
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
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${badgeClass}`}>
                  {badgeText}
                </span>
                <button
                  type="button"
                  onClick={() => onEdit(rule)}
                  className="h-7 rounded-[7px] border border-border-strong bg-card px-2.5 text-xs font-medium text-foreground hover:bg-accent"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(rule.id)}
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
  )
}
