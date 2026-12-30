-- ============================================================
-- SeguimientoPro — Migración 031: costos estimados y listas de precios
-- 1. products.cost_is_estimated: el costo se calculó con el descuento y no con un pedido.
--    Al recibir un pedido real, su costo lo reemplaza; no se promedia con un estimado.
-- 2. estimate_product_costs(): costo = precio menos descuento, solo donde no hay un costo real.
-- 3. platform_admins y apply_catalog_list(): quién puede cargar la lista de la compañía, y cómo se aplica.
-- 4. v_catalog_changes y resolve_catalog_changes(): cada negocio acepta o rechaza los precios nuevos.
-- No cambia precios, costos, puntos ni existencias que ya estén escritos.
-- Aplicar ANTES de publicar el código: las pantallas de productos leen las columnas nuevas.
-- ============================================================

-- 1. COSTOS ESTIMADOS
ALTER TABLE products
  ADD COLUMN IF NOT EXISTS cost_is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  -- Lo último de la lista que el negocio aceptó o rechazó. Si la ficha cambia, hay algo por decidir.
  ADD COLUMN IF NOT EXISTS catalog_price  NUMERIC(15,2),
  ADD COLUMN IF NOT EXISTS catalog_points NUMERIC(10,2);

ALTER TABLE supplier_order_items
  ADD COLUMN IF NOT EXISTS cost_before_is_estimated BOOLEAN;

-- Sin disparadores: llenar estas columnas no es un cambio del negocio y no va en su historial.
ALTER TABLE products DISABLE TRIGGER USER;
UPDATE products p
SET catalog_price = c.default_price, catalog_points = c.points
FROM catalog_products c
WHERE c.id = p.catalog_product_id AND p.catalog_price IS NULL;
ALTER TABLE products ENABLE TRIGGER USER;

-- Un producto que nace de una ficha empieza al día con ella.
CREATE OR REPLACE FUNCTION set_product_catalog_values()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.catalog_product_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.catalog_product_id IS DISTINCT FROM OLD.catalog_product_id) THEN
    SELECT default_price, points INTO NEW.catalog_price, NEW.catalog_points
    FROM catalog_products WHERE id = NEW.catalog_product_id;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_product_catalog_values ON products;
CREATE TRIGGER trg_product_catalog_values
  BEFORE INSERT OR UPDATE OF catalog_product_id ON products
  FOR EACH ROW EXECUTE FUNCTION set_product_catalog_values();

-- La venta recuerda si el costo que copió era un estimado.
CREATE OR REPLACE FUNCTION set_sale_item_cost()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.unit_cost IS NULL AND NEW.product_id IS NOT NULL THEN
    SELECT NULLIF(cost_price, 0), cost_is_estimated AND cost_price > 0
    INTO NEW.unit_cost, NEW.cost_is_estimated
    FROM products WHERE id = NEW.product_id;
    NEW.cost_is_estimated := COALESCE(NEW.cost_is_estimated, FALSE);
  END IF;
  RETURN NEW;
END;
$$;

-- Igual que en la 019, salvo por los costos estimados.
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
      points = COALESCE(points, v_item.unit_points)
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
      cost_price = CASE WHEN cost_price IS NOT DISTINCT FROM v_item.cost_after THEN v_item.cost_before ELSE cost_price END,
      cost_is_estimated = CASE
        WHEN cost_price IS NOT DISTINCT FROM v_item.cost_after THEN COALESCE(v_item.cost_before_is_estimated, FALSE)
        ELSE cost_is_estimated
      END
    WHERE id = v_item.product_id;
  END LOOP;

  UPDATE supplier_order_items
  SET cost_before = NULL, cost_after = NULL, cost_before_is_estimated = NULL
  WHERE order_id = p_order_id;
  UPDATE supplier_orders SET status = 'pending', received_date = NULL WHERE id = p_order_id;
END;
$$;

-- 2. ESTIMAR
-- Repetirla con otro descuento corrige los estimados y nunca toca un costo real.
-- Lo que da 0 puntos (muestras, material, accesorios) no entra: la compañía no suele darle descuento.
CREATE OR REPLACE FUNCTION estimate_product_costs(p_business_id UUID, p_discount_percent NUMERIC)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF p_discount_percent IS NULL OR p_discount_percent <= 0 OR p_discount_percent >= 100 THEN
    RAISE EXCEPTION 'invalid_discount';
  END IF;
  UPDATE products
  SET cost_price = ROUND(default_price * (1 - p_discount_percent / 100), 2), cost_is_estimated = TRUE
  WHERE business_id = p_business_id
    AND deleted_at IS NULL
    AND default_price > 0
    AND points IS DISTINCT FROM 0
    AND (COALESCE(cost_price, 0) = 0 OR cost_is_estimated);
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION estimate_product_costs(UUID, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION estimate_product_costs(UUID, NUMERIC) TO authenticated, service_role;

-- 3. LISTA DE LA COMPAÑÍA
-- El catálogo es de todos los negocios: solo lo cambia quien administra la plataforma.
-- Se agrega a mano desde Supabase; nadie puede agregarse desde la app.
CREATE TABLE IF NOT EXISTS platform_admins (
  user_id    UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE platform_admins ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS platform_admins_select_own ON platform_admins;
CREATE POLICY platform_admins_select_own ON platform_admins FOR SELECT
  TO authenticated USING (user_id = auth.uid());
REVOKE ALL ON platform_admins FROM anon, authenticated;
GRANT SELECT ON platform_admins TO authenticated;
GRANT ALL ON platform_admins TO service_role;

-- Cada lista aplicada, con los valores anteriores para poder volver atrás.
CREATE TABLE IF NOT EXISTS catalog_lists (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applied_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  changes    JSONB NOT NULL
);
ALTER TABLE catalog_lists ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS catalog_lists_select_admin ON catalog_lists;
CREATE POLICY catalog_lists_select_admin ON catalog_lists FOR SELECT
  TO authenticated USING (EXISTS (SELECT 1 FROM platform_admins WHERE user_id = auth.uid()));
REVOKE ALL ON catalog_lists FROM anon, authenticated;
GRANT SELECT ON catalog_lists TO authenticated;
GRANT ALL ON catalog_lists TO service_role;

-- Aplica justo lo que se aprobó en la vista previa, todo o nada.
--   p_updates: [{id, old_price, old_points, price, points}]
--   p_added:   [{sku, name, category, price, points}]
--   p_left, p_back: fichas que salen de la lista y fichas que vuelven.
CREATE OR REPLACE FUNCTION apply_catalog_list(p_updates JSONB, p_added JSONB, p_left UUID[], p_back UUID[])
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM platform_admins WHERE user_id = auth.uid()) THEN
    RAISE EXCEPTION 'not_allowed';
  END IF;
  -- Dos listas a la vez se aplican una después de la otra.
  PERFORM pg_advisory_xact_lock(hashtext('apply_catalog_list'));

  IF EXISTS (
    SELECT 1 FROM jsonb_to_recordset(p_updates) AS u(price NUMERIC, points NUMERIC)
    WHERE u.price IS NULL OR u.price <= 0 OR u.points < 0
    UNION ALL
    SELECT 1 FROM jsonb_to_recordset(p_added) AS a(sku TEXT, name TEXT, price NUMERIC, points NUMERIC)
    WHERE a.price IS NULL OR a.price <= 0 OR a.points < 0
       OR COALESCE(TRIM(a.sku), '') = '' OR COALESCE(TRIM(a.name), '') = ''
  ) THEN
    RAISE EXCEPTION 'invalid_list';
  END IF;

  UPDATE catalog_products c
  SET default_price = u.price, points = u.points
  FROM jsonb_to_recordset(p_updates)
    AS u(id UUID, old_price NUMERIC, old_points NUMERIC, price NUMERIC, points NUMERIC)
  WHERE c.id = u.id AND c.default_price = u.old_price AND c.points IS NOT DISTINCT FROM u.old_points;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  -- Alguien cambió una ficha después de la vista previa.
  IF v_count <> jsonb_array_length(p_updates) OR EXISTS (
    SELECT 1 FROM catalog_products c JOIN jsonb_to_recordset(p_added) AS a(sku TEXT) ON a.sku = c.sku
  ) THEN
    RAISE EXCEPTION 'catalog_changed';
  END IF;

  INSERT INTO catalog_products (sku, name, category, default_price, points)
  SELECT TRIM(a.sku), TRIM(a.name), NULLIF(TRIM(a.category), ''), a.price, a.points
  FROM jsonb_to_recordset(p_added) AS a(sku TEXT, name TEXT, category TEXT, price NUMERIC, points NUMERIC);

  UPDATE catalog_products SET is_current = FALSE WHERE id = ANY (p_left);
  UPDATE catalog_products SET is_current = TRUE WHERE id = ANY (p_back);

  INSERT INTO catalog_lists (applied_by, changes)
  VALUES (auth.uid(), jsonb_build_object('updates', p_updates, 'added', p_added, 'left', to_jsonb(p_left), 'back', to_jsonb(p_back)));
END;
$$;

REVOKE ALL ON FUNCTION apply_catalog_list(JSONB, JSONB, UUID[], UUID[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION apply_catalog_list(JSONB, JSONB, UUID[], UUID[]) TO authenticated, service_role;

-- 4. PRECIOS NUEVOS EN CADA NEGOCIO
-- Productos cuya ficha cambió desde la última vez que el negocio decidió.
CREATE OR REPLACE VIEW v_catalog_changes WITH (security_invoker = true) AS
SELECT
  p.id AS product_id,
  p.business_id,
  p.name,
  p.sku,
  p.default_price AS price,
  p.points,
  p.catalog_price AS old_catalog_price,
  c.default_price AS new_price,
  COALESCE(c.points, p.points) AS new_points,
  COALESCE(p.image_url, c.image_url) AS image_url
FROM products p
JOIN catalog_products c ON c.id = p.catalog_product_id
WHERE p.deleted_at IS NULL
  AND (
    (p.catalog_price IS DISTINCT FROM c.default_price AND p.default_price <> c.default_price)
    OR (p.catalog_points IS DISTINCT FROM c.points AND c.points IS NOT NULL AND p.points IS DISTINCT FROM c.points)
  );

REVOKE ALL ON v_catalog_changes FROM anon;
GRANT SELECT ON v_catalog_changes TO authenticated, service_role;

-- Acepta (precio y puntos de la ficha) o deja los suyos. En los dos casos no se vuelve a preguntar por ese cambio.
CREATE OR REPLACE FUNCTION resolve_catalog_changes(p_business_id UUID, p_product_ids UUID[], p_accept BOOLEAN)
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
BEGIN
  UPDATE products p
  SET default_price = CASE WHEN p_accept THEN c.default_price ELSE p.default_price END,
      points = CASE WHEN p_accept THEN COALESCE(c.points, p.points) ELSE p.points END,
      catalog_price = c.default_price,
      catalog_points = c.points
  FROM catalog_products c
  WHERE c.id = p.catalog_product_id
    AND p.business_id = p_business_id
    AND p.id = ANY (p_product_ids)
    AND p.deleted_at IS NULL;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION resolve_catalog_changes(UUID, UUID[], BOOLEAN) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION resolve_catalog_changes(UUID, UUID[], BOOLEAN) TO authenticated, service_role;
