'use client'

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { useRouter } from 'next/navigation'
import { useWatch, type Control, type FieldValues } from 'react-hook-form'
import { toast } from 'sonner'
import { Skeleton } from '@/components/ui/skeleton'
import { createDraftSync, type DraftSync, type SyncStatus } from '@/lib/draft-sync'
import { hasContent, parseDrafts, pickDraft, type Draft, type DraftValues } from '@/lib/form-draft'

function readDrafts(key: string) {
  try {
    return parseDrafts(localStorage.getItem(key) ?? '', Date.now())
  } catch {
    return []
  }
}

function writeDrafts(key: string, drafts: Draft[]) {
  try {
    if (drafts.length > 0) localStorage.setItem(key, JSON.stringify(drafts))
    else localStorage.removeItem(key)
  } catch {
    // Sin espacio o en modo privado: el formulario sigue funcionando, solo que no se conserva.
  }
}

function saveDraft(key: string, draft: Omit<Draft, 'savedAt'>): Draft {
  const saved = { ...draft, savedAt: Date.now() }
  writeDrafts(key, [saved, ...readDrafts(key).filter((d) => d.id !== draft.id)])
  return saved
}

/** Quita el borrador y devuelve cómo recuperarlo, por si no se pudo guardar. */
function takeDraft(key: string, id: string) {
  const drafts = readDrafts(key)
  const taken = drafts.find((d) => d.id === id) ?? null
  writeDrafts(key, drafts.filter((d) => d.id !== id))
  return { taken, restore: () => taken && saveDraft(key, taken) }
}

export const saleDraftKey = (businessId: string) => `venta-en-curso:${businessId}`

/** Al eliminarlo de la lista, tampoco debe reaparecer en «Nueva venta». */
export const forgetSaleDraft = (businessId: string, id: string) => void takeDraft(saleDraftKey(businessId), id)

export type DraftSession<V extends DraftValues> = {
  id: string
  draft: Draft<V> | null
  save: (draft: Omit<Draft<V>, 'id' | 'savedAt'>) => void
  /** Se llama al guardar; devuelve cómo recuperarlo si falla. */
  take: () => () => void
  /** Solo si también se guarda en la cuenta. */
  sync?: DraftSync<Draft>
}

/** Dónde quedan los borradores en la cuenta, además del navegador. */
export type DraftAccount = {
  write: (draft: Draft) => Promise<boolean>
  remove: (id: string) => Promise<boolean>
}

type BoundaryProps<V extends DraftValues> = {
  /** «la venta», «el pedido»… para el aviso. */
  label: string
  clientId?: string
  account?: DraftAccount
  /** El borrador de la cuenta que se eligió abrir. */
  opened?: Draft<V>
  children: (session: DraftSession<V>) => ReactNode
}

const noSubscription = () => () => {}

/** Retoma lo que quedó sin terminar y ofrece empezar de cero. Sin `storageKey` no guarda nada. */
export function DraftBoundary<V extends DraftValues>(props: BoundaryProps<V> & { storageKey: string | null }) {
  // El borrador en curso está en el navegador: el servidor muestra el espacio mientras tanto.
  const inBrowser = useSyncExternalStore(noSubscription, () => true, () => false)
  if (!props.storageKey) return props.children({ id: '', draft: null, save: () => {}, take: () => () => {} })
  if (!inBrowser) return <Skeleton className="h-96 w-full" />
  return <StoredDraft {...props} storageKey={props.storageKey} />
}

function StoredDraft<V extends DraftValues>({
  storageKey,
  label,
  clientId,
  account,
  opened,
  children,
}: BoundaryProps<V> & { storageKey: string }) {
  const router = useRouter()
  const start = (draft: Draft<V> | null) => ({
    id: draft?.id ?? crypto.randomUUID(),
    draft,
    sync: account && createDraftSync<Draft>(account.write),
  })
  const [{ id, draft, sync }, setCurrent] = useState(() => {
    const local = readDrafts(storageKey) as Draft<V>[]
    if (!opened) return start(pickDraft(local, clientId))
    // Este navegador puede tener cambios que no alcanzaron a subir.
    const same = local.find((d) => d.id === opened.id)
    return start(same && same.savedAt > opened.savedAt ? same : opened)
  })

  // Al salir se sube lo último sin esperar, y la pantalla siguiente se entera.
  useEffect(() => {
    if (!sync) return
    const onHide = () => {
      if (document.visibilityState === 'hidden') void sync.flush()
    }
    document.addEventListener('visibilitychange', onHide)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      if (sync.hasPending()) void sync.flush().then(() => router.refresh())
    }
  }, [sync, router])

  /** Vuelve a un formulario vacío y permite deshacerlo. */
  function restart(message: string) {
    const taken = (takeDraft(storageKey, id).taken as Draft<V> | null) ?? draft
    // Recargar no debe volver a abrir el borrador que se dejó.
    if (opened) window.history.replaceState(null, '', window.location.pathname)
    setCurrent(start(null))
    toast(message, { action: { label: 'Deshacer', onClick: () => setCurrent(start(taken)) } })
  }

  async function startAnother() {
    if (sync && !(await sync.flush())) {
      toast.error('No se pudo guardar en Borradores. Revisa tu conexión e intenta de nuevo.')
      return
    }
    restart('Quedó en Borradores')
  }

  async function discard() {
    await sync?.pause()
    if (account && !(await account.remove(id).catch(() => false))) {
      sync?.resume()
      toast.error('No se pudo eliminar el borrador. Revisa tu conexión e intenta de nuevo.')
      return
    }
    restart(account ? 'Borrador eliminado' : 'Empezaste de cero')
  }

  return (
    <>
      {draft && (
        <p className="mb-6 flex flex-wrap gap-x-4 gap-y-1 rounded-xl bg-slate-100 p-3 text-sm" id="draft-notice" role="status">
          <span>Retomaste {label} que tenías sin terminar.</span>
          {account && (
            <button type="button" className="text-primary" onClick={startAnother}>
              Guardarla y empezar otra
            </button>
          )}
          <button type="button" className="text-primary" onClick={discard}>
            {account ? 'Eliminar borrador' : 'Empezar de cero'}
          </button>
        </p>
      )}
      <div key={id}>
        {children({
          id,
          draft,
          sync,
          save: (next) => {
            const saved = saveDraft(storageKey, { ...next, id })
            if (hasContent(saved.values)) sync?.push(saved)
          },
          take: () => takeDraft(storageKey, id).restore,
        })}
      </div>
    </>
  )
}

const STATUS_TEXT: Record<SyncStatus, string> = {
  idle: '',
  saving: 'Guardando borrador…',
  saved: 'Guardado en Borradores',
  failed: 'Sin conexión: guardado solo en este navegador',
}

export function DraftStatus({ sync }: { sync?: DraftSync<Draft> }) {
  const status = useSyncExternalStore(sync?.subscribe ?? noSubscription, () => sync?.getStatus() ?? 'idle', () => 'idle' as const)
  return (
    <span className="text-xs text-[var(--text-secondary)]" id="draft-status" role="status">
      {STATUS_TEXT[status]}
    </span>
  )
}

export function RemovedNotice({ count }: { count: number }) {
  if (count === 0) return null
  return (
    <p className="rounded-xl bg-[var(--warning-soft)] p-3 text-sm" role="status">
      {count === 1 ? 'Quitamos 1 producto que ya no está' : `Quitamos ${count} productos que ya no están`} entre tus productos activos.
    </p>
  )
}

/** Guarda el formulario en cada cambio. Va aparte para no volver a dibujarlo todo al escribir. */
export function DraftSaver<V extends DraftValues & FieldValues>({
  control,
  session,
  today,
  autoDiscount,
  discountPercent,
  cart,
  total,
  attempt,
}: {
  control: Control<V>
  session: DraftSession<V>
} & Pick<Draft<V>, 'today' | 'autoDiscount' | 'discountPercent' | 'cart' | 'total' | 'attempt'>) {
  const values = useWatch({ control }) as V
  const current = JSON.stringify([values, autoDiscount, discountPercent, attempt])
  // Abrir el formulario sin tocar nada no deja un borrador; retomarlo o traer productos del catálogo, sí.
  const saved = useRef(cart || session.draft ? '' : current)

  useEffect(() => {
    if (saved.current === current) return
    saved.current = current
    session.save({ values, today, autoDiscount, discountPercent, cart, total, attempt })
  })

  return null
}
