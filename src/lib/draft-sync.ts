export type SyncStatus = 'idle' | 'saving' | 'saved' | 'failed'

/**
 * Lleva un borrador a la cuenta poco después de cada cambio, de a uno por vez y siempre el último.
 * `write` responde si se guardó.
 */
export function createDraftSync<T>(write: (value: T) => Promise<boolean>, delay = 1200) {
  let latest: { value: T } | null = null
  let dirty = false
  let paused = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let running: Promise<unknown> = Promise.resolve()
  let status: SyncStatus = 'idle'
  const listeners = new Set<() => void>()

  function setStatus(next: SyncStatus) {
    status = next
    listeners.forEach((notify) => notify())
  }

  /** Guarda ya lo pendiente. Responde si la cuenta tiene la última versión. */
  async function flush() {
    clearTimeout(timer)
    if (dirty && !paused && latest) {
      const { value } = latest
      dirty = false
      running = running
        .then(() => write(value))
        .catch(() => false)
        .then((ok) => {
          if (!ok) dirty = true
          if (!ok || !dirty) setStatus(ok ? 'saved' : 'failed')
        })
    }
    await running
    return !dirty
  }

  return {
    push(value: T) {
      latest = { value }
      dirty = true
      if (paused) return
      setStatus('saving')
      clearTimeout(timer)
      timer = setTimeout(flush, delay)
    },
    flush,
    hasPending: () => dirty && !paused,
    /** Deja de guardar y espera lo que vaya en camino, para que no reaparezca un borrador ya usado. */
    async pause() {
      paused = true
      clearTimeout(timer)
      await running
    },
    resume() {
      paused = false
      if (latest) {
        dirty = true
        void flush()
      }
    },
    getStatus: () => status,
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => {
        listeners.delete(notify)
      }
    },
  }
}

export type DraftSync<T> = ReturnType<typeof createDraftSync<T>>
