-- ============================================================================
-- Mac-Invoice — Migration 0011: 5 Custom Document Templates + Proforma Template
-- ============================================================================

ALTER TABLE public.business_settings
  DROP CONSTRAINT IF EXISTS business_settings_default_template_style_check;

ALTER TABLE public.business_settings
  ADD CONSTRAINT business_settings_default_template_style_check
  CHECK (
    default_template_style IN (
      'royal_violet',
      'charcoal_gold',
      'corporate_navy',
      'geometric_amber',
      'cobalt_yellow',
      'classic_navy',
      'modern_minimal',
      'executive_slate'
    )
  );

ALTER TABLE public.proforma_invoices
  ADD COLUMN IF NOT EXISTS template_style TEXT NOT NULL DEFAULT 'royal_violet';
