import type { Metadata } from 'next'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { RegisterSW } from '@/components/pwa/register-sw'
import { GoogleAnalytics } from '@/components/analytics/google-analytics'
import './globals.css'

import { constructMetadata } from '@/lib/seo'

export const metadata: Metadata = constructMetadata()


export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <meta name="theme-color" content="#2563FF" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="SeguimientoPro" />
      </head>
      <body className="bg-slate-50 text-slate-900">
        <TooltipProvider>
          {children}
          <RegisterSW />
          <Toaster theme="light" />
        </TooltipProvider>
        <GoogleAnalytics />
      </body>
    </html>
  )
}
