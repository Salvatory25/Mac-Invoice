-- ============================================================================
-- Mac-Invoice — Migration 0009: Explicit Schema & Table Grants for Supabase Roles
-- RLS remains enabled and strictly enforced on every table (0002_rls_and_security.sql).
-- These grants allow PostgREST (`authenticated` / `anon`) to evaluate RLS policies.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Authenticated users rely on PostgreSQL RLS policies on every table
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Public (anon) read access for marketing pricing & public quotation response RPC
GRANT SELECT ON public.subscription_plans, public.subscription_entitlements TO anon;
GRANT EXECUTE ON FUNCTION public.respond_to_public_quotation(TEXT, TEXT, TEXT) TO anon;

-- Service role (Edge Functions only)
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL ON ALL FUNCTIONS IN SCHEMA public TO service_role;

-- Default privileges for future tables/functions
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO service_role;
