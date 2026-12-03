import { execFileSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { delimiter, join } from 'node:path'

const LOOPBACK = new Set(['', '127.0.0.1', 'localhost', '::1', '[::1]'])
const AUTO = 'auto'

export const isLoopbackHost = (host) => LOOPBACK.has(String(host ?? '').trim().toLowerCase())

const sshServerHost = (env) => {
  const parts = (env.SSH_CONNECTION ?? '').trim().split(/\s+/)
  return parts.length === 4 ? parts[2].trim() : ''
}

const onPath = (name, path) => {
  for (const dir of String(path ?? '').split(delimiter)) {
    if (!dir) continue
    const candidate = join(dir, name)
    if (existsSync(candidate)) return candidate
  }
  return ''
}

const tailscaleHost = (env) => {
  const executable = onPath('tailscale', env.PATH ?? process.env.PATH)
  if (!executable) return ''
  try {
    const out = execFileSync(executable, ['status', '--json'], {
      encoding: 'utf8',
      timeout: 2000,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    const name = JSON.parse(out)?.Self?.DNSName
    return typeof name === 'string' ? name.trim().replace(/\.$/, '') : ''
  } catch {
    return ''
  }
}

export const detectPublicHost = (env = process.env) => sshServerHost(env) || tailscaleHost(env)

export const resolvePublicHost = (env = process.env, bindHost = '') => {
  const configured = (env.IRSIM_PUBLIC_HOST ?? '').trim()
  if (!configured) return 'localhost'
  if (configured.toLowerCase() !== AUTO) return configured
  if (isLoopbackHost(bindHost)) return 'localhost'
  return detectPublicHost(env) || 'localhost'
}
