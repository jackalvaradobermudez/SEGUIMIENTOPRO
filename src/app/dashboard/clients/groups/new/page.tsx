import { GroupForm } from '@/components/forms/group-form'
import type { Metadata } from 'next'
import { BackNav } from '@/components/layout/back-nav'

export const metadata: Metadata = {
  title: 'Nuevo grupo — SeguimientoPro',
}

export default function NewGroupPage() {
  return (
    <div className="dashboard-page animate-fade-in">
      <BackNav href="/dashboard/clients/groups" label="Grupos de clientes" confirmLeave />
      <div className="page-header">
        <div>
          <h1 className="page-title">Nuevo grupo</h1>
          <p className="page-subtitle">
            Define el descuento, plazo de pago y valor de envío del grupo
          </p>
        </div>
      </div>

      <div className="max-w-xl">
        <GroupForm />
      </div>
    </div>
  )
}
