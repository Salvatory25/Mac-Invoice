import { useState } from 'react';
import { Upload, Check, Image as ImageIcon } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { updateBusinessProfile, uploadBusinessLogo } from '@/services/coreService';
import { DOCUMENT_TEMPLATES, normalizeTemplateStyle } from '@/lib/templates';
import type { TemplateStyle } from '@/types/database';
import { useToast } from '@/components/ui/Toast';

interface TemplateAndLogoPickerProps {
  value: TemplateStyle;
  onChange: (style: TemplateStyle) => void;
}

export function TemplateAndLogoPicker({ value, onChange }: TemplateAndLogoPickerProps) {
  const { activeBusiness, refreshContext } = useAuth();
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const selected = normalizeTemplateStyle(value);

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeBusiness) return;
    setUploading(true);
    try {
      const logoUrl = await uploadBusinessLogo(activeBusiness.id, file);
      await updateBusinessProfile(activeBusiness.id, { logo_url: logoUrl });
      await refreshContext();
      toast({
        variant: 'success',
        title: 'Business logo uploaded',
        message: 'Your logo will now appear on all invoices, quotations, proformas, and receipts.',
      });
    } catch (err) {
      toast({
        variant: 'error',
        title: 'Logo upload failed',
        message: err instanceof Error ? err.message : 'Please try a PNG or JPG image under 2MB.',
      });
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
      {/* Inline Business Logo Uploader */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          {activeBusiness?.logo_url ? (
            <img
              src={activeBusiness.logo_url}
              alt={activeBusiness.name}
              className="h-12 w-12 rounded-lg border border-slate-200 bg-white object-contain p-1"
            />
          ) : (
            <div className="flex h-12 w-12 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-400">
              <ImageIcon className="h-5 w-5" />
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-slate-900">Document Logo</p>
            <p className="text-[11px] text-slate-500">
              {activeBusiness?.logo_url
                ? 'Displayed on your invoices, quotations, proformas, receipts & PDFs.'
                : 'Upload your company logo (PNG/JPG) to brand every document.'}
            </p>
          </div>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50">
          <Upload className="h-3.5 w-3.5" />
          {uploading ? 'Uploading...' : activeBusiness?.logo_url ? 'Change Logo' : 'Upload Logo'}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            disabled={uploading}
            onChange={handleLogoUpload}
          />
        </label>
      </div>

      {/* 8 Visual Invoice Template Cards */}
      <div>
        <p className="mb-2.5 text-xs font-semibold text-slate-900">
          Choose Document Template ({DOCUMENT_TEMPLATES.length} Designs)
        </p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {DOCUMENT_TEMPLATES.map((tpl) => {
            const isSelected = selected === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onChange(tpl.id)}
                className={`group relative flex flex-col overflow-hidden rounded-lg border-2 bg-white p-2 text-left transition-all ${
                  isSelected
                    ? 'border-[#070a06] ring-2 ring-[#a3d929]/60 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Mini Visual Representation of Each Design */}
                <div className="relative mb-2 h-14 w-full overflow-hidden rounded border border-slate-100 bg-white">
                  {tpl.id === 'royal_violet' && (
                    <div className="flex h-full flex-col justify-between p-1.5">
                      <div className="flex items-center justify-between">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#5b5096]" />
                        <span className="h-1.5 w-7 rounded bg-[#5b5096]" />
                      </div>
                      <div className="h-2 w-full rounded-sm bg-[#5b5096]" />
                      <div className="ml-auto h-2.5 w-8 rounded-sm bg-[#5b5096]" />
                    </div>
                  )}
                  {tpl.id === 'charcoal_gold' && (
                    <div className="flex h-full flex-col">
                      <div className="h-4 w-full border-b-2 border-[#f5c518] bg-[#3d3d3d]" />
                      <div className="flex flex-1 flex-col justify-center gap-1 p-1.5">
                        <div className="flex h-2 w-full overflow-hidden rounded-sm">
                          <span className="w-3/5 bg-[#f5c518]" />
                          <span className="w-2/5 bg-[#6b7280]" />
                        </div>
                        <div className="ml-auto h-2 w-8 rounded-sm bg-[#f5c518]" />
                      </div>
                    </div>
                  )}
                  {tpl.id === 'corporate_navy' && (
                    <div className="flex h-full">
                      <div className="h-full w-2 bg-[#1c4168]" />
                      <div className="flex flex-1 flex-col justify-between p-1.5">
                        <div className="flex justify-between">
                          <span className="h-2 w-5 rounded bg-[#1c4168]" />
                          <span className="h-1.5 w-6 rounded bg-slate-300" />
                        </div>
                        <div className="flex h-5 items-stretch border-t border-slate-200">
                          <div className="flex-1" />
                          <div className="w-4 bg-[#2c6aa0]" />
                        </div>
                      </div>
                    </div>
                  )}
                  {tpl.id === 'geometric_amber' && (
                    <div className="flex h-full">
                      <div className="flex h-full w-2.5 flex-col">
                        <span className="flex-1 bg-[#f5b82e]" />
                        <span className="flex-1 bg-[#504a93]" />
                        <span className="flex-1 bg-[#f5b82e]" />
                        <span className="flex-1 bg-[#504a93]" />
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-1.5">
                        <div className="h-1 w-full bg-gradient-to-r from-[#f5b82e] to-[#504a93]" />
                        <div className="h-2 w-full rounded-sm bg-[#504a93]" />
                        <div className="ml-auto h-2.5 w-8 rounded-sm bg-[#504a93]" />
                      </div>
                    </div>
                  )}
                  {tpl.id === 'cobalt_yellow' && (
                    <div className="flex h-full flex-col bg-[#4a62a8] p-1.5">
                      <div className="mb-1 flex items-center justify-between">
                        <span className="h-2 w-6 rounded-sm bg-[#f2cf57]" />
                        <span className="h-1.5 w-5 rounded bg-white/50" />
                      </div>
                      <div className="h-2 w-full bg-[#f2cf57]" />
                      <div className="flex-1 bg-white" />
                    </div>
                  )}
                  {tpl.id === 'obsidian_lime' && (
                    <div className="flex h-full flex-col">
                      <div className="flex h-4 w-full items-center justify-between border-b-2 border-[#a3d929] bg-[#070a06] px-1.5">
                        <span className="h-1.5 w-5 rounded bg-[#a3d929]" />
                        <span className="h-1.5 w-4 rounded bg-white/60" />
                      </div>
                      <div className="flex flex-1 flex-col justify-between p-1.5">
                        <div className="h-2 w-full rounded-sm bg-[#070a06]" />
                        <div className="ml-auto h-2.5 w-9 rounded-sm bg-[#a3d929]" />
                      </div>
                    </div>
                  )}
                  {tpl.id === 'emerald_executive' && (
                    <div className="flex h-full flex-col">
                      <div className="h-4 w-full border-b-2 border-[#d97706] bg-[#064e3b]" />
                      <div className="flex flex-1 flex-col justify-between p-1.5">
                        <div className="h-2 w-full rounded-sm bg-[#064e3b]/90" />
                        <div className="ml-auto h-2.5 w-9 rounded-sm bg-[#064e3b]" />
                      </div>
                    </div>
                  )}
                  {tpl.id === 'minimal_slate' && (
                    <div className="flex h-full flex-col justify-between p-1.5">
                      <div className="flex items-center justify-between border-b border-slate-900 pb-1">
                        <span className="h-1.5 w-6 bg-slate-900" />
                        <span className="h-1.5 w-5 bg-slate-400" />
                      </div>
                      <div className="h-1.5 w-full border-y border-slate-900 bg-slate-100" />
                      <div className="ml-auto h-2.5 w-9 bg-slate-900" />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <span className="truncate text-[11px] font-bold text-slate-900">{tpl.name}</span>
                  {isSelected ? (
                    <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#a3d929] text-neutral-950">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
