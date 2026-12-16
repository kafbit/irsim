'use client'

import { useEffect, useState } from 'react'
import type { CuratedSkill, InstalledSkill } from '../../lib/design-system'

type ImportMode = 'url' | 'local' | 'paste'

export function ImportSkillDialog({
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

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onClose])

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
      const data = (await res.json().catch(() => ({}))) as {
        installed?: InstalledSkill[]
        curated?: CuratedSkill[]
        error?: string
      }
      if (!res.ok || !data.installed || !data.curated) {
        setError(data.error || 'Failed to import skill')
      } else {
        onImported(data.installed, data.curated)
      }
    } catch {
      setError('Network error while importing skill')
    } finally {
      setBusy(false)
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
