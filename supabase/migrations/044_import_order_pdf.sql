-- ============================================================
-- SeguimientoPro — Migración 044: cargar un pedido desde el PDF de la compañía
-- 1. supplier_orders.company_order_number: el número de la orden. La misma no entra dos veces.
-- 2. supplier_order_items.from_set: sus puntos son la parte que le toca de un set, no los del producto.
-- 3. receive_supplier_order(): esos puntos repartidos no se copian al producto.
-- 4. import_supplier_order(): crea lo que falte, guarda el pedido y lo recibe, todo o nada.
-- No cambia pedidos, productos ni existencias guardados. Aplicar ANTES de publicar el código.
-- ============================================================

-- 1 y 2. COLUMNAS
ALTER TABLE supplier_orders
  ADD COLUMN IF NOT EXISTS company_order_number TEXT CHECK (length(trim(company_order_number)) > 0);
CREATE UNIQUE INDEX IF NOT EXISTS idx_supplier_orders_company_number
  ON supplier_orders(business_id, company_order_number);

ALTER TABLE supplier_order_items
  ADD COLUMN IF NOT EXISTS from_set BOOLEAN NOT NULL DEFAULT FALSE;

-- 3. RECIBIR
-- Igual que en la 031, salvo por los puntos repartidos de un set.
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
    -- Sin existencias o sin costo conocido no hay nada que promediar. Un estimado no es un costo conocido.
    IF v_stock > 0 AND v_product.cost_price > 0 AND NOT v_product.cost_is_estimated THEN
      v_cost := (v_stock * v_product.cost_price + v_item.quantity * v_cost) / (v_stock + v_item.quantity);
    END IF;
    -- Un costo de $0 significa "desconocido": un regalo no borra el costo que ya había.
    v_cost := NULLIF(ROUND(v_cost, 2), 0);

    UPDATE products SET
      stock = CASE WHEN track_stock THEN COALESCE(stock, 0) + v_item.quantity ELSE stock END,
      cost_price = COALESCE(v_cost, v_product.cost_price),
      cost_is_estimated = v_product.cost_is_estimated AND v_cost IS NULL,
      points = COALESCE(points, CASE WHEN NOT v_item.from_set THEN v_item.unit_points END)
    WHERE id = v_product.id;

    UPDATE supplier_order_items
    SET cost_before = v_product.cost_price,
        cost_before_is_estimated = v_product.cost_is_estimated,
        cost_after = COALESCE(v_cost, v_product.cost_price)
    WHERE id = v_item.id;
  END LOOP;

  UPDATE supplier_orders SET status = 'received', received_date = p_received_date WHERE id = p_order_id;
END;
$$;

-- 4. CARGAR
-- Cada línea trae product_id, o new_product {catalog_product_id, name, sku, category, price, points}.
-- link_sku le escribe el SKU a un producto que no lo tenía; track_stock empieza a controlar sus existencias.
CREATE OR REPLACE FUNCTION import_supplier_order(
  p_business_id      UUID,
  p_order_id         UUID,
  p_company_number   TEXT,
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
  v_existing UUID;
  v_item     JSONB;
  v_new      JSONB;
  v_product  UUID;
  v_items    JSONB := '[]';
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('supplier_orders:' || p_business_id::TEXT, 0));
  SELECT id INTO v_existing FROM supplier_orders
  WHERE business_id = p_business_id AND company_order_number = p_company_number;
  -- El mismo envío repetido, por ejemplo tras perder la conexión: ya quedó guardado.
  IF v_existing = p_order_id THEN
    RETURN v_existing;
  ELSIF v_existing IS NOT NULL THEN
    RAISE EXCEPTION 'order_already_imported';
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_new := NULLIF(v_item->'new_product', 'null'::JSONB);
    IF v_new IS NOT NULL THEN
      INSERT INTO products (business_id, catalog_product_id, name, sku, category, default_price, points, track_stock, stock)
      VALUES (
        p_business_id, (v_new->>'catalog_product_id')::UUID, v_new->>'name', v_new->>'sku', v_new->>'category',
        (v_new->>'price')::NUMERIC, (v_new->>'points')::NUMERIC, TRUE, 0
      )
      RETURNING id INTO v_product;
    ELSE
      v_product := (v_item->>'product_id')::UUID;
      -- Lo que llega vuelve a estar disponible, aunque se hubiera desactivado.
      UPDATE products SET
        is_active = TRUE,
        sku = COALESCE(sku, v_item->>'link_sku'),
        stock = CASE WHEN track_stock THEN stock WHEN (v_item->>'track_stock')::BOOLEAN THEN 0 ELSE stock END,
        track_stock = track_stock OR COALESCE((v_item->>'track_stock')::BOOLEAN, FALSE)
      WHERE id = v_product AND business_id = p_business_id AND deleted_at IS NULL;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'order_product_missing';
      END IF;
    END IF;
    v_items := v_items || jsonb_build_array(
      jsonb_build_object('product_id', v_product) || (v_item - 'product_id' - 'new_product')
    );
  END LOOP;

  PERFORM save_supplier_order(p_business_id, p_order_id, p_order_date, p_discount_percent, p_notes, v_items);
  UPDATE supplier_orders SET company_order_number = p_company_number WHERE id = p_order_id;
  UPDATE supplier_order_items i SET from_set = TRUE
  FROM jsonb_array_elements(v_items) e(item)
  WHERE i.order_id = p_order_id AND i.product_id = (e.item->>'product_id')::UUID AND (e.item->>'from_set')::BOOLEAN;

  IF p_received_date IS NOT NULL THEN
    PERFORM receive_supplier_order(p_order_id, p_received_date);
  END IF;
  RETURN p_order_id;
END;
$$;

REVOKE ALL ON FUNCTION import_supplier_order(UUID, UUID, TEXT, DATE, NUMERIC, TEXT, JSONB, DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION import_supplier_order(UUID, UUID, TEXT, DATE, NUMERIC, TEXT, JSONB, DATE) TO authenticated, service_role;
