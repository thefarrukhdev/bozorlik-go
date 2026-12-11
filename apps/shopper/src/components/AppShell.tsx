'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ClipboardList,
  Loader2,
  PackageCheck,
  User,
  Wallet,
} from 'lucide-react';
import { BrandLogo, cn, LocaleSwitcher, useToast } from '@bozorlik/ui';
import { shopperApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useSocketConnection } from '@/lib/socket';

interface AppShellProps {
  children: React.ReactNode;
  title?: string;
  hideBottomNav?: boolean;
  hideShiftToggle?: boolean;
  headerRight?: React.ReactNode;
}

export function AppShell({
  children,
  title,
  hideBottomNav = false,
  hideShiftToggle = false,
  headerRight,
}: AppShellProps) {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, profile, isApproved, setProfileState } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const { showToast } = useToast();
  const [togglingShift, setTogglingShift] = useState(false);

  const { isConnected } = useSocketConnection(Boolean(user && isApproved));

  const { data: activeOrders = [] } = useQuery({
    queryKey: ['shopper', 'active-orders'],
    queryFn: () => shopperApi.getActiveOrders(),
    enabled: Boolean(user && isApproved && !hideBottomNav),
    staleTime: 15_000,
  });

  const activeCount = activeOrders.length;

  async function handleToggleShift() {
    if (!profile || togglingShift) return;
    const nextState = !profile.isOnline;
    setTogglingShift(true);
    try {
      const updated = await shopperApi.setAvailability(nextState);
      setProfileState(updated);
      await queryClient.invalidateQueries({
        queryKey: ['shopper', 'available-orders'],
      });
      showToast(
        nextState ? t('shiftCardOnlineTitle') : t('shiftCardOfflineTitle'),
        'info',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setTogglingShift(false);
    }
  }

  const navItems = [
    {
      href: '/',
      label: t('navFeed'),
      icon: ClipboardList,
      isActive: pathname === '/',
      badge: 0,
    },
    {
      href: '/active',
      label: t('navActive'),
      icon: PackageCheck,
      isActive:
        pathname.startsWith('/active') || pathname.startsWith('/orders/'),
      badge: activeCount,
    },
    {
      href: '/earnings',
      label: t('navEarnings'),
      icon: Wallet,
      isActive: pathname.startsWith('/earnings'),
      badge: 0,
    },
    {
      href: '/profile',
      label: t('navProfile'),
      icon: User,
      isActive: pathname.startsWith('/profile'),
      badge: 0,
    },
  ];

  return (
    <div className="mx-auto min-h-screen max-w-md border-x border-surface-border bg-surface-canvas pb-24 shadow-card">
      {/* Sticky Fresh Craft Top Bar */}
      <header className="sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
          <Link href="/" className="min-w-0 shrink-0">
            <BrandLogo panelLabel="Shopper" size="sm" />
          </Link>

          <div className="flex shrink-0 items-center gap-1.5">
            {isApproved && profile && !hideShiftToggle && (
              <button
                type="button"
                onClick={handleToggleShift}
                disabled={togglingShift}
                aria-pressed={profile.isOnline}
                className={cn(
                  'inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-bold ring-1 ring-inset transition-all active:scale-95 cursor-pointer',
                  profile.isOnline
                    ? 'bg-brand-700 text-white ring-brand-800/30 shadow-sm hover:bg-brand-800'
                    : 'bg-surface-muted text-slate-700 ring-surface-border hover:bg-stone-200/80',
                )}
              >
                {togglingShift ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                    {profile.isOnline && (
                      <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                    )}
                    <span
                      className={cn(
                        'relative inline-flex h-2 w-2 rounded-full',
                        profile.isOnline ? 'bg-emerald-300' : 'bg-slate-400',
                      )}
                    />
                  </span>
                )}
                <span>{profile.isOnline ? t('online') : t('offline')}</span>
              </button>
            )}

            <LocaleSwitcher locale={locale} onChange={setLocale} size="sm" />

            {headerRight}
          </div>
        </div>

        {(title || isApproved) && (
          <div className="flex items-center justify-between gap-2 border-t border-surface-border/70 bg-surface-canvas/85 px-4 py-1.5 text-[11px]">
            <span className="truncate font-bold text-slate-700">
              {title || t('appName')}
            </span>
            {isApproved && (
              <span
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 font-semibold',
                  isConnected ? 'text-brand-700' : 'text-amber-700',
                )}
              >
                <span
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    isConnected
                      ? 'bg-brand-500 animate-pulse'
                      : 'bg-amber-500 animate-pulse',
                  )}
                />
                {isConnected ? t('liveConnected') : t('reconnecting')}
              </span>
            )}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="px-4 py-4">{children}</main>

      {/* Sticky Bottom Navigation */}
      {!hideBottomNav && (
        <nav className="safe-bottom fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-surface-border bg-white/95 shadow-[0_-4px_20px_rgba(15,23,42,0.05)] backdrop-blur-md">
          <div className="grid grid-cols-4 px-2 pt-1.5 pb-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'relative flex min-h-[54px] flex-col items-center justify-center gap-1 rounded-xl px-1 text-[11px] font-bold transition-all active:scale-95',
                    item.isActive
                      ? 'text-brand-700'
                      : 'text-slate-500 hover:text-slate-800',
                  )}
                >
                  {item.isActive && (
                    <span className="absolute top-0 h-0.5 w-8 rounded-full bg-brand-700" />
                  )}
                  <div
                    className={cn(
                      'relative flex h-7 w-11 items-center justify-center rounded-xl transition-colors',
                      item.isActive ? 'bg-brand-50' : 'bg-transparent',
                    )}
                  >
                    <Icon
                      className={cn(
                        'h-5 w-5',
                        item.isActive ? 'stroke-[2.4]' : 'stroke-[1.9]',
                      )}
                    />
                    {item.badge > 0 && (
                      <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-white tabular-nums">
                        {item.badge}
                      </span>
                    )}
                  </div>
                  <span className="truncate">{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
