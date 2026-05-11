-- ============================================================
-- Fix security linter warnings (May 2026)
-- ============================================================

-- ------------------------------------------------------------
-- 1. handle_new_user() — trigger function, must NOT be callable
--    via RPC by anon or authenticated users.
-- ------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM authenticated;

-- ------------------------------------------------------------
-- 2. is_admin() — switch from SECURITY DEFINER to SECURITY
--    INVOKER so it runs as the calling user (safe), and revoke
--    anon access.  Authenticated users can still call it;
--    it simply reads from their own profiles row.
-- ------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = (SELECT auth.uid()) AND role = 'admin'
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
GRANT  EXECUTE ON FUNCTION public.is_admin() TO authenticated;

-- ------------------------------------------------------------
-- 3. truncate_products_table() — already has an internal admin
--    role check; just revoke anon access (authenticated with
--    admin role is the only valid caller).
-- ------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.truncate_products_table() FROM anon;

-- ------------------------------------------------------------
-- 4. machinery_confirmations — replace the blanket allow_all
--    policy (USING true / WITH CHECK true for ALL) with
--    purpose-specific policies:
--      • Authenticated users may SELECT
--      • Only admins may INSERT / UPDATE / DELETE
-- ------------------------------------------------------------
DROP POLICY IF EXISTS allow_all ON public.machinery_confirmations;

-- Re-enable RLS (in case it was bypassed)
ALTER TABLE public.machinery_confirmations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "mc_select_authenticated"
  ON public.machinery_confirmations
  FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "mc_write_admin"
  ON public.machinery_confirmations
  FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = (SELECT auth.uid()) AND role = 'admin'
    )
  );
