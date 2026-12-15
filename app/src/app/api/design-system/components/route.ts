import { listDesignSystemComponents } from '../../../../lib/design-system'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function GET(): Promise<Response> {
  const data = await listDesignSystemComponents()
  return Response.json(data)
}
