import {
  checkDesignRules,
  readDesignRules,
  slugifyId,
  VALID_RULE_CATEGORIES,
  VALID_RULE_ENFORCEMENTS,
  VALID_RULE_SEVERITIES,
  writeDesignRules,
  type DesignRule,
  type RuleCategory,
  type RuleEnforcement,
  type RuleSeverity,
} from '../../../../lib/design-system'
import { startedFromCanvas } from '../../../../lib/local-request'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const VALID_LINT_CODE = /^[a-z0-9][a-z0-9-]{0,47}$/

export async function GET(): Promise<Response> {
  try {
    const rules = readDesignRules()
    const statuses = checkDesignRules()
    return Response.json({ rules, statuses })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to read rules'
    return Response.json({ error: message }, { status: 422 })
  }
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
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  if (!title) {
    return Response.json({ error: 'Rule title is required' }, { status: 400 })
  }

  const category = (body?.category ?? 'Components') as RuleCategory
  if (!VALID_RULE_CATEGORIES.has(category)) {
    return Response.json({ error: 'Invalid rule category' }, { status: 400 })
  }
  const severity = (body?.severity ?? 'warning') as RuleSeverity
  if (!VALID_RULE_SEVERITIES.has(severity)) {
    return Response.json({ error: 'Invalid rule severity' }, { status: 400 })
  }
  const enforcement = (body?.enforcement ?? 'agent-lint') as RuleEnforcement
  if (!VALID_RULE_ENFORCEMENTS.has(enforcement)) {
    return Response.json({ error: 'Invalid rule enforcement' }, { status: 400 })
  }
  if (body?.lintCode !== undefined) {
    if (typeof body.lintCode !== 'string' || !VALID_LINT_CODE.test(body.lintCode)) {
      return Response.json({ error: 'Invalid lintCode' }, { status: 400 })
    }
  }

  const rules = readDesignRules()
  const rawId = typeof body?.id === 'string' ? body.id.trim() : ''
  const baseId = rawId ? slugifyId(rawId) : slugifyId(title)
  const id = rules.some((r) => r.id === baseId) ? `${baseId}-${Date.now().toString(36)}` : baseId
  const next: DesignRule = {
    id,
    title,
    category,
    severity,
    enforcement,
    enabled: typeof body?.enabled === 'boolean' ? body.enabled : true,
    description: typeof body?.description === 'string' ? body.description.trim() : '',
    ...(typeof body?.lintCode === 'string' ? { lintCode: body.lintCode } : {}),
  }
  const updated = [next, ...rules]
  writeDesignRules(updated)
  return Response.json({ rule: next, rules: updated, statuses: checkDesignRules() }, { status: 201 })
}

export async function PATCH(request: Request): Promise<Response> {
  if (!startedFromCanvas(request)) {
    return Response.json({ error: 'Forbidden origin' }, { status: 403 })
  }
  const contentType = request.headers.get('content-type') || ''
  if (!contentType.toLowerCase().includes('application/json')) {
    return Response.json({ error: 'Content-Type must be application/json' }, { status: 415 })
  }
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null
  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  if (!id) {
    return Response.json({ error: 'Rule id is required' }, { status: 400 })
  }
  if (body?.category !== undefined && !VALID_RULE_CATEGORIES.has(body.category as RuleCategory)) {
    return Response.json({ error: 'Invalid rule category' }, { status: 400 })
  }
  if (body?.severity !== undefined && !VALID_RULE_SEVERITIES.has(body.severity as RuleSeverity)) {
    return Response.json({ error: 'Invalid rule severity' }, { status: 400 })
  }
  if (
    body?.enforcement !== undefined &&
    !VALID_RULE_ENFORCEMENTS.has(body.enforcement as RuleEnforcement)
  ) {
    return Response.json({ error: 'Invalid rule enforcement' }, { status: 400 })
  }

  const rules = readDesignRules()
  const index = rules.findIndex((r) => r.id === id)
  if (index === -1) {
    return Response.json({ error: 'Rule not found' }, { status: 404 })
  }
  const current = rules[index]!
  const updatedRule: DesignRule = {
    ...current,
    ...(typeof body?.title === 'string' && body.title.trim() ? { title: body.title.trim() } : {}),
    ...(body?.category !== undefined ? { category: body.category as RuleCategory } : {}),
    ...(body?.severity !== undefined ? { severity: body.severity as RuleSeverity } : {}),
    ...(body?.enforcement !== undefined
      ? { enforcement: body.enforcement as RuleEnforcement }
      : {}),
    ...(typeof body?.enabled === 'boolean' ? { enabled: body.enabled } : {}),
    ...(typeof body?.description === 'string' ? { description: body.description.trim() } : {}),
  }
  const updated = [...rules]
  updated[index] = updatedRule
  writeDesignRules(updated)
  return Response.json({ rule: updatedRule, rules: updated, statuses: checkDesignRules() })
}

export async function DELETE(request: Request): Promise<Response> {
  if (!startedFromCanvas(request)) {
    return Response.json({ error: 'Forbidden origin' }, { status: 403 })
  }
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
