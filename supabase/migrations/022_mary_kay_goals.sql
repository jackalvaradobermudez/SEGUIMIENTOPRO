-- ============================================================
-- SeguimientoPro — Migración 022: catálogo con puntos, metas del mes y registro de consultoras
-- 1. catalog_products.points y products.catalog_product_id: el producto recuerda de qué ficha
--    del catálogo salió, y recibe sus puntos cuando el catálogo los tenga.
-- 2. businesses: área nacional, quién la refirió, montos de descuento y Círculo Rosa.
-- 3. handle_new_user: guarda el perfil de consultora que se escribió al registrarse.
-- No cambia precios, costos, existencias ni puntos que ya estén escritos.
-- ============================================================

-- 1. CATÁLOGO CON PUNTOS
ALTER TABLE catalog_products
  ADD COLUMN IF NOT EXISTS points NUMERIC(10,2) CHECK (points >= 0);
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS catalog_product_id UUID REFERENCES catalog_products(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_products_catalog ON products(catalog_product_id);

-- Une los productos que ya se habían agregado: por SKU o, si no tienen, por nombre exacto y único.
UPDATE products p SET catalog_product_id = c.id
FROM catalog_products c
WHERE p.catalog_product_id IS NULL AND p.deleted_at IS NULL AND p.sku = c.sku;

UPDATE products p SET catalog_product_id = c.id
FROM catalog_products c
WHERE p.catalog_product_id IS NULL AND p.deleted_at IS NULL AND p.sku IS NULL AND p.name = c.name
  AND NOT EXISTS (SELECT 1 FROM catalog_products other WHERE other.name = c.name AND other.id <> c.id);

-- Cambiar los puntos del catálogo actualiza a quien usa los del catálogo, no a quien escribió otros.
CREATE OR REPLACE FUNCTION sync_catalog_points()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  UPDATE products SET points = NEW.points
  WHERE catalog_product_id = NEW.id AND points IS NOT DISTINCT FROM OLD.points;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION sync_catalog_points() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_catalog_points ON catalog_products;
CREATE TRIGGER trg_catalog_points
  AFTER UPDATE OF points ON catalog_products
  FOR EACH ROW WHEN (NEW.points IS DISTINCT FROM OLD.points)
  EXECUTE FUNCTION sync_catalog_points();

-- 2. PERFIL Y METAS DEL MES
ALTER TABLE businesses
  ADD COLUMN IF NOT EXISTS national_area TEXT CHECK (length(trim(national_area)) BETWEEN 1 AND 80),
  ADD COLUMN IF NOT EXISTS referred_by TEXT CHECK (length(trim(referred_by)) BETWEEN 1 AND 80),
  -- Montos propios por porcentaje, {"30": 645000}; lo que falte usa el del programa.
  ADD COLUMN IF NOT EXISTS order_minimums JSONB CHECK (jsonb_typeof(order_minimums) = 'object'),
  -- Meses seguidos de Círculo Rosa que ya llevaba, contados hasta el mes de circle_until.
  ADD COLUMN IF NOT EXISTS circle_months SMALLINT CHECK (circle_months BETWEEN 1 AND 600),
  ADD COLUMN IF NOT EXISTS circle_until DATE;

-- 3. REGISTRO
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  new_business_id UUID;
  meta JSONB := COALESCE(NEW.raw_user_meta_data, '{}'::JSONB);
  v_today DATE := (NOW() AT TIME ZONE 'America/Bogota')::DATE;
BEGIN
  -- Crear negocio
  INSERT INTO businesses (user_id, name, currency, timezone)
  VALUES (NEW.id, COALESCE(meta->>'business_name', 'Mi Negocio'), 'COP', 'America/Bogota')
  RETURNING id INTO new_business_id;

  -- Insertar plantillas WhatsApp por defecto con CAST a ENUM
  INSERT INTO whatsapp_templates (business_id, template_type, name, message_body, is_default)
  VALUES
    (new_business_id, 'reminder_soft'::whatsapp_template_type, 'Recordatorio suave',
     'Hola {nombre}, te recordamos que tu saldo de {monto} vence el {fecha_vencimiento}. ¿Podemos coordinar el pago? Quedo atento.', true),
    (new_business_id, 'reminder_due_day'::whatsapp_template_type, 'Día de vencimiento',
     'Hola {nombre}, hoy vence tu saldo de {monto} de la venta #{numero_venta}. ¿Ya pudiste realizar el pago? Quedo pendiente.', true),
    (new_business_id, 'reminder_overdue'::whatsapp_template_type, 'Cobro post-vencimiento',
     'Hola {nombre}, tu saldo de {monto} lleva {dias_vencido} días de vencido. Necesitamos coordinar el pago lo antes posible. ¿Cuándo puedes abonar?', true),
    (new_business_id, 'payment_thanks'::whatsapp_template_type, 'Agradecimiento por pago',
     'Hola {nombre}, confirmamos tu pago de {monto_pagado}. Tu nuevo saldo es {saldo_pendiente}. ¡Gracias por tu puntualidad!', true),
    (new_business_id, 'account_statement'::whatsapp_template_type, 'Envío de estado de cuenta',
     'Hola {nombre}, te envío tu estado de cuenta actualizado. Tu saldo pendiente total es {saldo_total}. Cualquier duda quedo atento.', true);

  -- El perfil es opcional y lo escribe la persona: si algo no sirve, la cuenta se crea igual, sin perfil.
  IF NULLIF(trim(meta->>'company'), '') IS NOT NULL THEN
    BEGIN
      UPDATE businesses SET
        company = trim(meta->>'company'),
        company_country = COALESCE(NULLIF(meta->>'company_country', ''), 'CO'),
        national_area = NULLIF(trim(meta->>'national_area'), ''),
        referred_by = NULLIF(trim(meta->>'referred_by'), '')
      WHERE id = new_business_id;

      IF NULLIF(trim(meta->>'rank'), '') IS NOT NULL THEN
        INSERT INTO rank_history (business_id, rank, since)
        VALUES (new_business_id, trim(meta->>'rank'),
                LEAST(COALESCE(NULLIF(meta->>'rank_since', '')::DATE, v_today), v_today));
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'handle_new_user: perfil no guardado (%)', SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$$;
