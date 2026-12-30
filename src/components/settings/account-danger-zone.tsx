'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Download, Trash2 } from 'lucide-react'
import { deleteAccountAction } from '@/app/dashboard/settings/account-actions'
import { createClient } from '@/lib/supabase/client'

export function AccountDangerZone() {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    const typed = window.prompt('Para eliminar tu cuenta y todos tus datos, escribe: ELIMINAR')
    if (typed !== 'ELIMINAR') {
      toast.info('Eliminación cancelada')
      return
    }
    setDeleting(true)
    const result = await deleteAccountAction()
    if (result?.error) {
      toast.error(result.error)
      setDeleting(false)
      return
    }
    toast.success('Tu cuenta fue eliminada')
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/')
    router.refresh()
  }

  return (
    <div className="flex flex-col gap-4 border-t pt-6">
      <p className="text-sm font-semibold text-[var(--text-primary)]">Tus datos</p>
      <p className="text-sm text-[var(--text-secondary)]">
        Descarga una copia de los datos de tu negocio, o elimina tu cuenta de forma permanente. La copia no trae las fotos ni los archivos que subiste a Documentos.
      </p>
      <div className="flex flex-wrap gap-2">
        <a href="/api/export-data" className="quick-link cursor-pointer">
          <Download size={16} />
          Descargar mis datos
        </a>
        <button
          type="button"
          onClick={handleDelete}
          disabled={deleting}
          className="quick-link cursor-pointer !border-red-200 !text-[var(--danger-500)] hover:!bg-red-50"
        >
          <Trash2 size={16} />
          {deleting ? 'Eliminando…' : 'Eliminar mi cuenta'}
        </button>
      </div>
    </div>
  )
}
