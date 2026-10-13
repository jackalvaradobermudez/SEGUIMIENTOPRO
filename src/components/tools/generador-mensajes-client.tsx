'use client'

import { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { MessageSquare, ArrowRight, Copy, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'

export function GeneradorMensajesClient() {
  const [nombre, setNombre] = useState('Juan')
  const [monto, setMonto] = useState<number | ''>(50000)
  const [dias, setDias] = useState<number | ''>(5)
  const [tono, setTono] = useState<'amable' | 'firme' | 'urgente'>('amable')
  const [copiado, setCopiado] = useState(false)

  const formatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
  })

  const formatMonto = formatter.format(Number(monto) || 0)
  const d = Number(dias) || 0
  const n = nombre || '[Nombre]'

  let mensajeGenerado = ''
  if (tono === 'amable') {
    if (d <= 0) {
      mensajeGenerado = `Hola ${n}, ¡espero que estés muy bien! 🌟 Te escribo para recordarte que mañana vence el plazo de tu saldo por ${formatMonto}. Si ya realizaste el pago, por favor ignora este mensaje. ¡Un abrazo!`
    } else if (d <= 15) {
      mensajeGenerado = `Hola ${n}, ¿cómo va todo? Quería recordarte que tenemos un saldo pendiente de ${formatMonto} desde hace ${d} días. ¿Me confirmas qué día de esta semana te queda fácil realizar el abono? Quedo muy pendiente, ¡gracias! 🙌`
    } else {
      mensajeGenerado = `Hola ${n}, espero estés muy bien. Te escribo porque ya han pasado ${d} días desde la fecha de vencimiento de tu factura por ${formatMonto}. Entiendo que a veces se nos pasa, ¿podemos revisar cómo organizar el pago esta semana? Un saludo.`
    }
  } else if (tono === 'firme') {
    if (d <= 0) {
      mensajeGenerado = `Hola ${n}. Este es un recordatorio automático: el día de hoy vence el pago de tu factura por un valor de ${formatMonto}. Quedamos atentos al comprobante de transferencia. Feliz día.`
    } else if (d <= 15) {
      mensajeGenerado = `Hola ${n}. Nos comunicamos para informarte que el saldo de ${formatMonto} presenta un retraso de ${d} días. Agradecemos que nos indiques la fecha exacta en la que se realizará el pago para actualizar tu estado de cuenta. Saludos.`
    } else {
      mensajeGenerado = `Hola ${n}. Tu factura por ${formatMonto} presenta una mora considerable de ${d} días. Necesitamos regularizar este saldo esta misma semana para evitar la suspensión del servicio o bloqueos en futuros créditos. Quedamos a la espera de tu respuesta hoy mismo.`
    }
  } else if (tono === 'urgente') {
    mensajeGenerado = `Estimado/a ${n}. Este es el TERCER AVISO. Tu deuda por ${formatMonto} tiene un retraso crítico de ${d} días. Si el pago no se regulariza en las próximas 48 horas, nos veremos obligados a iniciar cobro pre-jurídico y reportar a las centrales de riesgo. Por favor, comunícate de inmediato con nosotros.`
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(mensajeGenerado)
    setCopiado(true)
    setTimeout(() => setCopiado(false), 2000)
  }

  const handleWhatsApp = () => {
    const url = `https://wa.me/?text=${encodeURIComponent(mensajeGenerado)}`
    window.open(url, '_blank')
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
      {/* Controles */}
      <Card className="shadow-sm border-slate-200">
        <CardHeader>
          <CardTitle className="text-2xl flex items-center text-slate-900">
            <MessageSquare className="mr-2 h-6 w-6 text-blue-600" />
            Configura el Mensaje
          </CardTitle>
          <CardDescription>
            Ajusta las variables y el tono que quieres usar con tu cliente.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre del cliente</Label>
              <Input
                id="nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Juan"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="monto">Monto a cobrar</Label>
              <Input
                id="monto"
                type="number"
                value={monto}
                onChange={(e) => setMonto(e.target.value === '' ? '' : Number(e.target.value))}
                placeholder="50000"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="dias">Días de retraso (0 si vence hoy)</Label>
            <Input
              id="dias"
              type="number"
              value={dias}
              onChange={(e) => setDias(e.target.value === '' ? '' : Number(e.target.value))}
              placeholder="5"
            />
          </div>

          <div className="space-y-3 pt-2">
            <Label>Tono del Mensaje</Label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setTono('amable')}
                className={`py-2 px-3 rounded-md text-sm font-medium border transition-colors ${
                  tono === 'amable' 
                    ? 'bg-blue-50 border-blue-600 text-blue-700' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Amigable
              </button>
              <button
                type="button"
                onClick={() => setTono('firme')}
                className={`py-2 px-3 rounded-md text-sm font-medium border transition-colors ${
                  tono === 'firme' 
                    ? 'bg-slate-100 border-slate-900 text-slate-900' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Firme
              </button>
              <button
                type="button"
                onClick={() => setTono('urgente')}
                className={`py-2 px-3 rounded-md text-sm font-medium border transition-colors ${
                  tono === 'urgente' 
                    ? 'bg-red-50 border-red-600 text-red-700' 
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Último Aviso
              </button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Resultado */}
      <div className="space-y-6">
        <Card className="h-full border-blue-100 bg-slate-50 shadow-sm flex flex-col">
          <CardHeader>
            <CardTitle className="text-sm font-medium text-slate-500 uppercase tracking-wider">
              Vista Previa (Listo para enviar)
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <div className="bg-white p-5 rounded-2xl rounded-tr-sm border border-slate-200 text-slate-800 text-lg leading-relaxed shadow-sm relative mb-6">
              {mensajeGenerado}
            </div>
            
            <div className="mt-auto grid grid-cols-2 gap-4">
              <Button 
                variant="outline" 
                className="h-12 border-slate-300 text-slate-700 font-medium"
                onClick={handleCopy}
              >
                {copiado ? (
                  <>
                    <CheckCircle2 className="mr-2 h-4 w-4 text-green-600" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="mr-2 h-4 w-4" />
                    Copiar
                  </>
                )}
              </Button>
              <Button 
                className="h-12 bg-[#25D366] hover:bg-[#1DA851] text-white font-medium shadow-md shadow-[#25D366]/20"
                onClick={handleWhatsApp}
              >
                Enviar a WhatsApp
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
      
      {/* Upsell Rainmaker - Ocupa ancho completo abajo */}
      <div className="lg:col-span-2 mt-4">
        <Card className="bg-slate-900 border-none overflow-hidden relative">
          <div className="absolute inset-0 bg-blue-600/10 pattern-dots" />
          <CardContent className="p-8 sm:p-10 relative z-10 text-center sm:text-left flex flex-col sm:flex-row items-center justify-between gap-6">
            <div className="max-w-xl">
              <h3 className="text-2xl font-bold text-white mb-2">No tienes que copiar y pegar todo el día.</h3>
              <p className="text-slate-300 text-sm">
                Con SeguimientoPro, estos mensajes se envían de forma masiva o automática a tus clientes justo a tiempo. Recupera tu cartera sin invertir horas chateando.
              </p>
            </div>
            <Link href="/register" passHref legacyBehavior>
              <Button className="shrink-0 rounded-full h-14 px-8 text-base bg-blue-600 hover:bg-blue-500 text-white font-medium border-0 shadow-lg shadow-blue-500/30">
                Prueba el envío automático
                <ArrowRight className="ml-2 h-5 w-5" />
              </Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
