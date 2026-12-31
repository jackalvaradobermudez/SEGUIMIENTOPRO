'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { ShieldCheck, Target, TrendingUp, Key } from 'lucide-react'

export default function LoginPage() {
  const router = useRouter()
  const supabase = createClient()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)

    const { error } = await supabase.auth.signInWithPassword({ email, password })

    if (error) {
      setError(error.message === 'Invalid login credentials'
        ? 'Email o contraseña incorrectos'
        : error.message
      )
      setLoading(false)
      return
    }

    // Solo vuelve a una invitación de unidad: cualquier otro destino se ignora.
    const next = new URLSearchParams(window.location.search).get('next') ?? ''
    router.push(/^\/unidad\/[0-9a-f-]{36}$/.test(next) ? next : '/dashboard')
    router.refresh()
  }

  return (
    <div className="min-h-screen w-full flex bg-white overflow-hidden">
      
      {/* Columna Izquierda: Formulario (Minimalista) */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-8 sm:p-12 lg:p-16 relative">
        <Link href="/" className="absolute top-8 left-8 sm:top-10 sm:left-10 flex items-center gap-2 group">
          <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 bg-blue-600 rounded-full group-hover:scale-105 transition-transform">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M8.5 12L11 14.5L16 9" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </div>
          <span className="font-display text-xl font-bold text-slate-900 tracking-tight">Seguimiento<span className="text-blue-600">Pro</span></span>
        </Link>

        <div className="w-full max-w-md mt-12 lg:mt-0 animate-fade-in">
          <div className="mb-10">
            <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-3">
              Bienvenido de vuelta
            </h1>
            <p className="text-slate-500 text-lg">
              Ingresa tus credenciales para acceder a tu panel de control.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6" id="login-form">
            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-700 font-semibold">Correo Electrónico</Label>
              <Input
                id="email"
                type="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={loading}
                className="h-12 border-slate-300 focus-visible:ring-blue-600 text-base rounded-xl bg-white"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="password" className="text-slate-700 font-semibold">Contraseña</Label>
                <Link href="/forgot-password" id="go-to-forgot-password" className="text-sm font-semibold text-blue-600 hover:text-blue-700 hover:underline transition-colors">
                  ¿Olvidaste tu contraseña?
                </Link>
              </div>
              <Input
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                disabled={loading}
                className="h-12 border-slate-300 focus-visible:ring-blue-600 text-base rounded-xl bg-white"
              />
            </div>

            {error && (
              <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl text-sm font-medium animate-in slide-in-from-top-1">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              id="login-submit"
              disabled={loading}
              className="h-14 mt-4 w-full rounded-full text-base font-medium bg-slate-900 hover:bg-slate-800 text-white transition-all shadow-lg shadow-slate-900/20 disabled:opacity-70 flex items-center justify-center"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Iniciando sesión...
                </div>
              ) : 'Ingresar'}
            </button>
          </form>

          <p className="mt-8 text-center text-slate-500 font-medium">
            ¿No tienes cuenta?{' '}
            <Link href="/register" id="go-to-register" className="text-blue-600 font-bold hover:text-blue-700 hover:underline transition-colors">
              Crear cuenta gratis
            </Link>
          </p>
        </div>
      </div>

      {/* Columna Derecha: Value Prop (Quiet Luxury) */}
      <div className="hidden lg:flex w-1/2 bg-slate-950 text-white relative items-center justify-center p-16">
        <div className="absolute inset-0 bg-blue-600/5 pattern-grid-lg" />
        <div className="absolute inset-0 bg-gradient-to-tr from-blue-500/10 via-transparent to-slate-800/20" />
        
        <div className="relative z-10 max-w-lg">
          <div className="mb-10">
            <h2 className="text-4xl font-extrabold tracking-tight mb-4 leading-tight">
              Tus finanzas. <br/>
              <span className="text-blue-400">Totalmente bajo control.</span>
            </h2>
            <p className="text-lg text-slate-400">
              Bienvenido a la plataforma donde tu liquidez y tus cuentas por cobrar son lo primero.
            </p>
          </div>

          <div className="space-y-8">
            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-blue-500/10 flex items-center justify-center shrink-0 border border-blue-500/20">
                <Target className="h-6 w-6 text-blue-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 mb-1">Cero Cartera Olvidada</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Cada deuda registrada es una deuda monitoreada. No vuelvas a perder dinero por olvidar un cobro.</p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-green-500/10 flex items-center justify-center shrink-0 border border-green-500/20">
                <TrendingUp className="h-6 w-6 text-green-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 mb-1">Crecimiento Constante</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Conoce el estado exacto de tu negocio. Flujo de caja, ventas diarias y proyecciones de ingresos reales.</p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-slate-500/10 flex items-center justify-center shrink-0 border border-slate-500/20">
                <Key className="h-6 w-6 text-slate-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 mb-1">Seguridad Bancaria</h3>
                <p className="text-slate-400 text-sm leading-relaxed">La información de tus clientes y finanzas está protegida con encriptación de nivel empresarial.</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
