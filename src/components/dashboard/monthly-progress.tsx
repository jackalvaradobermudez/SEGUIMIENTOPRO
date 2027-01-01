'use client'

import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { formatCurrency } from '@/lib/utils'
import { Pencil } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { QuickGoalModal } from '@/components/dashboard/quick-goal-modal'

interface GoalData {
  salesTarget: number
  collectionTarget: number
  currentSales: number
  currentCollected: number
}

export function MonthlyProgress({ data: initialData, currency }: { data: GoalData | null; currency: string }) {
  const [data, setData] = useState<GoalData | null>(initialData)
  const [isModalOpen, setIsModalOpen] = useState(false)

  // Si no hay meta configurada inicialmente, de todas formas permitimos configurar
  const currentSalesTarget = data?.salesTarget ?? 0
  const currentCollectionTarget = data?.collectionTarget ?? 0
  const currentSales = data?.currentSales ?? 0
  const currentCollected = data?.currentCollected ?? 0

  const salesPct = currentSalesTarget > 0 ? Math.min(Math.round((currentSales / currentSalesTarget) * 100), 100) : 0
  const collectionPct = currentCollectionTarget > 0 ? Math.min(Math.round((currentCollected / currentCollectionTarget) * 100), 100) : 0

  const hasGoals = currentSalesTarget > 0 || currentCollectionTarget > 0

  function handleSaveGoal(newSales: number, newCollection: number) {
    setData({
      salesTarget: newSales,
      collectionTarget: newCollection,
      currentSales,
      currentCollected,
    })
  }

  return (
    <Card>
      <CardHeader className="flex! flex-row items-center justify-between pb-3.5">
        <CardTitle>Tus metas del mes</CardTitle>
        {hasGoals && (
          <Button variant="ghost" size="icon" onClick={() => setIsModalOpen(true)} aria-label="Cambiar las metas" className="-my-2.5 -mr-2.5">
            <Pencil />
          </Button>
        )}
      </CardHeader>
      
      <CardContent className="flex flex-col gap-4">
        {!hasGoals ? (
          <div>
            <p className="text-[15px] text-[var(--text-secondary)]">Ponte una meta y mira aquí cuánto te falta.</p>
            <Button variant="outline" onClick={() => setIsModalOpen(true)} className="mt-3" id="set-goals">
              Poner mis metas
            </Button>
          </div>
        ) : (
          <>
            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-[15px]">
                <span className="text-[var(--text-secondary)]">Ventas</span>
                <span className="font-bold text-[var(--text-primary)]">
                  {formatCurrency(currentSales, currency)} / {formatCurrency(currentSalesTarget, currency)}
                </span>
              </div>
              <Progress value={salesPct} className="h-2" />
              <div className="mt-1 flex items-center justify-between text-sm text-[var(--text-secondary)]">
                <span>{salesPct}%</span>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3 text-[15px]">
                <span className="text-[var(--text-secondary)]">Cobros</span>
                <span className="font-bold text-[var(--text-primary)]">
                  {formatCurrency(currentCollected, currency)} / {formatCurrency(currentCollectionTarget, currency)}
                </span>
              </div>
              <Progress value={collectionPct} className="h-2" />
              <div className="mt-1 flex items-center justify-between text-sm text-[var(--text-secondary)]">
                <span>{collectionPct}%</span>
              </div>
            </div>
          </>
        )}
      </CardContent>

      <QuickGoalModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        currentSalesTarget={currentSalesTarget}
        currentCollectionTarget={currentCollectionTarget}
        onSave={handleSaveGoal}
      />
    </Card>
  )
}
