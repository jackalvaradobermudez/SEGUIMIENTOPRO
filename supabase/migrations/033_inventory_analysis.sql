-- ============================================================
-- SeguimientoPro — Migración 033: análisis de inventario
-- 1. v_stock_history: todo lo que movió existencias, en una sola lista: movimientos, ventas y pedidos recibidos.
-- 2. v_product_activity: cuánto se vende cada producto y cuánto viene en camino.
-- Solo vistas: no cambia ningún dato. Aplicar ANTES de publicar el código.
-- ============================================================

-- Las ventas canceladas y los pedidos que se deshacen devuelven sus existencias, así que no aparecen.
CREATE OR REPLACE VIEW v_stock_history WITH (security_invoker = true) AS
SELECT
  m.id,
  m.business_id,
  m.product_id,
  m.created_at AS happened_at,
  (m.created_at AT TIME ZONE b.timezone)::DATE AS day,
  'movimiento' AS source,
  m.reason,
  CASE WHEN m.type = 'entrada' THEN m.quantity ELSE -m.quantity END AS change,
  m.notes,
  NULL::UUID AS document_id,
  NULL::INTEGER AS document_number
FROM inventory_movements m
JOIN businesses b ON b.id = m.business_id
UNION ALL
SELECT
  i.id, s.business_id, i.product_id, i.created_at, s.sale_date, 'venta', 'venta', -i.quantity, NULL, s.id, s.sale_number
FROM sale_items i
JOIN sales s ON s.id = i.sale_id
WHERE i.product_id IS NOT NULL AND s.deleted_at IS NULL AND s.status <> 'cancelled'
UNION ALL
SELECT
  -- De un pedido solo se sabe el día en que llegó.
  i.id, o.business_id, i.product_id, (o.received_date + TIME '12:00') AT TIME ZONE b.timezone, o.received_date,
  'pedido', 'pedido', i.quantity, NULL, o.id, o.order_number
FROM supplier_order_items i
JOIN supplier_orders o ON o.id = i.order_id
JOIN businesses b ON b.id = o.business_id
WHERE i.product_id IS NOT NULL AND o.status = 'received';

CREATE OR REPLACE VIEW v_product_activity WITH (security_invoker = true) AS
SELECT
  p.business_id,
  p.id AS product_id,
  COALESCE(v.sold_30, 0) AS sold_30,
  COALESCE(v.sold_90, 0) AS sold_90,
  v.last_sale_date,
  COALESCE(o.incoming, 0) AS incoming
FROM products p
JOIN businesses b ON b.id = p.business_id
LEFT JOIN LATERAL (
  SELECT
    SUM(i.quantity) FILTER (WHERE s.sale_date > d.today - 30) AS sold_30,
    SUM(i.quantity) FILTER (WHERE s.sale_date > d.today - 90) AS sold_90,
    MAX(s.sale_date) AS last_sale_date
  FROM (SELECT (NOW() AT TIME ZONE b.timezone)::DATE AS today) d
  CROSS JOIN sale_items i
  JOIN sales s ON s.id = i.sale_id
  WHERE i.product_id = p.id AND s.deleted_at IS NULL AND s.status <> 'cancelled'
) v ON TRUE
LEFT JOIN LATERAL (
  SELECT SUM(i.quantity) AS incoming
  FROM supplier_order_items i JOIN supplier_orders so ON so.id = i.order_id
  WHERE i.product_id = p.id AND so.status = 'pending'
) o ON TRUE
WHERE p.deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_sale_items_product ON sale_items(product_id);

REVOKE ALL ON v_stock_history, v_product_activity FROM anon;
GRANT SELECT ON v_stock_history, v_product_activity TO authenticated, service_role;
