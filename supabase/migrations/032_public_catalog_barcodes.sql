-- ============================================================
-- SeguimientoPro — Migración 032: catálogo para compartir y códigos de barras
-- 1. public_catalogs: el enlace de cada negocio. Nace apagado: nadie lo ve hasta que se activa.
-- 2. v_public_catalog_products: lo único que ve una clienta. Nunca costo ni puntos; de las existencias, solo cuánto puede pedir.
-- 3. submit_catalog_request(): la solicitud entra como cotización en borrador.
-- 4. product_barcodes: qué producto es cada código, según cada negocio.
-- Aplicar ANTES de publicar el código: Cotizaciones lee columnas nuevas.
-- ============================================================

-- 1. ENLACE
CREATE TABLE IF NOT EXISTS public_catalogs (
  business_id UUID PRIMARY KEY REFERENCES businesses(id) ON DELETE CASCADE,
  slug        TEXT NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{6,60}$'),
  is_active   BOOLEAN NOT NULL DEFAULT FALSE,
  whatsapp    TEXT CHECK (whatsapp ~ '^[0-9]{7,15}$'),
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE public_catalogs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS public_catalogs_policy ON public_catalogs;
CREATE POLICY public_catalogs_policy ON public_catalogs FOR ALL TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));
REVOKE ALL ON public_catalogs FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public_catalogs TO authenticated, service_role;

-- 2. LO QUE SE PUEDE PEDIR
-- La página pública y la solicitud usan la misma regla: activo, con precio, sin vencer y con existencias.
CREATE OR REPLACE VIEW v_public_catalog_products WITH (security_invoker = true) AS
SELECT
  p.business_id,
  p.id,
  p.name,
  p.sku,
  p.category,
  p.default_price AS price,
  COALESCE(p.image_url, c.image_url) AS image_url,
  (CASE WHEN p.track_stock THEN LEAST(FLOOR(p.stock), 20) ELSE 20 END)::INTEGER AS max_quantity
FROM products p
JOIN businesses b ON b.id = p.business_id
LEFT JOIN catalog_products c ON c.id = p.catalog_product_id
WHERE p.deleted_at IS NULL
  AND p.is_active
  AND p.default_price > 0
  AND (NOT p.track_stock OR p.stock >= 1)
  AND (p.expiry_date IS NULL OR p.expiry_date >= (NOW() AT TIME ZONE b.timezone)::DATE);

REVOKE ALL ON v_public_catalog_products FROM anon;
GRANT SELECT ON v_public_catalog_products TO authenticated, service_role;

-- 3. SOLICITUDES
-- request_id dice que la cotización llegó del catálogo, y evita que un doble toque la repita.
ALTER TABLE quotes
  ADD COLUMN IF NOT EXISTS request_id   UUID UNIQUE,
  ADD COLUMN IF NOT EXISTS request_name TEXT,
  ADD COLUMN IF NOT EXISTS request_note TEXT;

CREATE OR REPLACE VIEW v_quotes WITH (security_invoker = true) AS
SELECT
  q.id,
  q.business_id,
  q.client_id,
  c.name AS client_name,
  c.phone AS client_phone,
  q.quote_number,
  q.quote_date,
  q.valid_until,
  q.status,
  q.discount,
  q.shipping_cost,
  q.notes,
  q.sale_id,
  i.subtotal,
  i.subtotal - q.discount + q.shipping_cost AS total_amount,
  i.missing_cost_items,
  CASE WHEN i.missing_cost_items = 0 THEN i.known_cost + q.shipping_cost END AS cost,
  q.request_id,
  q.request_name,
  q.request_note
FROM quotes q
JOIN clients c ON c.id = q.client_id
JOIN (
  SELECT
    qi.quote_id,
    ROUND(SUM(qi.quantity * qi.unit_price), 2) AS subtotal,
    ROUND(SUM(qi.quantity * p.cost_price), 2) AS known_cost,
    COUNT(*) FILTER (WHERE COALESCE(p.cost_price, 0) <= 0)::INTEGER AS missing_cost_items
  FROM quote_items qi
  LEFT JOIN products p ON p.id = qi.product_id
  GROUP BY qi.quote_id
) i ON i.quote_id = q.id;

-- Solo la llama el servidor: los precios salen de la base de datos y nunca de la página.
--   p_items: [{id, quantity}]
CREATE OR REPLACE FUNCTION submit_catalog_request(
  p_slug           TEXT,
  p_request_id     UUID,
  p_name           TEXT,
  p_phone          TEXT,
  p_note           TEXT,
  p_items          JSONB,
  p_expected_total NUMERIC
) RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_business UUID;
  v_today    DATE;
  v_client   UUID;
  v_quote    UUID;
  v_number   INTEGER;
  v_found    INTEGER;
  v_total    NUMERIC;
  v_digits   TEXT := regexp_replace(COALESCE(p_phone, ''), '\D', '', 'g');
BEGIN
  SELECT b.id, (NOW() AT TIME ZONE b.timezone)::DATE INTO v_business, v_today
  FROM public_catalogs pc JOIN businesses b ON b.id = pc.business_id
  WHERE pc.slug = p_slug AND pc.is_active AND b.deleted_at IS NULL;
  IF v_business IS NULL THEN
    RAISE EXCEPTION 'catalog_closed';
  END IF;
  IF COALESCE(TRIM(p_name), '') = '' OR length(v_digits) NOT BETWEEN 7 AND 15 OR p_request_id IS NULL OR p_items IS NULL
     OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 50 THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;

  -- El mismo bloqueo de save_quote: dos cotizaciones a la vez no toman el mismo número.
  PERFORM pg_advisory_xact_lock(hashtextextended('quotes:' || v_business::TEXT, 0));

  SELECT quote_number INTO v_number FROM quotes WHERE request_id = p_request_id AND business_id = v_business;
  IF FOUND THEN
    RETURN v_number;
  END IF;

  -- La clienta que ya existe se reconoce por el teléfono, con o sin indicativo. Sus datos no se tocan.
  SELECT id INTO v_client FROM clients
  WHERE business_id = v_business AND deleted_at IS NULL
    AND length(regexp_replace(COALESCE(phone, ''), '\D', '', 'g')) >= 7
    AND right(regexp_replace(phone, '\D', '', 'g'), 10) = right(v_digits, 10)
  ORDER BY created_at LIMIT 1;

  -- El enlace es abierto: un tope evita que lo llenen de solicitudes falsas.
  SELECT COUNT(*) INTO v_found FROM quotes
  WHERE business_id = v_business AND request_id IS NOT NULL AND created_at > NOW() - INTERVAL '1 day';
  IF v_found >= 100 OR (
    SELECT COUNT(*) FROM quotes
    WHERE client_id = v_client AND request_id IS NOT NULL AND created_at > NOW() - INTERVAL '1 hour'
  ) >= 5 THEN
    RAISE EXCEPTION 'too_many';
  END IF;

  -- Todo debe seguir disponible y al precio que ella vio.
  SELECT COUNT(*), SUM(v.price * i.quantity) INTO v_found, v_total
  FROM jsonb_to_recordset(p_items) AS i(id UUID, quantity INTEGER)
  JOIN v_public_catalog_products v ON v.id = i.id AND v.business_id = v_business
  WHERE i.quantity BETWEEN 1 AND v.max_quantity;
  IF v_found <> jsonb_array_length(p_items)
     OR v_found <> (SELECT COUNT(DISTINCT i.id) FROM jsonb_to_recordset(p_items) AS i(id UUID))
     OR v_total IS DISTINCT FROM p_expected_total THEN
    RAISE EXCEPTION 'items_changed';
  END IF;

  IF v_client IS NULL THEN
    INSERT INTO clients (business_id, name, phone) VALUES (v_business, TRIM(p_name), v_digits) RETURNING id INTO v_client;
  END IF;

  INSERT INTO quotes (business_id, client_id, quote_number, quote_date, valid_until, request_id, request_name, request_note)
  SELECT v_business, v_client, COALESCE(MAX(quote_number), 0) + 1, v_today, v_today + 7,
         p_request_id, TRIM(p_name), NULLIF(TRIM(p_note), '')
  FROM quotes WHERE business_id = v_business
  RETURNING id, quote_number INTO v_quote, v_number;

  INSERT INTO quote_items (quote_id, product_id, position, description, quantity, unit_price, list_price)
  SELECT v_quote, v.id, e.n, v.name, (e.item->>'quantity')::INTEGER, v.price, v.price
  FROM jsonb_array_elements(p_items) WITH ORDINALITY AS e(item, n)
  JOIN v_public_catalog_products v ON v.id = (e.item->>'id')::UUID AND v.business_id = v_business;

  RETURN v_number;
END;
$$;

REVOKE ALL ON FUNCTION submit_catalog_request(TEXT, UUID, TEXT, TEXT, TEXT, JSONB, NUMERIC) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION submit_catalog_request(TEXT, UUID, TEXT, TEXT, TEXT, JSONB, NUMERIC) TO service_role;

-- 4. CÓDIGOS DE BARRAS
-- Cada negocio enseña sus códigos la primera vez que los escanea: un error no afecta a los demás.
CREATE TABLE IF NOT EXISTS product_barcodes (
  business_id        UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  code               TEXT NOT NULL CHECK (code ~ '^[0-9A-Za-z-]{4,40}$'),
  product_id         UUID REFERENCES products(id) ON DELETE CASCADE,
  catalog_product_id UUID REFERENCES catalog_products(id) ON DELETE CASCADE,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (business_id, code),
  CHECK (product_id IS NOT NULL OR catalog_product_id IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_product_barcodes_product ON product_barcodes(product_id);
CREATE INDEX IF NOT EXISTS idx_product_barcodes_catalog ON product_barcodes(catalog_product_id);
ALTER TABLE product_barcodes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS product_barcodes_policy ON product_barcodes;
CREATE POLICY product_barcodes_policy ON product_barcodes FOR ALL TO authenticated
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND (
      product_id IS NULL
      OR EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.business_id = product_barcodes.business_id)
    )
  );
REVOKE ALL ON product_barcodes FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON product_barcodes TO authenticated, service_role;
