-- ============================================================
-- SeguimientoPro — Migración 030: productos vigentes del catálogo
-- Vigente: aparece en los PDF de la página de Mary Kay Colombia (diciembre de 2026).
-- La 025 les puso como foto el archivo de su propio SKU, y solo a ellos.
-- Aplicar ANTES de publicar el código: la pantalla del catálogo lee esta columna.
-- ============================================================

ALTER TABLE catalog_products ADD COLUMN IF NOT EXISTS is_current BOOLEAN NOT NULL DEFAULT true;

COMMENT ON COLUMN catalog_products.is_current IS 'Está en la lista actual de la compañía; false si ya no aparece en ella.';

UPDATE catalog_products
SET is_current = false
WHERE sku IS NULL OR image_url IS DISTINCT FROM '/catalog/' || sku || '.webp';
