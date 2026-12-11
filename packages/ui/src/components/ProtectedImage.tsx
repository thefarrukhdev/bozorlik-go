'use client';

import { ImageOff, Maximize2, X } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { cn } from '../utils';

export interface ProtectedImageProps {
  src: string | null | undefined;
  alt: string;
  resolveUrl?: (url: string | null | undefined) => string | null;
  getAccessToken?: () => string | null;
  className?: string;
  imgClassName?: string;
  enableLightbox?: boolean;
  fallback?: React.ReactNode;
}

export function ProtectedImage({
  src,
  alt,
  resolveUrl,
  getAccessToken,
  className,
  imgClassName,
  enableLightbox = true,
  fallback,
}: ProtectedImageProps) {
  const [resolvedSrc, setResolvedSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setFailed(false);
    const fullUrl = resolveUrl ? resolveUrl(src) : src ?? null;
    if (!fullUrl) {
      setResolvedSrc(null);
      return;
    }

    const needsAuthFetch =
      fullUrl.includes('/uploads/private/') &&
      !fullUrl.includes('token=') &&
      Boolean(getAccessToken?.());

    if (!needsAuthFetch) {
      setResolvedSrc(fullUrl);
      return;
    }

    let active = true;
    let objectUrl: string | null = null;
    const token = getAccessToken?.();

    fetch(fullUrl, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setResolvedSrc(objectUrl);
      })
      .catch(() => {
        if (active) setFailed(true);
      });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src, resolveUrl, getAccessToken]);

  if (!resolvedSrc || failed) {
    return (
      fallback ?? (
        <div
          className={cn(
            'flex flex-col items-center justify-center rounded-xl border border-surface-border bg-surface-muted p-4 text-slate-400',
            className,
          )}
        >
          <ImageOff className="h-6 w-6" />
          <span className="mt-1 text-xs">{alt}</span>
        </div>
      )
    );
  }

  return (
    <>
      <div
        className={cn(
          'group relative overflow-hidden rounded-xl border border-surface-border bg-surface-muted',
          enableLightbox && 'cursor-zoom-in',
          className,
        )}
        onClick={() => {
          if (enableLightbox) setLightboxOpen(true);
        }}
      >
        <img
          src={resolvedSrc}
          alt={alt}
          onError={() => setFailed(true)}
          className={cn('h-full w-full object-cover', imgClassName)}
        />
        {enableLightbox ? (
          <span className="pointer-events-none absolute right-2 top-2 rounded-lg bg-slate-900/65 p-1.5 text-white opacity-0 transition-opacity group-hover:opacity-100">
            <Maximize2 className="h-3.5 w-3.5" />
          </span>
        ) : null}
      </div>

      {lightboxOpen ? (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white hover:bg-white/25 cursor-pointer"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={resolvedSrc}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-2xl object-contain shadow-2xl"
          />
        </div>
      ) : null}
    </>
  );
}
