-- ============================================================
-- SeguimientoPro — Migración 028: fotos propias de cada negocio
-- Bucket público de lectura; cada quien sube y borra solo en la carpeta de su negocio.
-- Aplicar ANTES de publicar el código: sin el bucket, subir una foto falla.
-- ============================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('product-photos', 'product-photos', true, 2097152, ARRAY['image/webp', 'image/jpeg'])
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

DROP POLICY IF EXISTS "product_photos_insert" ON storage.objects;
CREATE POLICY "product_photos_insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'product-photos'
    AND (storage.foldername(name))[1] IN (SELECT id::text FROM businesses WHERE user_id = auth.uid())
  );

-- Para borrar un archivo, Storage también necesita poder leer su registro.
DROP POLICY IF EXISTS "product_photos_select" ON storage.objects;
CREATE POLICY "product_photos_select" ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'product-photos'
    AND (storage.foldername(name))[1] IN (SELECT id::text FROM businesses WHERE user_id = auth.uid())
  );

DROP POLICY IF EXISTS "product_photos_delete" ON storage.objects;
CREATE POLICY "product_photos_delete" ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'product-photos'
    AND (storage.foldername(name))[1] IN (SELECT id::text FROM businesses WHERE user_id = auth.uid())
  );
