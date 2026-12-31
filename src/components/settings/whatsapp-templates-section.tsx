'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Bell, Calendar, AlertTriangle, ThumbsUp, FileText, Edit, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { WhatsAppTemplateForm } from '@/components/forms/whatsapp-template-form'
import { getWhatsAppTemplates, resetWhatsAppTemplate } from '@/app/dashboard/settings/template-actions'
import { DEFAULT_TEMPLATE_MESSAGES } from '@/lib/constants'

const TYPE_ICONS: Record<string, typeof Bell> = {
  reminder_soft: Bell,
  reminder_due_day: Calendar,
  reminder_overdue: AlertTriangle,
  payment_thanks: ThumbsUp,
  account_statement: FileText,
}

interface Template {
  id: string
  template_type: string
  name: string
  message_body: string
  is_default: boolean
  is_active: boolean
}

export function WhatsAppTemplatesSection() {
  const [templates, setTemplates] = useState<Template[]>([])
  const [loading, setLoading] = useState(true)
  const [editingTemplate, setEditingTemplate] = useState<Template | null>(null)
  const [resettingId, setResettingId] = useState<string | null>(null)

  useEffect(() => {
    loadTemplates()
  }, [])

  async function loadTemplates() {
    setLoading(true)
    const result = await getWhatsAppTemplates()
    if (result?.error) {
      toast.error(result.error)
    } else if (result?.data) {
      setTemplates((result.data as unknown as Template[]) ?? [])
    }
    setLoading(false)
  }

  async function handleReset(template: Template) {
    setResettingId(template.id)
    const result = await resetWhatsAppTemplate(template.id, template.template_type)
    if (result?.error) {
      toast.error(typeof result.error === 'string' ? result.error : 'Error al restaurar.')
    } else {
      toast.success('Volvió el mensaje original')
      loadTemplates()
    }
    setResettingId(null)
  }

  const isModified = (t: Template) =>
    t.message_body !== (DEFAULT_TEMPLATE_MESSAGES[t.template_type] ?? '')

  return (
    <>
      <Card id="whatsapp-templates">
        <CardHeader>
          <CardTitle>Tus mensajes de WhatsApp</CardTitle>
          <CardDescription>Escríbelos como hablas tú: son los que salen al tocar «WhatsApp».</CardDescription>
        </CardHeader>
        <CardContent>
          {loading || templates.length === 0 ? (
            <p className="text-[15px] text-[var(--text-secondary)]">
              {loading ? 'Cargando tus mensajes…' : 'No pudimos cargar tus mensajes. Intenta de nuevo en unos minutos.'}
            </p>
          ) : (
            <ul className="divide-y divide-[var(--border)]">
              {templates.map((template) => {
                const Icon = TYPE_ICONS[template.template_type] ?? Bell
                const modified = isModified(template)
                return (
                  <li key={template.id} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--brand-soft)] text-[var(--brand-600)]">
                        <Icon size={20} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-base font-semibold">{template.name}</p>
                        <p className="line-clamp-2 text-sm text-[var(--text-secondary)]">{template.message_body}</p>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2 pl-14 sm:pl-0">
                      <Button variant="outline" onClick={() => setEditingTemplate(template)} aria-label={`Editar ${template.name}`}>
                        <Edit /> Editar
                      </Button>
                      {modified && (
                        <Button
                          variant="ghost"
                          onClick={() => handleReset(template)}
                          disabled={resettingId === template.id}
                          aria-label={`Volver al mensaje original de ${template.name}`}
                        >
                          <RotateCcw /> Original
                        </Button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editingTemplate} onOpenChange={(open) => !open && setEditingTemplate(null)}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Editar mensaje</DialogTitle>
            <DialogDescription>Así les llegará a tus clientes.</DialogDescription>
          </DialogHeader>
          {editingTemplate && (
            <WhatsAppTemplateForm
              templateId={editingTemplate.id}
              name={editingTemplate.name}
              messageBody={editingTemplate.message_body}
              onSuccess={() => {
                setEditingTemplate(null)
                loadTemplates()
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
