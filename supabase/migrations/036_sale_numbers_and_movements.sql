-- ============================================================
-- SeguimientoPro — Migración 036: numeración por negocio y movimientos que sí cuentan
-- 1. Cada negocio numera sus ventas desde la 1, como ya pasa con cotizaciones y pedidos.
-- 2. Un movimiento en un producto que no controla existencias se rechaza, en vez de guardarse sin efecto.
-- Las ventas guardadas conservan su número. Aplicar ANTES de publicar el código.
-- ============================================================

-- 1. NÚMERO DE VENTA
CREATE OR REPLACE FUNCTION set_sale_number()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  -- Dos ventas a la vez no pueden tomar el mismo número.
  PERFORM pg_advisory_xact_lock(hashtextextended('sale_numbers:' || NEW.business_id::TEXT, 0));
  SELECT COALESCE(MAX(sale_number), 0) + 1 INTO NEW.sale_number
  FROM sales WHERE business_id = NEW.business_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sale_number ON sales;
CREATE TRIGGER trg_sale_number
  BEFORE INSERT ON sales
  FOR EACH ROW EXECUTE FUNCTION set_sale_number();

ALTER TABLE sales ALTER COLUMN sale_number DROP DEFAULT;
DROP SEQUENCE IF EXISTS sales_sale_number_seq;
CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_number ON sales(business_id, sale_number);

-- 2. MOVIMIENTOS DE INVENTARIO
-- Bloquear el producto hace que dos salidas simultáneas se revisen una después de la otra.
CREATE OR REPLACE FUNCTION apply_inventory_movement()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_stock NUMERIC;
BEGIN
  SELECT COALESCE(stock, 0) INTO v_stock FROM products
  WHERE id = NEW.product_id AND business_id = NEW.business_id AND track_stock = TRUE
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'movement_stock_not_tracked';
  END IF;
  IF NEW.type = 'salida' AND v_stock < NEW.quantity THEN
    RAISE EXCEPTION 'No hay suficiente stock para esta salida';
  END IF;
  UPDATE products
  SET stock = v_stock + CASE WHEN NEW.type = 'salida' THEN -NEW.quantity ELSE NEW.quantity END, updated_at = NOW()
  WHERE id = NEW.product_id;
  RETURN NEW;
END;
$$;
