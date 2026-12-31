import type { MetadataRoute } from 'next'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      disallow: ['/dashboard/', '/autorizar/', '/unidad/'],
    },
    sitemap: 'https://seguimientopro.com/sitemap.xml',
  }
}
