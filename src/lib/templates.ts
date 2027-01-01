import type { TemplateStyle } from '@/types/database';

export interface DocumentTemplateMeta {
  id: TemplateStyle;
  name: string;
  subtitle: string;
  primary: string;
  accent: string;
  surface: string;
}

export const DOCUMENT_TEMPLATES: DocumentTemplateMeta[] = [
  {
    id: 'royal_violet',
    name: 'Royal Violet',
    subtitle: 'Clean white with violet table & Total Due box',
    primary: '#5b5096',
    accent: '#7c6ec4',
    surface: '#ffffff',
  },
  {
    id: 'charcoal_gold',
    name: 'Charcoal & Gold',
    subtitle: 'Dark charcoal banner with golden-yellow header',
    primary: '#3d3d3d',
    accent: '#f5c518',
    surface: '#ffffff',
  },
  {
    id: 'corporate_navy',
    name: 'Corporate Navy',
    subtitle: 'Left navy vertical bar & steel-blue total column',
    primary: '#1c4168',
    accent: '#2c6aa0',
    surface: '#ffffff',
  },
  {
    id: 'geometric_amber',
    name: 'Geometric Indigo',
    subtitle: 'Artisan indigo-amber left pattern & grand total pill',
    primary: '#504a93',
    accent: '#f5b82e',
    surface: '#ffffff',
  },
  {
    id: 'cobalt_yellow',
    name: 'Cobalt & Sun',
    subtitle: 'Cobalt frame with bright yellow header & callout',
    primary: '#4a62a8',
    accent: '#f2cf57',
    surface: '#4a62a8',
  },
];

export function normalizeTemplateStyle(style?: TemplateStyle | null): TemplateStyle {
  if (!style) return 'royal_violet';
  if (
    style === 'royal_violet' ||
    style === 'charcoal_gold' ||
    style === 'corporate_navy' ||
    style === 'geometric_amber' ||
    style === 'cobalt_yellow'
  ) {
    return style;
  }
  if (style === 'executive_slate') return 'charcoal_gold';
  if (style === 'modern_minimal') return 'royal_violet';
  return 'corporate_navy';
}
