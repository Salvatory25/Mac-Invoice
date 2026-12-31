-- ============================================================================
-- Mac-Invoice — Migration 0005: Storage Bucket & Tenant-Scoped Asset Policies
-- ============================================================================

INSERT INTO storage.buckets (id, name, public)
VALUES ('business-assets', 'business-assets', TRUE)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "business_assets_public_read" ON storage.objects;
CREATE POLICY "business_assets_public_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'business-assets');

DROP POLICY IF EXISTS "business_assets_tenant_upload" ON storage.objects;
CREATE POLICY "business_assets_tenant_upload"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'business-assets'
    AND public.is_business_member((storage.foldername(name))[1]::uuid)
  );

DROP POLICY IF EXISTS "business_assets_tenant_update" ON storage.objects;
CREATE POLICY "business_assets_tenant_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND public.is_business_member((storage.foldername(name))[1]::uuid)
  );

DROP POLICY IF EXISTS "business_assets_tenant_delete" ON storage.objects;
CREATE POLICY "business_assets_tenant_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'business-assets'
    AND public.is_business_member((storage.foldername(name))[1]::uuid)
  );
