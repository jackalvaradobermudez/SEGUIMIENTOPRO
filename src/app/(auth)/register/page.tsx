'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/client'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { trackEvent } from '@/lib/analytics/gtag'
import { emailAlreadyExists } from './actions'
import { CompanyFields, EMPTY_COMPANY, type CompanyValues } from './company-fields'
import { CheckCircle2, ShieldCheck, Zap, MessageSquare } from 'lucide-react'

export default function RegisterPage() {
  const router = useRouter()
  const supabase = createClient()

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    businessName: '',
  })
  const [company, setCompany] = useState<CompanyValues>(EMPTY_COMPANY)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [successTitle, setSuccessTitle] = useState('¡Bienvenido a bordo!')
  const [successMessage, setSuccessMessage] = useState(
    'Revisa tu email para confirmar tu cuenta. Si ya lo hiciste, ingresa para configurar tu negocio.',
  )

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setFormData(prev => ({ ...prev, [e.target.name]: e.target.value }))
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault()
    setError(null)

    if (formData.password !== formData.confirmPassword) {
      setError('Las contraseñas no coinciden')
      return
    }

    if (formData.password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres')
      return
    }

    setLoading(true)

    // Si el email ya existe, no creamos una cuenta nueva: avisamos y enviamos
    // un enlace para restablecer la contraseña.
    const alreadyExists = await emailAlreadyExists(formData.email)
    if (alreadyExists) {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(formData.email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      })
      setLoading(false)
      if (resetError) {
        setError('Este email ya está registrado, pero no pudimos enviar el enlace. Usa "¿Olvidaste tu contraseña?" para restablecerla.')
        return
      }
      setSuccessTitle('Este email ya está registrado')
      setSuccessMessage('Te enviamos un enlace para restablecer tu contraseña. Revisa tu correo e ingresa de nuevo.')
      setSuccess(true)
      return
    }

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: formData.email,
      password: formData.password,
      options: {
        data: { business_name: formData.businessName, ...(company.company && company) }
      }
    })

    if (signUpError) {
      console.error('[register] signUp error:', {
        message: signUpError.message,
        status: (signUpError as { status?: number }).status,
        code: (signUpError as { code?: string }).code,
        name: signUpError.name,
        full: signUpError,
      })
      let rawMessage = signUpError.message;
      if (!rawMessage) {
        const strError = JSON.stringify(signUpError);
        rawMessage = (strError === '{}' || strError === '""') ? 'Ocurrió un error al crear la cuenta. Intenta de nuevo.' : strError;
      }
      
      setError(rawMessage === 'User already registered'
        ? 'Este email ya está registrado'
        : rawMessage
      )
      setLoading(false)
      return
    }

    // El negocio se crea automáticamente por el trigger `on_auth_user_created`
    // (migración 010), usando `business_name` del metadata. Ya no se inserta
    // aquí para evitar negocios duplicados.

    trackEvent('sign_up', { method: 'email' })

    setSuccessTitle('¡Bienvenido a bordo!')
    setSuccessMessage('Revisa tu email para confirmar tu cuenta. Si ya lo hiciste, ingresa para configurar tu negocio.')
    setSuccess(true)
    setLoading(false)

    if (data.session) {
      router.push('/dashboard')
      router.refresh()
    }
  }

  if (success && !loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-white">
        <div className="w-full max-w-md text-center animate-fade-in">
          <div className="w-20 h-20 bg-green-50 rounded-full flex items-center justify-center text-green-600 mx-auto mb-6">
            <CheckCircle2 className="w-10 h-10" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">{successTitle}</h1>
          <p className="mt-4 text-slate-600 text-lg">
            {successMessage}
          </p>
          <Link href="/login" id="go-to-login" className="block mt-8">
            <button className="h-14 rounded-full w-full text-base font-medium bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/20">
              Ir al panel de control
            </button>
          </Link>
        </div>
      </div>
    )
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
              Crea tu cuenta gratis
            </h1>
            <p className="text-slate-500 text-lg">
              30 días de PRO gratis para ordenar tu cartera. Sin tarjeta de crédito.
            </p>
          </div>

          <form onSubmit={handleRegister} className="space-y-5" id="register-form">
            <div className="space-y-2">
              <Label htmlFor="businessName" className="text-slate-700 font-semibold">Nombre del negocio</Label>
              <Input
                id="businessName"
                name="businessName"
                type="text"
                placeholder="Ej: Ferretería El Maestro"
                value={formData.businessName}
                onChange={handleChange}
                required
                disabled={loading}
                className="h-12 border-slate-300 focus-visible:ring-blue-600 text-base rounded-xl bg-white"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email" className="text-slate-700 font-semibold">Correo Electrónico</Label>
              <Input
                id="email"
                name="email"
                type="email"
                placeholder="tu@email.com"
                value={formData.email}
                onChange={handleChange}
                required
                autoComplete="email"
                disabled={loading}
                className="h-12 border-slate-300 focus-visible:ring-blue-600 text-base rounded-xl bg-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="space-y-2">
                <Label htmlFor="password" className="text-slate-700 font-semibold">Contraseña</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Mínimo 8 caract."
                  value={formData.password}
                  onChange={handleChange}
                  required
                  autoComplete="new-password"
                  disabled={loading}
                  className="h-12 border-slate-300 focus-visible:ring-blue-600 text-base rounded-xl bg-white"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="confirmPassword" className="text-slate-700 font-semibold">Confirmar</Label>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  placeholder="Repetir..."
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  required
                  disabled={loading}
                  className="h-12 border-slate-300 focus-visible:ring-blue-600 text-base rounded-xl bg-white"
                />
              </div>
            </div>

            <CompanyFields values={company} onChange={setCompany} disabled={loading} />

            {error && (
              <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-100 text-red-600 rounded-xl text-sm font-medium animate-in slide-in-from-top-1">
                <ShieldCheck className="h-5 w-5 shrink-0" />
                {error}
              </div>
            )}

            <button
              type="submit"
              id="register-submit"
              disabled={loading}
              className="h-14 mt-4 w-full rounded-full text-base font-medium bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-lg shadow-blue-600/20 disabled:opacity-70 flex items-center justify-center"
            >
              {loading ? (
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Creando cuenta...
                </div>
              ) : 'Comenzar ahora'}
            </button>
          </form>

          <p className="mt-8 text-center text-slate-500 font-medium">
            ¿Ya tienes cuenta?{' '}
            <Link href="/login" id="go-to-login" className="text-blue-600 font-bold hover:text-blue-700 hover:underline transition-colors">
              Iniciar Sesión
            </Link>
          </p>
          <p className="mt-8 text-center text-xs text-slate-400">
            Al registrarte aceptas nuestros Términos de Servicio y Políticas de Privacidad.
          </p>
        </div>
      </div>

      {/* Columna Derecha: Value Prop (Quiet Luxury) */}
      <div className="hidden lg:flex w-1/2 bg-slate-950 text-white relative items-center justify-center p-16">
        <div className="absolute inset-0 bg-blue-600/5 pattern-grid-lg" />
        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-purple-500/10" />
        
        <div className="relative z-10 max-w-lg">
          <div className="mb-10">
            <h2 className="text-4xl font-extrabold tracking-tight mb-4 leading-tight">
              Recupera tu liquidez. <br/>
              <span className="text-blue-400">Sin perder a tus clientes.</span>
            </h2>
            <p className="text-lg text-slate-400">
              Únete a cientos de emprendedores que dejaron de usar libretas y Excel para gestionar sus cobros.
            </p>
          </div>

          <div className="space-y-8">
            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-blue-500/10 flex items-center justify-center shrink-0 border border-blue-500/20">
                <MessageSquare className="h-6 w-6 text-blue-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 mb-1">Cobros por WhatsApp</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Envía recordatorios amables y estados de cuenta directamente al chat de tu cliente con un clic.</p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-purple-500/10 flex items-center justify-center shrink-0 border border-purple-500/20">
                <Zap className="h-6 w-6 text-purple-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 mb-1">Control de Abonos</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Registra pagos parciales y abonos sin descuadrar la cuenta. El sistema calcula los saldos automáticamente.</p>
              </div>
            </div>

            <div className="flex gap-4">
              <div className="h-12 w-12 rounded-2xl bg-green-500/10 flex items-center justify-center shrink-0 border border-green-500/20">
                <ShieldCheck className="h-6 w-6 text-green-400" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100 mb-1">Cero Perdida de Datos</h3>
                <p className="text-slate-400 text-sm leading-relaxed">Tu cartera está 100% en la nube, segura y disponible desde tu celular o computador en cualquier momento.</p>
              </div>
            </div>
          </div>

          <div className="mt-16 p-6 rounded-2xl bg-white/5 border border-white/10 backdrop-blur-sm">
            <div className="flex items-center gap-2 mb-3">
              {[1, 2, 3, 4, 5].map((star) => (
                <svg key={star} className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                </svg>
              ))}
            </div>
            <p className="text-slate-300 font-medium leading-relaxed italic">
              &ldquo;Antes perdía horas viendo quién me debía y enviando mensajes. Ahora el software me dice a quién cobrarle hoy y le manda el mensaje listo a WhatsApp. Recuperé cartera vieja en 2 semanas.&rdquo;
            </p>
            <p className="text-sm font-bold text-white mt-4">— Cliente Satisfecho</p>
          </div>
        </div>
      </div>
    </div>
  )
}
