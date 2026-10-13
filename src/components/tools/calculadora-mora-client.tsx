'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Calculator, ArrowRight, TrendingUp } from 'lucide-react'
import Link from 'next/link'

export function CalculadoraMoraClient() {
  const [monto, setMonto] = useState<number | ''>(1000000)
  const [tasaMensual, setTasaMensual] = useState<number | ''>(2.5) // Tasa usura mensual usual es 2-3%
  const [diasMora, setDiasMora] = useState<number | ''>(15)

  // Cálculo (Interés Simple = Capital * Tasa * Tiempo)
  // Tasa diaria = (tasa mensual / 100) / 30
  const tasaDiariaDecimal = Number(tasaMensual) / 100 / 30
  const interesGenerado = Number(monto) * tasaDiariaDecimal * Number(diasMora)
  const montoTotal = Number(monto) + interesGenerado

  const formatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      {/* Controles */}
      <Card className="lg:col-span-2 shadow-sm border-slate-200">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center text-slate-900">
            <Calculator className="mr-2 h-6 w-6 text-blue-600" />
            Simulador de Intereses
          </CardTitle>
          <CardDescription>
            Ingresa los datos del atraso para conocer el monto exacto a cobrar según la ley (interés simple).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="monto" className="text-base font-medium">Monto original de la deuda (Capital)</Label>
            <div className="relative">
              <span className="absolute left-3 top-3 text-slate-500">$</span>
              <Input
                id="monto"
                type="number"
                value={monto}
                onChange={(e) => setMonto(e.target.value === '' ? '' : Number(e.target.value))}
                className="pl-8 text-lg h-12"
                placeholder="1000000"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="tasa" className="text-base font-medium">Tasa de interés mensual (%)</Label>
              <div className="relative">
                <span className="absolute right-3 top-3 text-slate-500">%</span>
                <Input
                  id="tasa"
                  type="number"
                  step="0.1"
                  value={tasaMensual}
                  onChange={(e) => setTasaMensual(e.target.value === '' ? '' : Number(e.target.value))}
                  className="pr-8 text-lg h-12"
                  placeholder="2.5"
                />
              </div>
              <p className="text-xs text-slate-500">*Asegúrate de no exceder la tasa de usura vigente en tu país.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="dias" className="text-base font-medium">Días exactos de atraso</Label>
              <Input
                id="dias"
                type="number"
                value={diasMora}
                onChange={(e) => setDiasMora(e.target.value === '' ? '' : Number(e.target.value))}
                className="text-lg h-12"
                placeholder="15"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resultados & Upsell */}
      <div className="space-y-6">
        <Card className="bg-blue-600 text-white shadow-xl shadow-blue-600/20 border-none">
          <CardHeader>
            <CardTitle className="text-blue-100 text-sm font-medium uppercase tracking-wider">
              Resumen a Cobrar
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <div className="text-blue-200 text-sm mb-1">Deuda Original</div>
              <div className="text-2xl font-semibold opacity-90">{formatter.format(Number(monto) || 0)}</div>
            </div>
            <div>
              <div className="text-blue-200 text-sm mb-1">Interés Generado</div>
              <div className="text-2xl font-bold flex items-center">
                <TrendingUp className="mr-2 h-5 w-5 text-blue-300" />
                {formatter.format(interesGenerado || 0)}
              </div>
            </div>
            <div className="pt-4 border-t border-blue-500/50">
              <div className="text-blue-100 text-sm mb-1">Gran Total a Cobrar</div>
              <div className="text-4xl font-extrabold">{formatter.format(montoTotal || 0)}</div>
            </div>
          </CardContent>
        </Card>

        {/* Rainmaker Upsell CTA */}
        <Card className="border-slate-200 bg-slate-50">
          <CardContent className="p-6 text-center">
            <h3 className="font-bold text-slate-900 mb-2">¿Estás haciendo esto a mano?</h3>
            <p className="text-sm text-slate-600 mb-4">
              SeguimientoPro calcula los intereses automáticamente y envía el total exacto por WhatsApp a tu cliente todos los días.
            </p>
            <Link href="/register" passHref legacyBehavior>
              <Button className="w-full bg-slate-900 hover:bg-slate-800 h-12 font-medium">
                Automatizar mis cobros
                <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
