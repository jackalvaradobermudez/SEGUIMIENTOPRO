-- ============================================================
-- SeguimientoPro — Migración 012: Catálogo maestro y fotos de producto
-- 1. `catalog_products`: catálogo global compartido entre TODOS los usuarios.
-- 2. `products.image_url`: foto de cada producto del usuario.
-- 3. Bucket público `catalog` para imágenes de productos/catálogo.
-- ============================================================

-- 1. Catálogo maestro (global, visible para cualquier usuario autenticado)
CREATE TABLE IF NOT EXISTS catalog_products (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name           TEXT NOT NULL,
  sku            TEXT,
  category       TEXT,
  default_price  NUMERIC(15,2) NOT NULL DEFAULT 0,
  image_url      TEXT,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE catalog_products ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS catalog_products_select ON catalog_products;
CREATE POLICY catalog_products_select ON catalog_products FOR SELECT
  TO authenticated
  USING (true);

CREATE INDEX IF NOT EXISTS idx_catalog_products_category ON catalog_products(category);
CREATE INDEX IF NOT EXISTS idx_catalog_products_sku ON catalog_products(sku);

-- 2. Foto en los productos del usuario
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS image_url TEXT;

-- 3. Bucket público de imágenes
INSERT INTO storage.buckets (id, name, public)
VALUES ('catalog', 'catalog', true)
ON CONFLICT (id) DO NOTHING;
