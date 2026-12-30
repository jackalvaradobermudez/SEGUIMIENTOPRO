-- ============================================================
-- SeguimientoPro — Migración 024: historial de cambios (audit log)
-- Registra quién creó/actualizó/eliminó productos y clientes.
-- ============================================================

CREATE TABLE IF NOT EXISTS audit_log (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id  UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
  entity       TEXT NOT NULL CHECK (entity IN ('products', 'clients', 'sales')),
  entity_id    UUID NOT NULL,
  action       TEXT NOT NULL CHECK (action IN ('create', 'update', 'delete')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audit_log_policy ON audit_log;
CREATE POLICY audit_log_policy ON audit_log FOR SELECT
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

CREATE INDEX IF NOT EXISTS idx_audit_log_business ON audit_log(business_id, created_at DESC);

-- Función genérica de auditoría.
CREATE OR REPLACE FUNCTION audit_entity()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (NEW.business_id, TG_TABLE_NAME, NEW.id, 'create');
  ELSIF TG_OP = 'DELETE' THEN
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (OLD.business_id, TG_TABLE_NAME, OLD.id, 'delete');
  ELSE
    -- Para productos, ignora cambios que solo mueven el stock/updated_at
    -- (eso ya queda registrado en inventory_movements).
    IF TG_TABLE_NAME = 'products'
       AND NEW.stock IS NOT DISTINCT FROM OLD.stock
       AND NEW.points IS NOT DISTINCT FROM OLD.points
       AND NEW.updated_at IS DISTINCT FROM OLD.updated_at THEN
      RETURN NEW;
    END IF;
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (NEW.business_id, TG_TABLE_NAME, NEW.id, 'update');
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_products ON products;
CREATE TRIGGER trg_audit_products
  AFTER INSERT OR UPDATE OR DELETE ON products
  FOR EACH ROW EXECUTE FUNCTION audit_entity();

DROP TRIGGER IF EXISTS trg_audit_clients ON clients;
CREATE TRIGGER trg_audit_clients
  AFTER INSERT OR UPDATE OR DELETE ON clients
  FOR EACH ROW EXECUTE FUNCTION audit_entity();

DROP TRIGGER IF EXISTS trg_audit_sales ON sales;
CREATE TRIGGER trg_audit_sales
  AFTER INSERT OR UPDATE OR DELETE ON sales
  FOR EACH ROW EXECUTE FUNCTION audit_entity();
