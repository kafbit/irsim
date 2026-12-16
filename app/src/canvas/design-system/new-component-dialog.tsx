'use client'

import { useEffect, useState } from 'react'
import type { ComponentsOverview } from '../../lib/design-system'

export function NewComponentDialog({
  onClose,
  onCreated,
}: {
  onClose: () => void
  onCreated: (overview: ComponentsOverview) => void
}) {
  const [name, setName] = useState('')
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  const handleCreate = async () => {
    const trimmed = name.trim()
    if (!trimmed) {
      setError('Component board name is required')
      return
    }
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/design-system/components', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: trimmed,
          ...(title.trim() ? { title: title.trim() } : {}),
        }),
      })
      const data = (await res.json().catch(() => ({}))) as Partial<ComponentsOverview> & {
        error?: string
      }
      if (!res.ok || !data.components) {
        setError(data.error || 'Failed to create component')
      } else {
        onCreated({
          components: data.components,
          totalImports: data.totalImports ?? 0,
          unusedCount: data.unusedCount ?? 0,
          pageCount: data.pageCount ?? 0,
        })
      }
    } catch {
      setError('Network error while creating component')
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
        aria-label="New component"
        className="w-full max-w-[460px] overflow-hidden rounded-xl border border-border bg-card shadow-xl"
      >
        <div className="flex h-[50px] items-center border-b border-border px-4">
          <span className="flex-1 text-[15px] font-semibold">New reusable component</span>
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
              Board name (PascalCase)
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. StatusPill"
              className="h-[34px] w-full rounded-lg border border-border-strong bg-background px-2.5 text-[13px] text-foreground focus:outline-2 focus:outline-ring"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-muted-foreground">
              Display title (optional)
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Status pill"
              className="h-[34px] w-full rounded-lg border border-border-strong bg-background px-2.5 text-[13px] text-foreground focus:outline-2 focus:outline-ring"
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
            onClick={() => void handleCreate()}
            className="h-[34px] rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          >
            {saving ? 'Creating...' : 'Create component'}
          </button>
        </div>
      </div>
    </div>
  )
}
