'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import type { ComponentEntry, ComponentsOverview, DuplicateAuditResult } from '../../lib/design-system'
import { copyPlainText } from '../clipboard'

function ComponentThumb({ name, title, rev }: { name: string; title: string; rev: number }) {
  const [state, setState] = useState<'pending' | 'ready' | 'failed'>('pending')
  const [src, setSrc] = useState<string | null>(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | null = null
    let objectUrl: string | null = null

    const load = async () => {
      try {
        const res = await fetch(`/api/thumbs/${encodeURIComponent(name)}?r=${rev}&a=${attempt}`, {
          cache: 'no-store',
        })
        if (cancelled) return
        if (res.status === 202) {
          setState('pending')
          timer = setTimeout(() => {
            if (!cancelled) setAttempt((n) => n + 1)
          }, 2500)
          return
        }
        if (!res.ok) {
          setState('failed')
          return
        }
        const blob = await res.blob()
        if (cancelled) return
        objectUrl = URL.createObjectURL(blob)
        setSrc((prev) => {
          if (prev) URL.revokeObjectURL(prev)
          return objectUrl
        })
        setState('ready')
      } catch {
        if (!cancelled) setState('failed')
      }
    }

    void load()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [name, rev, attempt])

  if (state === 'ready' && src) {
    return (
      <img
        src={src}
        alt={`${title} preview`}
        className="max-h-full max-w-full rounded object-contain"
      />
    )
  }
  if (state === 'failed') {
    return (
      <span className="text-xs font-medium text-destructive">Preview unavailable</span>
    )
  }
  return (
    <span className="animate-pulse text-xs text-muted-foreground motion-reduce:animate-none">
      Rendering preview…
    </span>
  )
}

export function ComponentsTab({
  data,
  auditResult,
  thumbRevs,
  onNewComponent,
  onExtractWithAgent,
  onClearAudit,
}: {
  data: ComponentsOverview | null
  auditResult: DuplicateAuditResult | null
  thumbRevs: Record<string, number>
  onNewComponent: () => void
  onExtractWithAgent: (customPrompt?: string) => void
  onClearAudit: () => void
}) {
  const [filter, setFilter] = useState('')
  const [category, setCategory] = useState<string>('All')
  const [copiedName, setCopiedName] = useState<string | null>(null)

  const componentsCount = data?.components.length ?? 0

  const categories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of data?.components ?? []) {
      counts.set(c.category, (counts.get(c.category) ?? 0) + 1)
    }
    return Array.from(counts.entries())
  }, [data])

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase()
    return (data?.components ?? []).filter((c) => {
      if (category !== 'All' && c.category !== category) return false
      if (!q) return true
      return (
        c.name.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      )
    })
  }, [data, filter, category])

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

  if (componentsCount === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-[14px] border border-dashed border-border-strong bg-card px-6 py-16 text-center">
        <div className="mb-3.5 inline-flex size-11 items-center justify-center rounded-xl bg-muted text-xl text-foreground">
          ❖
        </div>
        <div className="mb-1.5 text-base font-semibold">No reusable components yet</div>
        <p className="mb-5 max-w-[440px] text-[13px] leading-5 text-muted-foreground">
          Draw repeated UI elements like status pills, badges, and headers once as component boards
          in a <code className="rounded bg-muted px-1">design-system</code> or{' '}
          <code className="rounded bg-muted px-1">components</code> page/section, then import them
          across screens so every board stays in sync.
        </p>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onExtractWithAgent()}
            className="h-9 rounded-lg border border-primary bg-primary px-3.5 text-[13px] font-medium text-primary-foreground hover:opacity-90"
          >
            Extract repeated elements with agent
          </button>
          <button
            type="button"
            onClick={onNewComponent}
            className="h-9 rounded-lg border border-border-strong bg-card px-3.5 text-[13px] font-medium text-foreground hover:bg-accent"
          >
            + New component
          </button>
        </div>
      </div>
    )
  }

  return (
    <>
      {auditResult ? (
        <div className="mb-4 rounded-xl border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <div className="text-sm font-semibold">
              Duplicate markup audit ({auditResult.candidates.length} repeated{' '}
              {auditResult.candidates.length === 1 ? 'element' : 'elements'} across{' '}
              {auditResult.scannedBoards} boards)
            </div>
            <button
              type="button"
              onClick={onClearAudit}
              className="text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              Close
            </button>
          </div>
          {auditResult.candidates.length === 0 ? (
            <p className="text-xs text-muted-foreground">
              No duplicated UI blocks found across boards.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {auditResult.candidates.slice(0, 8).map((cand) => (
                <div
                  key={cand.id}
                  className="flex items-center gap-3 rounded-lg border border-border bg-surface px-3 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-xs text-foreground">{cand.snippet}</div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      Repeated in {cand.count} boards: {cand.boards.slice(0, 5).join(', ')}
                      {cand.boards.length > 5 ? ` +${cand.boards.length - 5} more` : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onExtractWithAgent(
                        `Extract the repeated <${cand.tag}> element found in ${cand.boards.join(', ')} into a reusable component board in the design-system section and import it across those boards.`,
                      )
                    }
                    className="h-7 shrink-0 rounded-[7px] border border-primary bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:opacity-90"
                  >
                    Extract with agent
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      <div className="mb-4 flex items-center gap-3 rounded-[10px] border border-border bg-info px-3.5 py-2.5 text-[13px] text-info-foreground">
        <span className="font-semibold">Component library</span>
        <span className="flex-1">
          Draw shared elements once and import them via{' '}
          <code className="rounded bg-card px-1.5 py-0.5 text-xs text-foreground">
            &lt;import name=&quot;...&quot;&gt;
          </code>
          . {componentsCount} components · {data?.totalImports ?? 0} imports across{' '}
          {data?.pageCount ?? 0} pages.
        </span>
        {(data?.unusedCount ?? 0) > 0 ? (
          <span className="rounded-full bg-warning px-2 py-0.5 text-xs font-medium text-warning-foreground">
            {data?.unusedCount} unused
          </span>
        ) : null}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter components..."
          className="h-[34px] w-[240px] rounded-lg border border-border-strong bg-card px-2.5 text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-ring"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategory('All')}
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              category === 'All'
                ? 'bg-primary text-primary-foreground'
                : 'border border-border bg-card text-muted-foreground hover:text-foreground'
            }`}
          >
            All ({componentsCount})
          </button>
          {categories.map(([cat, count]) => (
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
              {cat} ({count})
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((comp) => {
          const unused = comp.usedBy.length === 0
          return (
            <div
              key={comp.name}
              className="flex flex-col overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="relative flex h-24 items-center justify-center overflow-hidden border-b border-border bg-shell p-3">
                <ComponentThumb name={comp.name} title={comp.title} rev={thumbRevs[comp.name] ?? 0} />
              </div>
              <div className="flex flex-col gap-2 p-3.5">
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{comp.title}</div>
                    <div className="truncate text-xs text-muted-foreground">{comp.file}</div>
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
  )
}
