import { projectRoot } from '../../../lib/design-dir'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

const publicHost = () => {
  const configured = process.env.IRSIM_PUBLIC_HOST?.trim() ?? ''
  return !configured || configured.toLowerCase() === 'auto' ? 'localhost' : configured
}

export async function GET(): Promise<Response> {
  return Response.json({ ok: true, version: 1, root: projectRoot(), publicHost: publicHost() })
}
