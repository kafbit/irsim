import {
  importDesignSkill,
  installCuratedSkill,
  listDesignSkills,
  removeDesignSkill,
} from '../../../../lib/design-system'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(): Promise<Response> {
  return Response.json(listDesignSkills())
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as
    | { action: 'install-curated'; id: string }
    | { action: 'import'; mode: 'url' | 'local' | 'paste'; value: string; name?: string }
    | null

  if (!body) {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  try {
    if (body.action === 'install-curated') {
      const skill = installCuratedSkill(body.id)
      return Response.json({ skill, ...listDesignSkills() }, { status: 201 })
    }
    if (body.action === 'import') {
      const skill = await importDesignSkill({
        mode: body.mode,
        value: body.value,
        name: body.name,
      })
      return Response.json({ skill, ...listDesignSkills() }, { status: 201 })
    }
    return Response.json({ error: 'Unknown action' }, { status: 400 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to install skill'
    return Response.json({ error: message }, { status: 400 })
  }
}

export async function DELETE(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url)
  const name = searchParams.get('name')?.trim()
  if (!name) {
    return Response.json({ error: 'Skill name is required' }, { status: 400 })
  }
  try {
    removeDesignSkill(name)
    return Response.json(listDesignSkills())
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to remove skill'
    return Response.json({ error: message }, { status: 400 })
  }
}
