import { describe, expect, it } from 'vitest'
import { detectPublicHost, isLoopbackHost, resolvePublicHost } from '../../bin/lib/public-host.mjs'

const noTailscale = { PATH: '' }

describe('resolvePublicHost', () => {
  it('defaults to localhost when the variable is unset or blank', () => {
    expect(resolvePublicHost({}, '0.0.0.0')).toBe('localhost')
    expect(resolvePublicHost({ IRSIM_PUBLIC_HOST: '  ' }, '0.0.0.0')).toBe('localhost')
  })

  it('uses a configured host as written, even on a loopback bind', () => {
    expect(resolvePublicHost({ IRSIM_PUBLIC_HOST: 'my-box' }, '127.0.0.1')).toBe('my-box')
    expect(resolvePublicHost({ IRSIM_PUBLIC_HOST: ' my-box ' }, '')).toBe('my-box')
  })

  it('keeps localhost on a loopback bind when the value is auto', () => {
    for (const bind of ['127.0.0.1', 'localhost', '::1', '[::1]', '']) {
      expect(resolvePublicHost({ IRSIM_PUBLIC_HOST: 'auto', SSH_CONNECTION: '1 2 my-box 22' }, bind)).toBe(
        'localhost',
      )
    }
  })

  it('detects the server address of an ssh connection when the value is auto', () => {
    const env = { ...noTailscale, IRSIM_PUBLIC_HOST: 'auto', SSH_CONNECTION: '203.0.113.7 51234 my-box 22' }
    expect(resolvePublicHost(env, '0.0.0.0')).toBe('my-box')
  })

  it('falls back to localhost when auto finds nothing', () => {
    const env = { ...noTailscale, IRSIM_PUBLIC_HOST: 'AUTO', SSH_CONNECTION: 'broken' }
    expect(resolvePublicHost(env, '0.0.0.0')).toBe('localhost')
  })
})

describe('detectPublicHost', () => {
  it('reads the server address from SSH_CONNECTION', () => {
    expect(detectPublicHost({ SSH_CONNECTION: '203.0.113.7 51234 my-box 22', ...noTailscale })).toBe('my-box')
  })

  it('returns an empty string without ssh or tailscale', () => {
    expect(detectPublicHost({ ...noTailscale })).toBe('')
  })
})

describe('isLoopbackHost', () => {
  it('treats unknown and loopback binds alike', () => {
    for (const host of ['', '  ', '127.0.0.1', 'localhost', 'LOCALHOST', '::1', '[::1]']) {
      expect(isLoopbackHost(host)).toBe(true)
    }
    for (const host of ['0.0.0.0', '::', 'my-box']) expect(isLoopbackHost(host)).toBe(false)
  })
})
