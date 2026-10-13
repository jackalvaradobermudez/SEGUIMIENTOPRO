import type { MetadataRoute } from 'next'
import { softwarePages } from '@/lib/data/software-pages'
import { industryPages } from '@/lib/data/industry-pages'
import { glossaryTerms } from '@/lib/data/glossary'

export default function sitemap(): MetadataRoute.Sitemap {
  const dynamicSoftwarePages = softwarePages.map((page) => ({
    url: `https://seguimientopro.com/software/${page.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  }))

  const dynamicIndustryPages = industryPages.map((page) => ({
    url: `https://seguimientopro.com/casos-de-uso/${page.slug}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: 0.9,
  }))

  const dynamicGlossaryPages = glossaryTerms.map((term) => ({
    url: `https://seguimientopro.com/glosario/${term.slug}`,
    lastModified: new Date(),
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  return [
    {
      url: 'https://seguimientopro.com',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: 'https://seguimientopro.com/glosario',
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 0.8,
    },
    {
      url: 'https://seguimientopro.com/herramientas/calculadora-intereses-mora',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: 'https://seguimientopro.com/herramientas/generador-mensajes-cobranza',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.9,
    },
    {
      url: 'https://seguimientopro.com/login',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.5,
    },
    {
      url: 'https://seguimientopro.com/register',
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    {
      url: 'https://seguimientopro.com/terminos',
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: 'https://seguimientopro.com/privacidad',
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    {
      url: 'https://seguimientopro.com/contacto',
      lastModified: new Date(),
      changeFrequency: 'yearly',
      priority: 0.3,
    },
    ...dynamicSoftwarePages,
    ...dynamicIndustryPages,
    ...dynamicGlossaryPages,
  ]
}




