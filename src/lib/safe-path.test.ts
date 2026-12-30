import { expect, it } from 'vitest'
import { safePath } from './safe-path'

it('solo acepta rutas de la propia app', () => {
  expect(safePath('/reset-password')).toBe('/reset-password')
  expect(safePath('/dashboard?a=1')).toBe('/dashboard?a=1')
  for (const path of [null, '', '@otro.com', '.otro.com', '//otro.com', '/\\otro.com', '/\t/otro.com', 'https://otro.com']) {
    expect(safePath(path)).toBe('/dashboard')
  }
})
