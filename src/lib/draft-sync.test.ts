import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createDraftSync } from './draft-sync'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('createDraftSync', () => {
  it('guarda solo la última versión tras una pausa al escribir', async () => {
    const write = vi.fn(async () => true)
    const sync = createDraftSync(write, 1000)
    sync.push('a')
    sync.push('ab')
    expect(write).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1000)
    expect(write.mock.calls).toEqual([['ab']])
    expect(sync.getStatus()).toBe('saved')
  })

  it('en pausa no guarda nada y al reanudar guarda lo último', async () => {
    const write = vi.fn(async () => true)
    const sync = createDraftSync(write, 1000)
    sync.push('a')
    await sync.pause()
    sync.push('b')
    await vi.advanceTimersByTimeAsync(5000)
    await sync.flush()
    expect(write).not.toHaveBeenCalled()
    sync.resume()
    expect(await sync.flush()).toBe(true)
    expect(write.mock.calls).toEqual([['b']])
  })

  it('si falla lo dice, y el siguiente intento lo vuelve a guardar', async () => {
    let online = false
    const sync = createDraftSync(async () => {
      if (!online) throw new Error('sin conexión')
      return true
    }, 1000)
    sync.push('a')
    expect(await sync.flush()).toBe(false)
    expect(sync.getStatus()).toBe('failed')
    online = true
    expect(await sync.flush()).toBe(true)
    expect(sync.getStatus()).toBe('saved')
  })

  it('un cambio mientras guarda no se da por guardado', async () => {
    let finish = () => {}
    const write = vi.fn(() => new Promise<boolean>((resolve) => (finish = () => resolve(true))))
    const sync = createDraftSync<string>(write, 1000)
    sync.push('a')
    const first = sync.flush()
    await Promise.resolve()
    sync.push('b')
    finish()
    expect(await first).toBe(false)
    expect(sync.getStatus()).toBe('saving')
  })
})
