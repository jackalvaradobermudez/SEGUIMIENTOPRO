import type { Metadata } from 'next'

export const siteConfig = {
  name: 'SeguimientoPro',
  description:
    'Registra ventas, cobra a tiempo y no pierdas dinero. El sistema de gestión de cobros y ventas a crédito para emprendedores.',
  url: 'https://seguimientopro.com',
  ogImage: 'https://seguimientopro.com/og-image.png',
  links: {
    twitter: 'https://twitter.com/seguimientopro',
    github: 'https://github.com/jackalvarado',
  },
}

export function constructMetadata({
  title = siteConfig.name,
  description = siteConfig.description,
  image = siteConfig.ogImage,
  icons = '/icon.png',
  noIndex = false,
}: {
  title?: string
  description?: string
  image?: string
  icons?: string
  noIndex?: boolean
} = {}): Metadata {
  return {
    title: {
      default: title,
      template: `%s — ${siteConfig.name}`,
    },
    description,
    keywords: [
      'gestión de cobros',
      'ventas a crédito',
      'cartera pendiente',
      'cobros emprendedores',
      'CRM ventas',
      'control de deudas',
      'seguimiento de pagos',
      'facturación emprendedores',
      'cobrar clientes',
      'cartera por edades',
    ],
    authors: [
      {
        name: siteConfig.name,
        url: siteConfig.url,
      },
    ],
    creator: siteConfig.name,
    openGraph: {
      type: 'website',
      locale: 'es_CO',
      url: siteConfig.url,
      title,
      description,
      siteName: siteConfig.name,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: title,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
      creator: '@seguimientopro',
    },
    icons,
    metadataBase: new URL(siteConfig.url),
    ...(noIndex && {
      robots: {
        index: false,
        follow: false,
      },
    }),
    ...(!noIndex && {
      robots: {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          'max-video-preview': -1,
          'max-image-preview': 'large',
          'max-snippet': -1,
        },
      },
    }),
  }
}
