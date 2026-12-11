'use client';

import React, { useRef, useState } from 'react';
import { Camera, CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { cn, ProtectedImage, useToast } from '@bozorlik/ui';
import {
  getStoredAccessToken,
  resolveAssetUrl,
  shopperApi,
  UploadBucket,
} from '@/lib/api';
import { useI18n } from '@/lib/i18n';

interface FileUploadButtonProps {
  bucket: UploadBucket;
  value: string | null;
  onChange: (url: string) => void;
  label: string;
  capture?: 'user' | 'environment';
  compact?: boolean;
  className?: string;
}

export function FileUploadButton({
  bucket,
  value,
  onChange,
  label,
  capture,
  compact = false,
  className,
}: FileUploadButtonProps) {
  const { t } = useI18n();
  const { showToast } = useToast();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const res = await shopperApi.uploadFile(file, bucket);
      const uploadedUrl = res.url;
      if (!uploadedUrl) {
        throw new Error('Upload failed');
      }
      onChange(uploadedUrl);
      showToast(t('uploadedOk'), 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : t('errorGeneric');
      showToast(msg, 'error');
    } finally {
      setUploading(false);
      if (inputRef.current) {
        inputRef.current.value = '';
      }
    }
  }

  return (
    <div className={cn('space-y-2', className)}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture={capture}
        onChange={handleFileChange}
        className="hidden"
      />

      {value && !compact ? (
        <div className="overflow-hidden rounded-2xl border border-brand-200 bg-white shadow-card">
          <ProtectedImage
            src={value}
            alt={label}
            resolveUrl={resolveAssetUrl}
            getAccessToken={getStoredAccessToken}
            className="h-44 w-full rounded-none border-0"
          />
          <div className="flex items-center justify-between bg-brand-900 px-3.5 py-2.5 text-white">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {t('uploadedOk')}
            </span>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-white/25 cursor-pointer"
            >
              {uploading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>{t('uploadPhoto')}</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className={cn(
            'flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-4 transition active:scale-[0.99] cursor-pointer',
            compact ? 'min-h-[48px] py-2.5 text-sm' : 'min-h-[80px] py-4 text-sm',
            value
              ? 'border-brand-400 bg-brand-50/70 text-brand-800'
              : 'border-surface-border bg-surface-canvas text-slate-700 hover:border-brand-500 hover:bg-brand-50/40',
            uploading && 'opacity-70',
          )}
        >
          {uploading ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
              <span className="font-semibold">{t('uploading')}</span>
            </>
          ) : (
            <>
              {value ? (
                <CheckCircle2 className="h-5 w-5 text-brand-700" />
              ) : (
                <Camera className="h-5 w-5 text-brand-700" />
              )}
              <span className="font-semibold">
                {value ? `${label} — ${t('uploadedOk')}` : label}
              </span>
            </>
          )}
        </button>
      )}
    </div>
  );
}
