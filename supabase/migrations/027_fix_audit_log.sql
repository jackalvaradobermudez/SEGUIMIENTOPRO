-- ============================================================
-- SeguimientoPro — Migración 027: arregla el historial de cambios (024)
-- La función de la 024 impedía guardar desde la app:
--   · audit_log solo tiene política de lectura, así que crear clientes, productos o ventas fallaba por RLS.
--   · leía NEW.stock también en clientes y ventas, que no tienen esa columna, y editarlos fallaba.
--   · descartaba los cambios de precio, nombre y costo de un producto.
-- No depende del código: se puede aplicar antes de publicarlo.
-- ============================================================

CREATE OR REPLACE FUNCTION audit_entity()
RETURNS TRIGGER
LANGUAGE plpgsql
-- Escribe como dueña de la tabla: nadie puede insertar en el historial a mano.
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (NEW.business_id, TG_TABLE_NAME, NEW.id, 'create');
  ELSIF TG_OP = 'DELETE' THEN
    -- Al borrar una cuenta, el negocio ya no existe y no hay dónde guardar el historial.
    IF EXISTS (SELECT 1 FROM businesses WHERE id = OLD.business_id) THEN
      INSERT INTO audit_log (business_id, entity, entity_id, action)
      VALUES (OLD.business_id, TG_TABLE_NAME, OLD.id, 'delete');
    END IF;
  -- Las existencias ya quedan en inventory_movements; lo demás sí es un cambio.
  ELSIF to_jsonb(NEW) - 'stock' - 'updated_at' IS DISTINCT FROM to_jsonb(OLD) - 'stock' - 'updated_at' THEN
    INSERT INTO audit_log (business_id, entity, entity_id, action)
    VALUES (NEW.business_id, TG_TABLE_NAME, NEW.id, 'update');
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

REVOKE EXECUTE ON FUNCTION audit_entity() FROM PUBLIC, anon, authenticated;
