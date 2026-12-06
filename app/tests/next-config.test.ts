import { describe, expect, it } from 'vitest'
import { devOriginHost } from '../next.config'

describe('devOriginHost', () => {
  it('uses the host from IRSIM_PUBLIC_HOST', () => {
    expect(devOriginHost('my-box')).toBe('my-box')
    expect(devOriginHost('http://my-box:3205')).toBe('my-box')
  })

  it('ignores empty or invalid values', () => {
    expect(devOriginHost(undefined)).toBeNull()
    expect(devOriginHost('   ')).toBeNull()
    expect(devOriginHost('http://')).toBeNull()
  })
})
