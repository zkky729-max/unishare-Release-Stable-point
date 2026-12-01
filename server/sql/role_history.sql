-- UniShare administrator role history and last-admin safeguards.
-- Review the existing Supabase schema before running this migration.
-- This file is intentionally NOT executed by the application.

CREATE TABLE IF NOT EXISTS public.role_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  old_role text,
  new_role text NOT NULL,
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT role_history_old_role_check
    CHECK (old_role IS NULL OR old_role IN ('student', 'elite_student', 'professor', 'admin')),
  CONSTRAINT role_history_new_role_check
    CHECK (new_role IN ('student', 'elite_student', 'professor', 'admin'))
);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'role_history_user_fk'
      AND conrelid = 'public.role_history'::regclass
  ) THEN
    ALTER TABLE public.role_history
      ADD CONSTRAINT role_history_user_fk
      FOREIGN KEY (user_id) REFERENCES public.profiles(user_id)
      ON DELETE SET NULL;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'role_history_changed_by_fk'
      AND conrelid = 'public.role_history'::regclass
  ) THEN
    ALTER TABLE public.role_history
      ADD CONSTRAINT role_history_changed_by_fk
      FOREIGN KEY (changed_by) REFERENCES public.profiles(user_id)
      ON DELETE SET NULL;
  END IF;
END
$$;

CREATE INDEX IF NOT EXISTS role_history_created_at_idx
  ON public.role_history (created_at DESC);

CREATE INDEX IF NOT EXISTS role_history_user_id_idx
  ON public.role_history (user_id);

CREATE INDEX IF NOT EXISTS role_history_changed_by_idx
  ON public.role_history (changed_by);

ALTER TABLE public.role_history ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.role_history FROM anon, authenticated;
GRANT SELECT ON TABLE public.role_history TO authenticated;

DROP POLICY IF EXISTS role_history_admin_read
  ON public.role_history;

CREATE POLICY role_history_admin_read
  ON public.role_history
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.profiles AS viewer
      WHERE viewer.user_id = auth.uid()
        AND viewer.role = 'admin'
    )
  );

-- Serialize role changes and administrator deletions at the database level.
CREATE OR REPLACE FUNCTION public.unishare_guard_last_admin()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  admin_count bigint;
BEGIN
  IF TG_OP = 'UPDATE'
     AND OLD.role = 'admin'
     AND NEW.role IS DISTINCT FROM OLD.role THEN
    PERFORM pg_advisory_xact_lock(hashtext('unishare:last-admin-guard'));

    SELECT count(*)
      INTO admin_count
      FROM public.profiles
      WHERE role = 'admin';

    IF admin_count <= 1 AND NEW.role <> 'admin' THEN
      RAISE EXCEPTION 'LAST_ADMIN_PROTECTED'
        USING ERRCODE = 'P0001';
    END IF;
  ELSIF TG_OP = 'DELETE' AND OLD.role = 'admin' THEN
    PERFORM pg_advisory_xact_lock(hashtext('unishare:last-admin-guard'));

    SELECT count(*)
      INTO admin_count
      FROM public.profiles
      WHERE role = 'admin';

    IF admin_count <= 1 THEN
      RAISE EXCEPTION 'LAST_ADMIN_PROTECTED'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_guard_last_admin
  ON public.profiles;

CREATE TRIGGER profiles_guard_last_admin
BEFORE UPDATE OF role OR DELETE
ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.unishare_guard_last_admin();

-- This RPC makes the role update and its audit record one database transaction.
CREATE OR REPLACE FUNCTION public.admin_update_user_role(
  p_user_id uuid,
  p_new_role text,
  p_changed_by uuid
)
RETURNS SETOF public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  previous_role text;
BEGIN
  IF p_new_role NOT IN ('student', 'elite_student', 'professor', 'admin') THEN
    RAISE EXCEPTION 'INVALID_ROLE';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('unishare:last-admin-guard'));

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE user_id = p_changed_by
      AND role = 'admin'
  ) THEN
    RAISE EXCEPTION 'ADMIN_ACTOR_REQUIRED';
  END IF;

  SELECT role
    INTO previous_role
    FROM public.profiles
    WHERE user_id = p_user_id
    FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_PROFILE_NOT_FOUND';
  END IF;

  IF previous_role = 'admin' AND p_new_role <> 'admin' THEN
    IF (
      SELECT count(*)
      FROM public.profiles
      WHERE role = 'admin'
    ) <= 1 THEN
      RAISE EXCEPTION 'LAST_ADMIN_PROTECTED'
        USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF previous_role IS DISTINCT FROM p_new_role THEN
    UPDATE public.profiles
      SET role = p_new_role
      WHERE user_id = p_user_id;

    INSERT INTO public.role_history (
      user_id,
      old_role,
      new_role,
      changed_by
    )
    VALUES (
      p_user_id,
      previous_role,
      p_new_role,
      p_changed_by
    );
  END IF;

  RETURN QUERY
    SELECT *
    FROM public.profiles
    WHERE user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.admin_update_user_role(uuid, text, uuid)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.admin_update_user_role(uuid, text, uuid)
  TO service_role;
