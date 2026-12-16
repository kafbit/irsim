import { createComponentBoard, listDesignSystemComponents } from '../../../../lib/design-system'
import { startedFromCanvas } from '../../../../lib/local-request'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(): Promise<Response> {
  const data = await listDesignSystemComponents()
  return Response.json(data)
}

export async function POST(request: Request): Promise<Response> {
  if (!startedFromCanvas(request)) {
    return Response.json({ error: 'Forbidden origin' }, { status: 403 })
  }
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return Response.json({ error: 'Content-Type must be application/json' }, { status: 415 })
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const title = typeof body?.title === 'string' ? body.title.trim() : undefined
  if (!name) {
    return Response.json({ error: 'Component name is required' }, { status: 400 })
  }
  try {
    const created = createComponentBoard({ name, title })
    const overview = await listDesignSystemComponents()
    return Response.json({ created, ...overview }, { status: 201 })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to create component'
    return Response.json({ error: message }, { status: 400 })
  }
}
