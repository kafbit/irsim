'use client'

import { useEffect, useState } from 'react'
import type {
  DesignRule,
  DesignRuleStatus,
  RuleCategory,
  RuleEnforcement,
  RuleSeverity,
} from '../../lib/design-system'

export const RULE_CATEGORIES: RuleCategory[] = ['Components', 'Tokens', 'Layout', 'Visual identity']

export function RuleDialog({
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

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
      const data = (await res.json().catch(() => ({}))) as {
        rules?: DesignRule[]
        statuses?: DesignRuleStatus[]
        error?: string
      }
      if (!res.ok || !data.rules || !data.statuses) {
        setError(data.error || 'Failed to save rule')
      } else {
        onSaved(data.rules, data.statuses)
      }
    } catch {
      setError('Network error while saving rule')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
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
                  { id: 'auto-lint', label: 'Auto-lint' },
                  { id: 'agent-lint', label: 'Agent + lint' },
                  { id: 'agent-only', label: 'Agent only' },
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
