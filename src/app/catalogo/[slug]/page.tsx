import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { PublicCatalog } from '@/components/public-catalog/public-catalog'
import { publicCatalogUrl } from '@/lib/public-catalog'
import { siteConfig } from '@/lib/seo'
import { getPublicCatalog } from './get-catalog'

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const catalog = await getPublicCatalog(slug)
  if (!catalog) return { title: 'Catálogo no disponible', robots: { index: false } }

  const title = `Catálogo de ${catalog.business.name}`
  const description = 'Mira lo que hay disponible, elige y envía tu solicitud.'
  return {
    title,
    description,
    // Lo abre quien recibe el enlace; no aparece en buscadores.
    robots: { index: false, follow: false },
    openGraph: { title, description, url: publicCatalogUrl(slug), locale: 'es_CO', type: 'website', images: [siteConfig.ogImage] },
    twitter: { card: 'summary', title, description },
  }
}

export default async function PublicCatalogPage({ params }: Props) {
  const { slug } = await params
  const catalog = await getPublicCatalog(slug)
  if (!catalog) notFound()

  return (
    <PublicCatalog
      slug={slug}
      business={{ name: catalog.business.name, description: catalog.business.description }}
      currency={catalog.business.currency}
      whatsapp={catalog.whatsapp}
      products={catalog.products}
    />
  )
}
