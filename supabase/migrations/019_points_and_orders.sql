-- ============================================================
-- SeguimientoPro — Migración 019: puntos, pedidos a la compañía y meta trimestral
-- 1. products.points y sale_items.unit_points: puntos por unidad; vacío es "no se conocen".
-- 2. supplier_orders y supplier_order_items: lo que el negocio le compra a la compañía.
-- 3. program_periods y point_adjustments: fechas, niveles y meta de cada trimestre, y puntos a mano.
-- 4. Vistas con los totales de cada pedido y el avance de cada trimestre.
-- 5. Funciones para guardar, recibir y deshacer un pedido, todo o nada.
-- La meta avanza con los pedidos recibidos, no con las ventas a clientes.
-- No cambia ventas, abonos, costos ni existencias anteriores.
-- ============================================================

-- 1. PUNTOS POR PRODUCTO
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS points NUMERIC(10,2) CHECK (points >= 0);
ALTER TABLE sale_items
  ADD COLUMN IF NOT EXISTS unit_points NUMERIC(10,2) CHECK (unit_points >= 0);

-- La venta guarda los puntos de ese día: cambiar el producto no altera el historial.
CREATE OR REPLACE FUNCTION set_sale_item_points()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.unit_points IS NULL AND NEW.product_id IS NOT NULL THEN
    SELECT points INTO NEW.unit_points FROM products WHERE id = NEW.product_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sale_item_points ON sale_items;
CREATE TRIGGER trg_sale_item_points
  BEFORE INSERT ON sale_items
  FOR EACH ROW EXECUTE FUNCTION set_sale_item_points();

-- 2. PEDIDOS A LA COMPAÑÍA
CREATE TABLE IF NOT EXISTS supplier_orders (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id      UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    order_number     INTEGER NOT NULL,
    order_date       DATE NOT NULL,
    status           TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'received')),
    received_date    DATE,
    discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent < 100),
    notes            TEXT,
    document_id      UUID REFERENCES documents(id) ON DELETE SET NULL,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (business_id, order_number),
    CHECK ((status = 'received') = (received_date IS NOT NULL)),
    CHECK (received_date >= order_date)
);

CREATE TABLE IF NOT EXISTS supplier_order_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id    UUID NOT NULL REFERENCES supplier_orders(id) ON DELETE CASCADE,
    product_id  UUID REFERENCES products(id) ON DELETE SET NULL,
    position    INTEGER NOT NULL,
    description TEXT NOT NULL,
    quantity    NUMERIC(10,2) NOT NULL CHECK (quantity > 0),
    -- Precio de catálogo, antes del descuento del pedido.
    unit_price  NUMERIC(15,2) NOT NULL CHECK (unit_price >= 0),
    unit_points NUMERIC(10,2) CHECK (unit_points >= 0),
    -- Costo del producto antes y después de recibirlo, para poder deshacer.
    cost_before NUMERIC(15,2),
    cost_after  NUMERIC(15,2),
    UNIQUE (order_id, position),
    UNIQUE (order_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_supplier_orders_date ON supplier_orders(business_id, order_date);
CREATE INDEX IF NOT EXISTS idx_supplier_order_items_product ON supplier_order_items(product_id);

DROP TRIGGER IF EXISTS trg_supplier_orders_updated ON supplier_orders;
CREATE TRIGGER trg_supplier_orders_updated
  BEFORE UPDATE ON supplier_orders
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. TRIMESTRES Y PUNTOS A MANO
-- Fechas y niveles los escribe cada negocio; is_confirmed dice si ya los comparó con su folleto.
CREATE TABLE IF NOT EXISTS program_periods (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    starts_on    DATE NOT NULL,
    ends_on      DATE NOT NULL,
    levels       JSONB NOT NULL CHECK (jsonb_typeof(levels) = 'array'), -- [{name, points}]
    goal_points  NUMERIC(12,2) NOT NULL CHECK (goal_points > 0),
    is_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (ends_on > starts_on)
);

CREATE INDEX IF NOT EXISTS idx_program_periods_dates ON program_periods(business_id, starts_on);

DROP TRIGGER IF EXISTS trg_program_periods_updated ON program_periods;
CREATE TRIGGER trg_program_periods_updated
  BEFORE UPDATE ON program_periods
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Dos trimestres del mismo negocio no se pueden cruzar: un pedido contaría dos veces.
CREATE OR REPLACE FUNCTION check_program_period_overlap()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('program_periods:' || NEW.business_id::TEXT, 0));
  IF EXISTS (
    SELECT 1 FROM program_periods
    WHERE business_id = NEW.business_id
      AND id <> NEW.id
      AND starts_on <= NEW.ends_on
      AND ends_on >= NEW.starts_on
  ) THEN
    RAISE EXCEPTION 'period_overlap';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_program_periods_overlap ON program_periods;
CREATE TRIGGER trg_program_periods_overlap
  BEFORE INSERT OR UPDATE ON program_periods
  FOR EACH ROW EXECUTE FUNCTION check_program_period_overlap();

CREATE TABLE IF NOT EXISTS point_adjustments (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    adjusted_on DATE NOT NULL,
    points      NUMERIC(12,2) NOT NULL CHECK (points <> 0),
    reason      TEXT NOT NULL CHECK (length(trim(reason)) > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_point_adjustments_date ON point_adjustments(business_id, adjusted_on);

-- PERMISOS: cada negocio ve y cambia solo lo suyo.
ALTER TABLE supplier_orders      ENABLE ROW LEVEL SECURITY;
ALTER TABLE supplier_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE program_periods      ENABLE ROW LEVEL SECURITY;
ALTER TABLE point_adjustments    ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON supplier_orders, supplier_order_items, program_periods, point_adjustments FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON supplier_orders, supplier_order_items, program_periods, point_adjustments
  TO authenticated, service_role;

DROP POLICY IF EXISTS supplier_orders_policy ON supplier_orders;
CREATE POLICY supplier_orders_policy ON supplier_orders FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (
    business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid())
    AND (
      document_id IS NULL
      OR EXISTS (SELECT 1 FROM documents d WHERE d.id = document_id AND d.business_id = supplier_orders.business_id)
    )
  );

DROP POLICY IF EXISTS supplier_order_items_policy ON supplier_order_items;
CREATE POLICY supplier_order_items_policy ON supplier_order_items FOR ALL
  USING (
    order_id IN (
      SELECT o.id FROM supplier_orders o
      JOIN businesses b ON o.business_id = b.id
      WHERE b.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM supplier_orders o
      JOIN businesses b ON o.business_id = b.id
      WHERE o.id = order_id
        AND b.user_id = auth.uid()
        AND (
          product_id IS NULL
          OR EXISTS (SELECT 1 FROM products p WHERE p.id = product_id AND p.business_id = o.business_id)
        )
    )
  );

DROP POLICY IF EXISTS program_periods_policy ON program_periods;
CREATE POLICY program_periods_policy ON program_periods FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS point_adjustments_policy ON point_adjustments;
CREATE POLICY point_adjustments_policy ON point_adjustments FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

-- 4. VISTAS
CREATE OR REPLACE VIEW v_supplier_orders WITH (security_invoker = true) AS
SELECT
  o.id,
  o.business_id,
  o.order_number,
  o.order_date,
  o.status,
  o.received_date,
  o.discount_percent,
  o.notes,
  o.document_id,
  i.units,
  i.subtotal,
  ROUND(i.subtotal * (1 - o.discount_percent / 100), 2) AS total_amount,
  i.points,
  i.missing_points_items
FROM supplier_orders o
JOIN (
  SELECT
    order_id,
    SUM(quantity) AS units,
    ROUND(SUM(quantity * unit_price), 2) AS subtotal,
    COALESCE(SUM(quantity * unit_points), 0) AS points,
    COUNT(*) FILTER (WHERE unit_points IS NULL)::INTEGER AS missing_points_items
  FROM supplier_order_items
  GROUP BY order_id
) i ON i.order_id = o.id;

-- Un pedido cuenta en el trimestre de su fecha de pedido, cuando ya se recibió.
CREATE OR REPLACE VIEW v_program_progress WITH (security_invoker = true) AS
SELECT
  p.id,
  p.business_id,
  p.starts_on,
  p.ends_on,
  p.levels,
  p.goal_points,
  p.is_confirmed,
  o.ordered_points,
  o.pending_points,
  a.adjusted_points,
  s.sold_points,
  s.sold_items_without_points
FROM program_periods p
CROSS JOIN LATERAL (
  SELECT
    COALESCE(SUM(vo.points) FILTER (WHERE vo.status = 'received'), 0) AS ordered_points,
    COALESCE(SUM(vo.points) FILTER (WHERE vo.status = 'pending'), 0) AS pending_points
  FROM v_supplier_orders vo
  WHERE vo.business_id = p.business_id AND vo.order_date BETWEEN p.starts_on AND p.ends_on
) o
CROSS JOIN LATERAL (
  SELECT COALESCE(SUM(pa.points), 0) AS adjusted_points
  FROM point_adjustments pa
  WHERE pa.business_id = p.business_id AND pa.adjusted_on BETWEEN p.starts_on AND p.ends_on
) a
CROSS JOIN LATERAL (
  SELECT
    COALESCE(SUM(si.quantity * si.unit_points), 0) AS sold_points,
    COUNT(*) FILTER (WHERE si.unit_points IS NULL)::INTEGER AS sold_items_without_points
  FROM sales sa
  JOIN sale_items si ON si.sale_id = sa.id
  WHERE sa.business_id = p.business_id
    AND sa.sale_date BETWEEN p.starts_on AND p.ends_on
    AND sa.deleted_at IS NULL
    AND sa.status <> 'cancelled'
) s;

REVOKE ALL ON v_supplier_orders, v_program_progress FROM anon;
GRANT SELECT ON v_supplier_orders, v_program_progress TO authenticated, service_role;

-- 5. RECIBIR
-- Suma existencias y recalcula el costo promedio una sola vez: repetir la llamada no hace nada.
CREATE OR REPLACE FUNCTION receive_supplier_order(p_order_id UUID, p_received_date DATE)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_order   supplier_orders%ROWTYPE;
  v_item    RECORD;
  v_product products%ROWTYPE;
  v_stock   NUMERIC;
  v_cost    NUMERIC;
BEGIN
  SELECT * INTO v_order FROM supplier_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;
  IF v_order.status = 'received' THEN
    RETURN;
  END IF;

  -- Siempre en el mismo orden, para que dos pedidos a la vez no se bloqueen entre sí.
  FOR v_item IN
    SELECT * FROM supplier_order_items WHERE order_id = p_order_id AND product_id IS NOT NULL ORDER BY product_id
  LOOP
    SELECT * INTO v_product FROM products WHERE id = v_item.product_id FOR UPDATE;
    v_cost := v_item.unit_price * (1 - v_order.discount_percent / 100);
    v_stock := CASE WHEN v_product.track_stock THEN GREATEST(COALESCE(v_product.stock, 0), 0) ELSE 0 END;
    -- Sin existencias o sin costo conocido no hay nada que promediar.
    IF v_stock > 0 AND v_product.cost_price > 0 THEN
      v_cost := (v_stock * v_product.cost_price + v_item.quantity * v_cost) / (v_stock + v_item.quantity);
    END IF;
    -- Un costo de $0 significa "desconocido": un regalo no borra el costo que ya había.
    v_cost := COALESCE(NULLIF(ROUND(v_cost, 2), 0), v_product.cost_price);

    UPDATE products SET
      stock = CASE WHEN track_stock THEN COALESCE(stock, 0) + v_item.quantity ELSE stock END,
      cost_price = v_cost,
      points = COALESCE(points, v_item.unit_points)
    WHERE id = v_product.id;

    UPDATE supplier_order_items
    SET cost_before = v_product.cost_price, cost_after = v_cost
    WHERE id = v_item.id;
  END LOOP;

  UPDATE supplier_orders SET status = 'received', received_date = p_received_date WHERE id = p_order_id;
END;
$$;

-- DESHACER: resta existencias y puntos, y el pedido vuelve a quedar pendiente para corregirlo.
-- El costo solo vuelve al anterior si nada lo cambió después.
CREATE OR REPLACE FUNCTION undo_supplier_order_receipt(p_order_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_order supplier_orders%ROWTYPE;
  v_item  RECORD;
BEGIN
  SELECT * INTO v_order FROM supplier_orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;
  IF v_order.status = 'pending' THEN
    RETURN;
  END IF;

  FOR v_item IN
    SELECT * FROM supplier_order_items WHERE order_id = p_order_id AND product_id IS NOT NULL ORDER BY product_id
  LOOP
    UPDATE products SET
      stock = CASE WHEN track_stock THEN COALESCE(stock, 0) - v_item.quantity ELSE stock END,
      cost_price = CASE WHEN cost_price IS NOT DISTINCT FROM v_item.cost_after THEN v_item.cost_before ELSE cost_price END
    WHERE id = v_item.product_id;
  END LOOP;

  UPDATE supplier_order_items SET cost_before = NULL, cost_after = NULL WHERE order_id = p_order_id;
  UPDATE supplier_orders SET status = 'pending', received_date = NULL WHERE id = p_order_id;
END;
$$;

-- CREAR O EDITAR. El formulario elige el id, así que enviarlo dos veces no crea dos pedidos.
-- Con p_received_date también lo recibe, en la misma transacción.
CREATE OR REPLACE FUNCTION save_supplier_order(
  p_business_id      UUID,
  p_order_id         UUID,
  p_order_date       DATE,
  p_discount_percent NUMERIC,
  p_notes            TEXT,
  p_items            JSONB,
  p_received_date    DATE DEFAULT NULL
) RETURNS UUID
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_status TEXT;
  v_count  INTEGER;
BEGIN
  -- Dos pedidos a la vez no pueden tomar el mismo número.
  PERFORM pg_advisory_xact_lock(hashtextextended('supplier_orders:' || p_business_id::TEXT, 0));
  SELECT status INTO v_status FROM supplier_orders
  WHERE id = p_order_id AND business_id = p_business_id FOR UPDATE;

  IF v_status = 'received' THEN
    RAISE EXCEPTION 'order_not_editable';
  ELSIF v_status = 'pending' THEN
    UPDATE supplier_orders SET
      order_date = p_order_date,
      discount_percent = p_discount_percent,
      notes = p_notes
    WHERE id = p_order_id;
    DELETE FROM supplier_order_items WHERE order_id = p_order_id;
  ELSE
    INSERT INTO supplier_orders (id, business_id, order_number, order_date, discount_percent, notes)
    SELECT p_order_id, p_business_id, COALESCE(MAX(order_number), 0) + 1, p_order_date, p_discount_percent, p_notes
    FROM supplier_orders WHERE business_id = p_business_id;
  END IF;

  INSERT INTO supplier_order_items (order_id, product_id, position, description, quantity, unit_price, unit_points)
  SELECT p_order_id, p.id, e.n, p.name,
         (e.item->>'quantity')::NUMERIC, (e.item->>'unit_price')::NUMERIC, (e.item->>'unit_points')::NUMERIC
  FROM jsonb_array_elements(p_items) WITH ORDINALITY AS e(item, n)
  JOIN products p ON p.id = (e.item->>'product_id')::UUID AND p.business_id = p_business_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  IF v_count = 0 OR v_count <> jsonb_array_length(p_items) THEN
    RAISE EXCEPTION 'order_product_missing';
  END IF;

  IF p_received_date IS NOT NULL THEN
    PERFORM receive_supplier_order(p_order_id, p_received_date);
  END IF;
  RETURN p_order_id;
END;
$$;

REVOKE ALL ON FUNCTION receive_supplier_order(UUID, DATE) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION undo_supplier_order_receipt(UUID) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION save_supplier_order(UUID, UUID, DATE, NUMERIC, TEXT, JSONB, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION receive_supplier_order(UUID, DATE) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION undo_supplier_order_receipt(UUID) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION save_supplier_order(UUID, UUID, DATE, NUMERIC, TEXT, JSONB, DATE) TO authenticated, service_role;
