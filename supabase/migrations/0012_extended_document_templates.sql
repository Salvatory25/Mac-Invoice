-- ============================================================================
-- Mac-Invoice — Migration 0012: 8 Document Templates (Obsidian Lime, Emerald, Swiss)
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
      'obsidian_lime',
      'emerald_executive',
      'minimal_slate',
      'classic_navy',
      'modern_minimal',
      'executive_slate'
    )
  );
