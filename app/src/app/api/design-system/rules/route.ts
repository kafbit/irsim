import {
  checkDesignRules,
  readDesignRules,
  slugifyId,
  writeDesignRules,
  type DesignRule,
  type RuleCategory,
  type RuleEnforcement,
  type RuleSeverity,
} from '../../../../lib/design-system'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(): Promise<Response> {
  const rules = readDesignRules()
  const statuses = checkDesignRules()
  return Response.json({ rules, statuses })
}

export async function POST(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Partial<DesignRule> | null
  const title = body?.title?.trim()
  if (!title) {
    return Response.json({ error: 'Rule title is required' }, { status: 400 })
  }
  const rules = readDesignRules()
  const baseId = body?.id?.trim() ? slugifyId(body.id) : slugifyId(title)
  const id = rules.some((r) => r.id === baseId) ? `${baseId}-${Date.now().toString(36)}` : baseId
  const next: DesignRule = {
    id,
    title,
    category: (body?.category as RuleCategory) || 'Components',
    severity: (body?.severity as RuleSeverity) || 'warning',
    enforcement: (body?.enforcement as RuleEnforcement) || 'agent-lint',
    enabled: body?.enabled ?? true,
    description: body?.description?.trim() || '',
    ...(body?.lintCode ? { lintCode: body.lintCode } : {}),
  }
  const updated = [next, ...rules]
  writeDesignRules(updated)
  return Response.json({ rule: next, rules: updated, statuses: checkDesignRules() }, { status: 201 })
}

export async function PATCH(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as Partial<DesignRule> | null
  if (!body?.id) {
    return Response.json({ error: 'Rule id is required' }, { status: 400 })
  }
  const rules = readDesignRules()
  const index = rules.findIndex((r) => r.id === body.id)
  if (index === -1) {
    return Response.json({ error: 'Rule not found' }, { status: 404 })
  }
  const current = rules[index]!
  const updatedRule: DesignRule = {
    ...current,
    ...(typeof body.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
    ...(body.category ? { category: body.category } : {}),
    ...(body.severity ? { severity: body.severity } : {}),
    ...(body.enforcement ? { enforcement: body.enforcement } : {}),
    ...(typeof body.enabled === 'boolean' ? { enabled: body.enabled } : {}),
    ...(typeof body.description === 'string' ? { description: body.description.trim() } : {}),
  }
  const updated = [...rules]
  updated[index] = updatedRule
  writeDesignRules(updated)
  return Response.json({ rule: updatedRule, rules: updated, statuses: checkDesignRules() })
}

export async function DELETE(request: Request): Promise<Response> {
  const { searchParams } = new URL(request.url)
  const id = searchParams.get('id')?.trim()
  if (!id) {
    return Response.json({ error: 'Rule id is required' }, { status: 400 })
  }
  const rules = readDesignRules()
  const updated = rules.filter((r) => r.id !== id)
  writeDesignRules(updated)
  return Response.json({ rules: updated, statuses: checkDesignRules() })
}
