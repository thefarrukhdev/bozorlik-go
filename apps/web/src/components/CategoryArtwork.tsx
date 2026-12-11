'use client';

import { cn } from '@bozorlik/ui';
import {
  Apple,
  Croissant,
  CupSoda,
  Drumstick,
  LucideIcon,
  Milk,
  Package,
  ShoppingBasket,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { resolveAssetUrl } from '@/lib/api';

const CATEGORY_ICONS: Record<string, LucideIcon> = {
  'meva-sabzavotlar': Apple,
  'sut-nonushta': Milk,
  'gosht-parranda': Drumstick,
  'non-pishiriqlar': Croissant,
  ichimliklar: CupSoda,
  'maishiy-oziq-ovqat': ShoppingBasket,
};

export function getCategoryIcon(slug?: string | null): LucideIcon {
  return (slug && CATEGORY_ICONS[slug]) || Package;
}

/**
 * Chain identity colour. Used only as a tiny marker next to the chain name;
 * the interface itself stays monochrome with a single accent.
 */
export function getChainBrandColor(
  chainSlugOrName: string,
  accentColor?: string | null,
): string {
  const lower = chainSlugOrName.toLowerCase();
  if (lower.includes('korzinka')) return '#E11D48';
  if (lower.includes('makro')) return '#059669';
  if (lower.includes('havas')) return '#D97706';
  return accentColor || '#6B6A63';
}

export interface GroceryArtworkProps {
  /** A real product photo. When absent we show a typographic tile, never a stand-in photo. */
  primaryUrl?: string | null;
  categorySlug?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  /** `initial` shows the first letter of `alt`; `icon` shows the category glyph. */
  variant?: 'initial' | 'icon';
  iconSize?: 'sm' | 'md' | 'lg';
}

const ICON_SIZE_CLASSES = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-6 w-6',
};

/**
 * Product photo when we truly have one; otherwise an honest neutral tile.
 * Repeating one generic photo across unrelated products reads as fake.
 */
export function GroceryArtwork({
  primaryUrl,
  categorySlug,
  alt,
  className,
  imgClassName,
  variant = 'initial',
  iconSize = 'md',
}: GroceryArtworkProps) {
  const resolvedPrimary = resolveAssetUrl(primaryUrl);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [resolvedPrimary]);

  if (resolvedPrimary && !failed) {
    return (
      <img
        key={resolvedPrimary}
        src={resolvedPrimary}
        alt={alt}
        onError={() => setFailed(true)}
        className={cn('h-full w-full object-cover', imgClassName)}
      />
    );
  }

  const Icon = getCategoryIcon(categorySlug);
  const initial = alt.trim().charAt(0).toLocaleUpperCase() || '·';

  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex h-full w-full items-center justify-center bg-surface-muted text-stone-500',
        className,
      )}
    >
      {variant === 'icon' ? (
        <Icon className={ICON_SIZE_CLASSES[iconSize]} />
      ) : (
        <span className="font-serif text-2xl font-semibold leading-none text-stone-600">
          {initial}
        </span>
      )}
    </div>
  );
}
