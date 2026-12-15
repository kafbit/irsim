'use client'

import type { CuratedSkill, InstalledSkill } from '../../lib/design-system'

export function SkillsTab({
  installedSkills,
  curatedSkills,
  skillBusy,
  onInstallCurated,
  onRemoveSkill,
}: {
  installedSkills: InstalledSkill[]
  curatedSkills: CuratedSkill[]
  skillBusy: string | null
  onInstallCurated: (id: string) => void
  onRemoveSkill: (name: string) => void
}) {
  return (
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
                  onClick={() => onRemoveSkill(skill.name)}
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
                  onClick={() => onInstallCurated(skill.id)}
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
              <p className="text-xs leading-[18px] text-muted-foreground">{skill.description}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
