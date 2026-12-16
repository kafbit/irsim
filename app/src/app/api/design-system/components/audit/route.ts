import { auditDuplicateElements } from '../../../../../lib/design-system'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(): Promise<Response> {
  return Response.json(auditDuplicateElements())
}
