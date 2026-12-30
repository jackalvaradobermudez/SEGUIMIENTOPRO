import type { Metadata } from 'next'
import Link from 'next/link'
import { z } from 'zod'
import { buttonVariants } from '@/components/ui/button'
import { createClient } from '@/lib/supabase/server'
import { NEVER_SHARED, SHARED_WITH_LEADER, unitConsentText } from '@/lib/unit'
import { AcceptInvite } from './accept-invite'

export const metadata: Metadata = {
  title: 'Invitación de tu directora',
  description: 'Decide si quieres compartir tus puntos y tu estatus con tu directora.',
  robots: { index: false, follow: false },
  // El enlace identifica a la invitada: no debe viajar a otros sitios.
  referrer: 'no-referrer',
}

export default async function UnitInvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  const result = z.uuid().safeParse(token).success ? await supabase.rpc('get_unit_invite', { p_token: token }) : null
  if (result?.error) throw new Error(result.error.message)
  const invite = result?.data[0]

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        {!invite ? (
          <>
            <h1 className="font-outfit text-2xl font-bold text-slate-900">Esta invitación ya no sirve</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">Ya se usó o fue retirada. Pídele otra a tu directora.</p>
          </>
        ) : (
          <>
            <p className="text-sm font-semibold text-slate-500">Invitación para {invite.member_name}</p>
            <h1 className="mt-1 font-outfit text-2xl font-bold text-slate-900">
              ¿Compartes tus puntos con {invite.leader_name}?
            </h1>
            <p className="mt-4 text-[15px] font-semibold text-slate-900">Podrá ver:</p>
            <ul className="mt-1 list-disc pl-5 text-[15px] leading-relaxed text-slate-600">
              {SHARED_WITH_LEADER.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-600">
              <span className="font-semibold text-slate-900">{NEVER_SHARED}</span> Puedes dejar de compartir cuando quieras, desde tu
              Perfil de consultora.
            </p>
            <div className="mt-6">
              {invite.is_own ? (
                <p className="text-sm text-slate-600">Esta invitación es tuya: envíasela a la consultora para que ella decida.</p>
              ) : user ? (
                <AcceptInvite token={token} consentText={unitConsentText(invite.leader_name)} />
              ) : (
                <div className="flex flex-col gap-3">
                  <Link href={`/login?next=/unidad/${token}`} className={buttonVariants({ className: 'h-12 w-full text-base' })} id="invite-login">
                    Entrar para decidir
                  </Link>
                  <p className="text-center text-sm text-slate-600">
                    ¿No tienes cuenta?{' '}
                    <Link href="/register" className="font-semibold text-primary">
                      Créala gratis
                    </Link>{' '}
                    y vuelve a abrir este enlace.
                  </p>
                </div>
              )}
            </div>
          </>
        )}
      </div>
      <p className="mt-4 text-center text-xs text-slate-500">
        SeguimientoPro · <a href="/privacidad" className="underline">Privacidad</a>
      </p>
    </main>
  )
}
