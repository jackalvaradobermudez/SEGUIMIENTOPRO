-- ============================================================
-- SeguimientoPro — Migración 018: cotizaciones que se convierten en venta
-- 1. quotes y quote_items: lo que se le ofrece a un cliente. No tocan existencias.
-- 2. v_quotes: cada cotización con su cliente, total y costo actual.
-- 3. save_quote(): crea o edita la cotización con sus productos, todo o nada.
-- 4. convert_quote_to_sale(): crea la venta completa en una sola transacción.
-- No cambia ventas, abonos ni existencias anteriores.
-- ============================================================

-- 1. TABLAS
-- "Vencida" no se guarda: se deduce de valid_until.
CREATE TABLE IF NOT EXISTS quotes (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id   UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    client_id     UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    quote_number  INTEGER NOT NULL,
    quote_date    DATE NOT NULL,
    valid_until   DATE NOT NULL,
    status        TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'rejected')),
    discount      NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (discount >= 0),
    shipping_cost NUMERIC(15,2) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
    notes         TEXT,
    sale_id       UUID UNIQUE REFERENCES sales(id) ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, quote_number),
    CHECK (valid_until >= quote_date)
);

CREATE TABLE IF NOT EXISTS quote_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    quote_id    UUID NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
    product_id  UUID REFERENCES products(id) ON DELETE SET NULL,
    position    INTEGER NOT NULL,
    description TEXT NOT NULL,
    quantity    NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
    unit_price  NUMERIC(15,2) NOT NULL CHECK (unit_price >= 0),
    -- Precio del producto el día de la cotización, para avisar si cambió.
    list_price  NUMERIC(15,2),
    UNIQUE (quote_id, position)
);

CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(business_id, status, valid_until);
CREATE INDEX IF NOT EXISTS idx_quotes_client ON quotes(client_id);
CREATE INDEX IF NOT EXISTS idx_quote_items_product ON quote_items(product_id);

DROP TRIGGER IF EXISTS trg_quotes_updated ON quotes;
CREATE TRIGGER trg_quotes_updated
  BEFORE UPDATE ON quotes
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

ALTER TABLE quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE quote_items ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON quotes, quote_items FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON quotes, quote_items TO authenticated, service_role;

-- El cliente, la venta y los productos deben ser del mismo negocio.
DROP POLICY IF EXISTS quotes_policy ON quotes;
CREATE POLICY quotes_policy ON quotes FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND EXISTS (SELECT 1 FROM clients c WHERE c.id = client_id AND c.business_id = quotes.business_id)
    AND (
      sale_id IS NULL
      OR EXISTS (SELECT 1 FROM sales s WHERE s.id = sale_id AND s.business_id = quotes.business_id)
    )
  );

DROP POLICY IF EXISTS quote_items_policy ON quote_items;
CREATE POLICY quote_items_policy ON quote_items FOR ALL
  USING (
    quote_id IN (
      SELECT q.id FROM quotes q
      JOIN businesses b ON q.business_id = b.id
      WHERE b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM quotes q
      JOIN businesses b ON q.business_id = b.id
      WHERE q.id = quote_id
        AND b.user_id = auth.uid()
        AND (
          product_id IS NULL
          OR EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.business_id = q.business_id)
        )
    )
  );

-- 2. COTIZACIONES CON TOTAL Y COSTO
-- Igual que en v_sale_profit: un costo vacío o en $0 es desconocido, y el envío se suma al costo.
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
  CASE WHEN i.missing_cost_items = 0 THEN i.known_cost + q.shipping_cost END AS cost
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

REVOKE ALL ON v_quotes FROM anon;
GRANT SELECT ON v_quotes TO authenticated, service_role;

-- 3. CREAR O EDITAR
-- Editar la devuelve a borrador: el cliente todavía no ha recibido esa versión.
CREATE OR REPLACE FUNCTION save_quote(
  p_business_id   UUID,
  p_quote_id      UUID,
  p_client_id     UUID,
  p_quote_date    DATE,
  p_valid_until   DATE,
  p_discount      NUMERIC,
  p_shipping_cost NUMERIC,
  p_notes         TEXT,
  p_items         JSONB
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_id    UUID := p_quote_id;
  v_total NUMERIC;
BEGIN
  IF v_id IS NULL THEN
    -- Dos cotizaciones a la vez no pueden tomar el mismo número.
    PERFORM pg_advisory_xact_lock(hashtextextended('quotes:' || p_business_id::TEXT, 0));
    INSERT INTO quotes (business_id, client_id, quote_number, quote_date, valid_until, discount, shipping_cost, notes)
    SELECT p_business_id, p_client_id, COALESCE(MAX(quote_number), 0) + 1,
           p_quote_date, p_valid_until, p_discount, p_shipping_cost, p_notes
    FROM quotes WHERE business_id = p_business_id
    RETURNING id INTO v_id;
  ELSE
    UPDATE quotes SET
      client_id = p_client_id,
      quote_date = p_quote_date,
      valid_until = p_valid_until,
      discount = p_discount,
      shipping_cost = p_shipping_cost,
      notes = p_notes,
      status = 'draft'
    WHERE id = v_id AND business_id = p_business_id AND sale_id IS NULL;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'quote_not_editable';
    END IF;
    DELETE FROM quote_items WHERE quote_id = v_id;
  END IF;

  INSERT INTO quote_items (quote_id, product_id, position, description, quantity, unit_price, list_price)
  SELECT v_id, p.id, e.n, e.item->>'description',
         (e.item->>'quantity')::NUMERIC, (e.item->>'unit_price')::NUMERIC, p.default_price
  FROM jsonb_array_elements(p_items) WITH ORDINALITY AS e(item, n)
  LEFT JOIN products p ON p.id = (e.item->>'product_id')::UUID AND p.business_id = p_business_id;

  SELECT total_amount INTO v_total FROM v_quotes WHERE id = v_id;
  IF v_total IS NULL OR v_total <= 0 THEN
    RAISE EXCEPTION 'quote_without_total';
  END IF;

  RETURN v_id;
END;
$$;

-- 4. CONVERTIR EN VENTA
-- Si algo falla no queda nada a medias. Repetir la llamada devuelve la misma venta.
-- p_installments: [{number, due_date, amount}]. Vacío significa que pagó de contado.
CREATE OR REPLACE FUNCTION convert_quote_to_sale(
  p_quote_id       UUID,
  p_sale_date      DATE,
  p_payment_method payment_method_type,
  p_expected_total NUMERIC,
  p_installments   JSONB DEFAULT '[]'
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_quote   quotes%ROWTYPE;
  v_total   NUMERIC;
  v_sale_id UUID;
  v_count   INTEGER := jsonb_array_length(p_installments);
  v_planned NUMERIC;
  v_first   DATE;
BEGIN
  SELECT * INTO v_quote FROM quotes WHERE id = p_quote_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'quote_not_found';
  END IF;
  IF v_quote.sale_id IS NOT NULL THEN
    RETURN v_quote.sale_id;
  END IF;
  IF v_quote.status NOT IN ('draft', 'sent') THEN
    RAISE EXCEPTION 'quote_not_open';
  END IF;

  SELECT total_amount INTO v_total FROM v_quotes WHERE id = p_quote_id;
  IF v_total IS DISTINCT FROM p_expected_total THEN
    RAISE EXCEPTION 'quote_changed';
  END IF;

  IF v_count > 0 THEN
    SELECT SUM((i->>'amount')::NUMERIC), MIN((i->>'due_date')::DATE)
    INTO v_planned, v_first
    FROM jsonb_array_elements(p_installments) i;
    IF v_planned IS DISTINCT FROM v_total THEN
      RAISE EXCEPTION 'plan_mismatch';
    END IF;
  END IF;

  INSERT INTO sales (
    business_id, client_id, sale_date, sale_type, due_date, installments,
    discount, shipping_cost, payment_method, notes
  ) VALUES (
    v_quote.business_id, v_quote.client_id, p_sale_date,
    (CASE WHEN v_count > 0 THEN 'credit' ELSE 'cash' END)::sale_type,
    v_first, GREATEST(v_count, 1),
    v_quote.discount, v_quote.shipping_cost, p_payment_method, v_quote.notes
  ) RETURNING id INTO v_sale_id;

  -- Los triggers de sale_items calculan el total, descuentan existencias y copian el costo.
  INSERT INTO sale_items (sale_id, product_id, description, quantity, unit_price)
  SELECT v_sale_id, product_id, description, quantity, unit_price
  FROM quote_items WHERE quote_id = p_quote_id
  ORDER BY position;

  IF v_count > 1 THEN
    INSERT INTO sale_installments (sale_id, number, due_date, amount)
    SELECT v_sale_id, (i->>'number')::INTEGER, (i->>'due_date')::DATE, (i->>'amount')::NUMERIC
    FROM jsonb_array_elements(p_installments) i;
  ELSIF v_count = 0 THEN
    INSERT INTO payments (sale_id, business_id, amount, payment_date, payment_method)
    VALUES (v_sale_id, v_quote.business_id, v_total, p_sale_date, p_payment_method);
  END IF;

  UPDATE quotes SET sale_id = v_sale_id, status = 'accepted' WHERE id = p_quote_id;
  RETURN v_sale_id;
END;
$$;

REVOKE ALL ON FUNCTION save_quote(UUID, UUID, UUID, DATE, DATE, NUMERIC, NUMERIC, TEXT, JSONB) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION convert_quote_to_sale(UUID, DATE, payment_method_type, NUMERIC, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION save_quote(UUID, UUID, UUID, DATE, DATE, NUMERIC, NUMERIC, TEXT, JSONB) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION convert_quote_to_sale(UUID, DATE, payment_method_type, NUMERIC, JSONB) TO authenticated, service_role;
