import {
  importDesignSkill,
  installCuratedSkill,
  listDesignSkills,
  removeDesignSkill,
} from '../../../../lib/design-system'
import { startedFromCanvas } from '../../../../lib/local-request'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const VALID_IMPORT_MODES = new Set(['url', 'local', 'paste'])
const MAX_BODY_BYTES = 256 * 1024

export async function GET(): Promise<Response> {
  return Response.json(listDesignSkills())
}

export async function POST(request: Request): Promise<Response> {
  if (!startedFromCanvas(request)) {
    return Response.json({ error: 'Forbidden origin' }, { status: 403 })
  }
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return Response.json({ error: 'Content-Type must be application/json' }, { status: 415 })
  }
  const raw = await request.text().catch(() => '')
  if (Buffer.byteLength(raw, 'utf8') > MAX_BODY_BYTES) {
    return Response.json({ error: 'Request payload too large' }, { status: 413 })
  }
  let body: Record<string, unknown> | null = null
  try {
    body = JSON.parse(raw) as Record<string, unknown>
  } catch {
    return Response.json({ error: 'Invalid JSON body' }, { status: 400 })
  }
  if (!body || typeof body !== 'object') {
    return Response.json({ error: 'Invalid request body' }, { status: 400 })
  }

  try {
    if (body.action === 'install-curated') {
      if (typeof body.id !== 'string' || !body.id.trim()) {
        return Response.json({ error: 'Curated skill id is required' }, { status: 400 })
      }
      const skill = installCuratedSkill(body.id.trim())
      return Response.json({ skill, ...listDesignSkills() }, { status: 201 })
    }
    if (body.action === 'import') {
      if (typeof body.mode !== 'string' || !VALID_IMPORT_MODES.has(body.mode)) {
        return Response.json({ error: 'Invalid import mode' }, { status: 400 })
      }
      if (typeof body.value !== 'string' || !body.value.trim()) {
        return Response.json({ error: 'Skill value is required' }, { status: 400 })
      }
      const skill = await importDesignSkill({
        mode: body.mode as 'url' | 'local' | 'paste',
        value: body.value,
        name: typeof body.name === 'string' ? body.name : undefined,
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
  if (!startedFromCanvas(request)) {
    return Response.json({ error: 'Forbidden origin' }, { status: 403 })
  }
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
