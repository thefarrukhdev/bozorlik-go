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

interface CategoryVisualMeta {
  imagePath: string;
  Icon: LucideIcon;
  badgeClassName: string;
}

const CATEGORY_VISUAL_MAP: Record<string, CategoryVisualMeta> = {
  'meva-sabzavotlar': {
    imagePath: '/images/categories/meva-sabzavotlar.jpg',
    Icon: Apple,
    badgeClassName: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/80',
  },
  'sut-nonushta': {
    imagePath: '/images/categories/sut-nonushta.jpg',
    Icon: Milk,
    badgeClassName: 'bg-sky-50 text-sky-700 ring-1 ring-sky-200/80',
  },
  'gosht-parranda': {
    imagePath: '/images/categories/gosht-parranda.jpg',
    Icon: Drumstick,
    badgeClassName: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/80',
  },
  'non-pishiriqlar': {
    imagePath: '/images/categories/non-pishiriqlar.jpg',
    Icon: Croissant,
    badgeClassName: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
  },
  ichimliklar: {
    imagePath: '/images/categories/ichimliklar.jpg',
    Icon: CupSoda,
    badgeClassName: 'bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200/80',
  },
  'maishiy-oziq-ovqat': {
    imagePath: '/images/categories/maishiy-oziq-ovqat.jpg',
    Icon: ShoppingBasket,
    badgeClassName: 'bg-violet-50 text-violet-700 ring-1 ring-violet-200/80',
  },
};

const DEFAULT_CATEGORY_VISUAL = {
  Icon: Package,
  badgeClassName: 'bg-brand-50 text-brand-700 ring-1 ring-brand-200/80',
};

export function getCategoryVisualMeta(slug?: string | null) {
  if (slug && CATEGORY_VISUAL_MAP[slug]) {
    return CATEGORY_VISUAL_MAP[slug];
  }
  return {
    imagePath: slug ? `/images/categories/${slug}.jpg` : null,
    ...DEFAULT_CATEGORY_VISUAL,
  };
}

export function getChainBrandColor(
  chainSlugOrName: string,
  accentColor?: string | null,
): string {
  const lower = chainSlugOrName.toLowerCase();
  if (lower.includes('korzinka')) return '#E11D48';
  if (lower.includes('makro')) return '#059669';
  if (lower.includes('havas')) return '#D97706';
  return accentColor || '#059669';
}

export interface GroceryArtworkProps {
  primaryUrl?: string | null;
  categorySlug?: string | null;
  alt: string;
  className?: string;
  imgClassName?: string;
  iconSize?: 'sm' | 'md' | 'lg';
}

const ICON_SIZE_CLASSES = {
  sm: 'h-4 w-4',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
};

const ICON_WRAPPER_CLASSES = {
  sm: 'h-8 w-8 rounded-xl',
  md: 'h-10 w-10 rounded-xl',
  lg: 'h-12 w-12 rounded-2xl',
};

/**
 * Displays product photo -> category image -> styled tinted category icon badge
 * with zero broken image states.
 */
export function GroceryArtwork({
  primaryUrl,
  categorySlug,
  alt,
  className,
  imgClassName,
  iconSize = 'lg',
}: GroceryArtworkProps) {
  const resolvedPrimary = resolveAssetUrl(primaryUrl);
  const categoryMeta = getCategoryVisualMeta(categorySlug);
  const categorySrc = categoryMeta.imagePath;

  const [primaryFailed, setPrimaryFailed] = useState(false);
  const [categoryFailed, setCategoryFailed] = useState(false);

  useEffect(() => {
    setPrimaryFailed(false);
  }, [resolvedPrimary]);

  useEffect(() => {
    setCategoryFailed(false);
  }, [categorySrc]);

  const activeSrc =
    resolvedPrimary && !primaryFailed
      ? resolvedPrimary
      : categorySrc && !categoryFailed
        ? categorySrc
        : null;

  const handleImageError = () => {
    if (resolvedPrimary && !primaryFailed) {
      setPrimaryFailed(true);
    } else {
      setCategoryFailed(true);
    }
  };

  if (!activeSrc) {
    const Icon = categoryMeta.Icon;
    return (
      <div
        className={cn(
          'flex h-full w-full items-center justify-center',
          categoryMeta.badgeClassName,
          className,
        )}
      >
        <div
          className={cn(
            'flex items-center justify-center bg-white/85 shadow-sm',
            ICON_WRAPPER_CLASSES[iconSize],
          )}
        >
          <Icon className={ICON_SIZE_CLASSES[iconSize]} />
        </div>
      </div>
    );
  }

  return (
    <img
      key={activeSrc}
      src={activeSrc}
      alt={alt}
      onError={handleImageError}
      className={cn('h-full w-full object-cover', imgClassName)}
    />
  );
}
