-- ============================================================
-- SeguimientoPro — Migración 023: movimientos de inventario
-- Entradas y salidas con motivo, y actualización automática del stock.
-- ============================================================

CREATE TABLE IF NOT EXISTS inventory_movements (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  product_id   UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  type         TEXT NOT NULL CHECK (type IN ('entrada', 'salida')),
  reason       TEXT NOT NULL CHECK (reason IN ('compra', 'venta', 'pedido', 'muestra', 'regalo', 'uso_personal', 'perdida', 'ajuste')),
  quantity     NUMERIC(12,2) NOT NULL CHECK (quantity > 0),
  notes        TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE inventory_movements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS inventory_movements_policy ON inventory_movements;
CREATE POLICY inventory_movements_policy ON inventory_movements FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_inventory_movements_business ON inventory_movements(business_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_product ON inventory_movements(product_id);

-- Ajustar el stock del producto al registrar un movimiento (solo si controla inventario).
CREATE OR REPLACE FUNCTION apply_inventory_movement()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.type = 'salida' THEN
    IF (SELECT COALESCE(stock, 0) FROM products WHERE id = NEW.product_id AND track_stock = TRUE) < NEW.quantity THEN
      RAISE EXCEPTION 'No hay suficiente stock para esta salida';
    END IF;
    UPDATE products SET stock = stock - NEW.quantity, updated_at = NOW()
    WHERE id = NEW.product_id AND track_stock = TRUE;
  ELSE
    UPDATE products SET stock = COALESCE(stock, 0) + NEW.quantity, updated_at = NOW()
    WHERE id = NEW.product_id AND track_stock = TRUE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_inventory_movement ON inventory_movements;
CREATE TRIGGER trg_inventory_movement
  BEFORE INSERT ON inventory_movements
  FOR EACH ROW EXECUTE FUNCTION apply_inventory_movement();
