-- ============================================================
-- SeguimientoPro — Migración 040: unidad de una directora
-- 1. unit_members y unit_member_months: integrantes que la directora escribe, con sus puntos a mano.
-- 2. unit_links: permiso de una consultora para que su directora vea su actividad.
--    Solo lo da ella, desde su propia cuenta, y lo retira cuando quiera. La fila queda como constancia.
-- 3. Funciones: única vía por la que la directora ve datos de otra cuenta. Devuelven puntos por mes y
--    fechas del programa; nunca clientas, ventas, cobros, productos ni montos.
-- No abre ninguna tabla existente ni cambia datos anteriores.
-- El número salta a 040 porque otras ramas en curso usan los anteriores.
-- ============================================================

-- 1. INTEGRANTES
CREATE TABLE IF NOT EXISTS unit_members (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    business_id    UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    name           TEXT NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 80),
    -- Las dos fechas sirven para el estatus de quien no comparte su cuenta.
    joined_on      DATE,
    last_active_on DATE,
    -- Va en el enlace de invitación. Cambia al usarse, así un enlace viejo no sirve dos veces.
    invite_token   UUID NOT NULL DEFAULT gen_random_uuid() UNIQUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_unit_members_business ON unit_members(business_id);

CREATE TABLE IF NOT EXISTS unit_member_months (
    member_id UUID NOT NULL REFERENCES unit_members(id) ON DELETE CASCADE,
    month     DATE NOT NULL CHECK (EXTRACT(DAY FROM month) = 1),
    points    NUMERIC(12,2) NOT NULL CHECK (points >= 0),
    PRIMARY KEY (member_id, month)
);

ALTER TABLE unit_members       ENABLE ROW LEVEL SECURITY;
ALTER TABLE unit_member_months ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unit_members, unit_member_months FROM anon, authenticated;
GRANT SELECT, DELETE ON unit_members TO authenticated;
GRANT INSERT (business_id, name, joined_on, last_active_on), UPDATE (name, joined_on, last_active_on)
  ON unit_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON unit_member_months TO authenticated;
GRANT ALL ON unit_members, unit_member_months TO service_role;

DROP POLICY IF EXISTS unit_members_policy ON unit_members;
CREATE POLICY unit_members_policy ON unit_members FOR ALL
  USING (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()))
  WITH CHECK (business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS unit_member_months_policy ON unit_member_months;
CREATE POLICY unit_member_months_policy ON unit_member_months FOR ALL
  USING (member_id IN (SELECT m.id FROM unit_members m JOIN businesses b ON b.id = m.business_id WHERE b.user_id = auth.uid()))
  WITH CHECK (member_id IN (SELECT m.id FROM unit_members m JOIN businesses b ON b.id = m.business_id WHERE b.user_id = auth.uid()));

-- 2. PERMISOS
CREATE TABLE IF NOT EXISTS unit_links (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    -- Se borra la integrante, no la constancia.
    member_id          UUID REFERENCES unit_members(id) ON DELETE SET NULL,
    leader_business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    member_business_id UUID NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
    -- Lo que la consultora leyó al aceptar.
    consent_text       TEXT NOT NULL,
    accepted_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at         TIMESTAMPTZ,
    CHECK (leader_business_id <> member_business_id)
);
-- Una consultora está en una sola unidad, y cada integrante es una sola cuenta.
CREATE UNIQUE INDEX IF NOT EXISTS idx_unit_links_member_business ON unit_links(member_business_id) WHERE revoked_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS idx_unit_links_member ON unit_links(member_id) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_unit_links_leader ON unit_links(leader_business_id);

-- Sin políticas: nadie la lee ni la escribe desde la app, solo las funciones de abajo.
ALTER TABLE unit_links ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON unit_links FROM anon, authenticated;
GRANT ALL ON unit_links TO service_role;

-- Quitar una integrante también termina su permiso.
CREATE OR REPLACE FUNCTION revoke_unit_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE unit_links SET revoked_at = NOW() WHERE member_id = OLD.id AND revoked_at IS NULL;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION revoke_unit_link() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_unit_members_revoke ON unit_members;
CREATE TRIGGER trg_unit_members_revoke
  BEFORE DELETE ON unit_members
  FOR EACH ROW EXECUTE FUNCTION revoke_unit_link();

-- 3. FUNCIONES
-- Quién invita, para la página del enlace. El token es la credencial.
CREATE OR REPLACE FUNCTION get_unit_invite(p_token UUID)
RETURNS TABLE (leader_name TEXT, member_name TEXT, is_own BOOLEAN)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT b.name::TEXT, m.name, b.user_id IS NOT DISTINCT FROM auth.uid()
  FROM unit_members m
  JOIN businesses b ON b.id = m.business_id AND b.deleted_at IS NULL
  WHERE m.invite_token = p_token;
$$;

CREATE OR REPLACE FUNCTION accept_unit_invite(p_token UUID, p_consent_text TEXT)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_member   unit_members%ROWTYPE;
  v_business UUID;
BEGIN
  SELECT id INTO v_business FROM businesses WHERE user_id = auth.uid() AND deleted_at IS NULL;
  IF v_business IS NULL THEN
    RAISE EXCEPTION 'unit_no_business';
  END IF;

  SELECT * INTO v_member FROM unit_members WHERE invite_token = p_token FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'unit_invite_invalid';
  END IF;
  IF v_member.business_id = v_business THEN
    RAISE EXCEPTION 'unit_own_invite';
  END IF;
  IF EXISTS (SELECT 1 FROM unit_links WHERE member_business_id = v_business AND revoked_at IS NULL) THEN
    RAISE EXCEPTION 'unit_already_sharing';
  END IF;

  INSERT INTO unit_links (member_id, leader_business_id, member_business_id, consent_text)
  VALUES (v_member.id, v_member.business_id, v_business, p_consent_text);
  UPDATE unit_members SET invite_token = gen_random_uuid() WHERE id = v_member.id;
END;
$$;

-- Con quién comparte la consultora que pregunta.
CREATE OR REPLACE FUNCTION get_my_unit()
RETURNS TABLE (leader_name TEXT, accepted_at TIMESTAMPTZ)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT leader.name::TEXT, l.accepted_at
  FROM unit_links l
  JOIN businesses mine ON mine.id = l.member_business_id AND mine.user_id = auth.uid()
  JOIN businesses leader ON leader.id = l.leader_business_id
  WHERE l.revoked_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION leave_unit()
RETURNS VOID
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE unit_links SET revoked_at = NOW()
  WHERE revoked_at IS NULL
    AND member_business_id IN (SELECT id FROM businesses WHERE user_id = auth.uid());
$$;

-- Actividad de quienes aceptaron, solo para su directora. Los meses van sumados: no se ve cada pedido.
CREATE OR REPLACE FUNCTION get_unit_activity(p_from DATE)
RETURNS TABLE (member_id UUID, joined_on DATE, last_active_on DATE, months JSONB)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    l.member_id,
    b.company_joined_on,
    b.last_active_order_on,
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object('month', t.month, 'points', t.points, 'missing', t.missing) ORDER BY t.month)
      FROM (
        SELECT date_trunc('month', o.order_date)::DATE AS month,
               SUM(o.points) AS points,
               SUM(o.missing_points_items) > 0 AS missing
        FROM v_supplier_orders o
        WHERE o.business_id = b.id AND o.order_date >= p_from
        GROUP BY 1
      ) t
    ), '[]'::JSONB)
  FROM unit_links l
  JOIN businesses leader ON leader.id = l.leader_business_id AND leader.user_id = auth.uid() AND leader.deleted_at IS NULL
  JOIN businesses b ON b.id = l.member_business_id AND b.deleted_at IS NULL
  WHERE l.revoked_at IS NULL;
$$;

REVOKE ALL ON FUNCTION get_unit_invite(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION accept_unit_invite(UUID, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_my_unit() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION leave_unit() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION get_unit_activity(DATE) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION get_unit_invite(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION accept_unit_invite(UUID, TEXT) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_my_unit() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION leave_unit() TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION get_unit_activity(DATE) TO authenticated, service_role;
