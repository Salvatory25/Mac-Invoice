import { useState } from 'react';
import { Upload, Save } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import {
  updateBusinessProfile,
  updateBusinessSettings,
  uploadBusinessLogo,
} from '@/services/coreService';
import { SUPPORTED_CURRENCIES } from '@/lib/money';
import type { TemplateStyle } from '@/types/database';
import { PageHeader } from '@/components/ui/Feedback';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Input, Select, Textarea } from '@/components/ui/FormControls';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/components/ui/Toast';

export function SettingsPage() {
  const { activeBusiness, businessSettings, refreshContext, can } = useAuth();
  const { toast } = useToast();
  const readOnly = !can('settings.manage');

  const [savingProfile, setSavingProfile] = useState(false);
  const [savingDocs, setSavingDocs] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  const [biz, setBiz] = useState({
    name: activeBusiness?.name ?? '',
    email: activeBusiness?.email ?? '',
    phone: activeBusiness?.phone ?? '',
    website: activeBusiness?.website ?? '',
    address_line1: activeBusiness?.address_line1 ?? '',
    city: activeBusiness?.city ?? '',
    country: activeBusiness?.country ?? 'Tanzania',
    tin_number: activeBusiness?.tin_number ?? '',
    vrn_number: activeBusiness?.vrn_number ?? '',
    default_currency: activeBusiness?.default_currency ?? 'TZS',
    timezone: activeBusiness?.timezone ?? 'Africa/Dar_es_Salaam',
    language: activeBusiness?.language ?? 'en',
  });

  const [docSettings, setDocSettings] = useState({
    invoice_prefix: businessSettings?.invoice_prefix ?? 'INV',
    quotation_prefix: businessSettings?.quotation_prefix ?? 'QTN',
    proforma_prefix: businessSettings?.proforma_prefix ?? 'PRO',
    receipt_prefix: businessSettings?.receipt_prefix ?? 'RCT',
    credit_note_prefix: businessSettings?.credit_note_prefix ?? 'CRN',
    delivery_note_prefix: businessSettings?.delivery_note_prefix ?? 'DLN',
    default_tax_name: businessSettings?.default_tax_name ?? 'VAT',
    default_tax_rate: String(businessSettings?.default_tax_rate ?? 18),
    default_payment_terms_days: String(businessSettings?.default_payment_terms_days ?? 14),
    default_payment_instructions: businessSettings?.default_payment_instructions ?? '',
    default_terms_and_conditions: businessSettings?.default_terms_and_conditions ?? '',
    default_footer_note: businessSettings?.default_footer_note ?? '',
    authorized_signature_name: businessSettings?.authorized_signature_name ?? '',
    authorized_signature_title: businessSettings?.authorized_signature_title ?? '',
    brand_primary_color: businessSettings?.brand_primary_color ?? '#0b1d3a',
    default_template_style: (businessSettings?.default_template_style ?? 'classic_navy') as TemplateStyle,
  });

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setSavingProfile(true);
    try {
      await updateBusinessProfile(activeBusiness.id, {
        ...biz,
        language: biz.language as 'en' | 'sw',
      });
      await refreshContext();
      toast({ variant: 'success', title: 'Business profile saved' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveDocSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBusiness) return;
    setSavingDocs(true);
    try {
      await updateBusinessSettings(activeBusiness.id, {
        ...docSettings,
        default_tax_rate: Number(docSettings.default_tax_rate) || 0,
        default_payment_terms_days: Number(docSettings.default_payment_terms_days) || 0,
      });
      await refreshContext();
      toast({ variant: 'success', title: 'Document & template settings saved' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Save failed',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSavingDocs(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeBusiness) return;
    setUploadingLogo(true);
    try {
      const logoUrl = await uploadBusinessLogo(activeBusiness.id, file);
      await updateBusinessProfile(activeBusiness.id, { logo_url: logoUrl });
      await refreshContext();
      toast({ variant: 'success', title: 'Logo updated' });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Logo upload failed',
        message: err instanceof Error ? err.message : 'Ensure the business-assets bucket exists in Supabase Storage.',
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Settings"
        description="Configure your business identity, tax rates, document numbering, branding, and regional preferences."
      />

      {/* Profile & Branding */}
      <Card>
        <CardHeader title="Business Profile & Regional Settings" />
        <CardBody>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="flex flex-wrap items-center gap-4 border-b border-slate-100 pb-4">
              {activeBusiness?.logo_url ? (
                <img
                  src={activeBusiness.logo_url}
                  alt={activeBusiness.name}
                  className="h-14 w-14 rounded-lg border border-slate-200 object-contain p-1"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
                  Logo
                </div>
              )}
              {!readOnly ? (
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingLogo ? 'Uploading...' : 'Upload Logo (PNG/JPG)'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                </label>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Business Name"
                required
                disabled={readOnly}
                value={biz.name}
                onChange={(e) => setBiz((b) => ({ ...b, name: e.target.value }))}
              />
              <Input
                label="Business Email"
                type="email"
                disabled={readOnly}
                value={biz.email}
                onChange={(e) => setBiz((b) => ({ ...b, email: e.target.value }))}
              />
              <Input
                label="Phone"
                disabled={readOnly}
                value={biz.phone}
                onChange={(e) => setBiz((b) => ({ ...b, phone: e.target.value }))}
              />
              <Input
                label="Website"
                disabled={readOnly}
                value={biz.website}
                onChange={(e) => setBiz((b) => ({ ...b, website: e.target.value }))}
              />
              <Input
                label="Address"
                disabled={readOnly}
                value={biz.address_line1}
                onChange={(e) => setBiz((b) => ({ ...b, address_line1: e.target.value }))}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="City"
                  disabled={readOnly}
                  value={biz.city}
                  onChange={(e) => setBiz((b) => ({ ...b, city: e.target.value }))}
                />
                <Input
                  label="Country"
                  disabled={readOnly}
                  value={biz.country}
                  onChange={(e) => setBiz((b) => ({ ...b, country: e.target.value }))}
                />
              </div>
              <Input
                label="TIN Number (Optional)"
                disabled={readOnly}
                value={biz.tin_number}
                onChange={(e) => setBiz((b) => ({ ...b, tin_number: e.target.value }))}
              />
              <Input
                label="VRN / VAT Number (Optional)"
                disabled={readOnly}
                value={biz.vrn_number}
                onChange={(e) => setBiz((b) => ({ ...b, vrn_number: e.target.value }))}
              />
              <Select
                label="Default Currency"
                disabled={readOnly}
                value={biz.default_currency}
                onChange={(e) => setBiz((b) => ({ ...b, default_currency: e.target.value }))}
                options={Object.values(SUPPORTED_CURRENCIES).map((c) => ({
                  value: c.code,
                  label: `${c.code} — ${c.name}`,
                }))}
              />
              <Select
                label="Time Zone"
                disabled={readOnly}
                value={biz.timezone}
                onChange={(e) => setBiz((b) => ({ ...b, timezone: e.target.value }))}
                options={[
                  { value: 'Africa/Dar_es_Salaam', label: 'Africa/Dar_es_Salaam (EAT)' },
                  { value: 'Africa/Nairobi', label: 'Africa/Nairobi (EAT)' },
                  { value: 'Africa/Kampala', label: 'Africa/Kampala (EAT)' },
                  { value: 'Africa/Kigali', label: 'Africa/Kigali (CAT)' },
                  { value: 'UTC', label: 'UTC' },
                ]}
              />
            </div>

            {!readOnly ? (
              <div className="flex justify-end">
                <Button type="submit" loading={savingProfile}>
                  <Save className="h-4 w-4" /> Save Profile
                </Button>
              </div>
            ) : null}
          </form>
        </CardBody>
      </Card>

      {/* Document Numbering, Tax & Templates */}
      <Card>
        <CardHeader
          title="Document Numbering, Tax & PDF Templates"
          description="Customize numbering prefixes, VAT/tax defaults, payment instructions, and PDF styling."
        />
        <CardBody>
          <form onSubmit={handleSaveDocSettings} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-6">
              <Input
                label="Invoice Prefix"
                disabled={readOnly}
                value={docSettings.invoice_prefix}
                onChange={(e) => setDocSettings((s) => ({ ...s, invoice_prefix: e.target.value }))}
              />
              <Input
                label="Quotation Prefix"
                disabled={readOnly}
                value={docSettings.quotation_prefix}
                onChange={(e) => setDocSettings((s) => ({ ...s, quotation_prefix: e.target.value }))}
              />
              <Input
                label="Proforma Prefix"
                disabled={readOnly}
                value={docSettings.proforma_prefix}
                onChange={(e) => setDocSettings((s) => ({ ...s, proforma_prefix: e.target.value }))}
              />
              <Input
                label="Receipt Prefix"
                disabled={readOnly}
                value={docSettings.receipt_prefix}
                onChange={(e) => setDocSettings((s) => ({ ...s, receipt_prefix: e.target.value }))}
              />
              <Input
                label="Credit Note Prefix"
                disabled={readOnly}
                value={docSettings.credit_note_prefix}
                onChange={(e) => setDocSettings((s) => ({ ...s, credit_note_prefix: e.target.value }))}
              />
              <Input
                label="Delivery Prefix"
                disabled={readOnly}
                value={docSettings.delivery_note_prefix}
                onChange={(e) => setDocSettings((s) => ({ ...s, delivery_note_prefix: e.target.value }))}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-4">
              <Input
                label="Default Tax Label"
                disabled={readOnly}
                value={docSettings.default_tax_name}
                onChange={(e) => setDocSettings((s) => ({ ...s, default_tax_name: e.target.value }))}
              />
              <Input
                label="Default Tax Rate (%)"
                type="number"
                step="0.01"
                disabled={readOnly}
                value={docSettings.default_tax_rate}
                onChange={(e) => setDocSettings((s) => ({ ...s, default_tax_rate: e.target.value }))}
              />
              <Input
                label="Payment Terms (Days)"
                type="number"
                disabled={readOnly}
                value={docSettings.default_payment_terms_days}
                onChange={(e) =>
                  setDocSettings((s) => ({ ...s, default_payment_terms_days: e.target.value }))
                }
              />
              <Select
                label="Default PDF Template"
                disabled={readOnly}
                value={docSettings.default_template_style}
                onChange={(e) =>
                  setDocSettings((s) => ({
                    ...s,
                    default_template_style: e.target.value as TemplateStyle,
                  }))
                }
                options={[
                  { value: 'royal_violet', label: 'Royal Violet (Purple Clean)' },
                  { value: 'charcoal_gold', label: 'Charcoal & Gold Banner' },
                  { value: 'corporate_navy', label: 'Corporate Navy Accent' },
                  { value: 'geometric_amber', label: 'Geometric Indigo & Amber' },
                  { value: 'cobalt_yellow', label: 'Cobalt & Sun Frame' },
                ]}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <Input
                label="Brand Primary Color"
                type="color"
                disabled={readOnly}
                value={docSettings.brand_primary_color}
                onChange={(e) =>
                  setDocSettings((s) => ({ ...s, brand_primary_color: e.target.value }))
                }
                className="h-10 p-1"
              />
              <Input
                label="Authorized Signatory Name"
                disabled={readOnly}
                value={docSettings.authorized_signature_name}
                onChange={(e) =>
                  setDocSettings((s) => ({ ...s, authorized_signature_name: e.target.value }))
                }
              />
              <Input
                label="Signatory Title"
                disabled={readOnly}
                value={docSettings.authorized_signature_title}
                onChange={(e) =>
                  setDocSettings((s) => ({ ...s, authorized_signature_title: e.target.value }))
                }
              />
            </div>

            <Textarea
              label="Default Payment Instructions (Bank / M-Pesa / Tigo Pesa / Airtel Money)"
              disabled={readOnly}
              value={docSettings.default_payment_instructions}
              onChange={(e) =>
                setDocSettings((s) => ({ ...s, default_payment_instructions: e.target.value }))
              }
              placeholder="e.g. CRDB Bank A/C: 0150XXXXXXXX — M-Pesa Lipa Namba: 554433"
            />
            <Textarea
              label="Default Terms & Conditions"
              disabled={readOnly}
              value={docSettings.default_terms_and_conditions}
              onChange={(e) =>
                setDocSettings((s) => ({ ...s, default_terms_and_conditions: e.target.value }))
              }
            />
            <Input
              label="Document Footer Note"
              disabled={readOnly}
              value={docSettings.default_footer_note}
              onChange={(e) =>
                setDocSettings((s) => ({ ...s, default_footer_note: e.target.value }))
              }
              placeholder="Thank you for doing business with us."
            />

            {!readOnly ? (
              <div className="flex justify-end">
                <Button type="submit" loading={savingDocs}>
                  <Save className="h-4 w-4" /> Save Document Settings
                </Button>
              </div>
            ) : null}
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
