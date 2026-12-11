'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Badge, BrandLogo, LocaleSwitcher, cn } from '@bozorlik/ui';
import {
  LayoutDashboard,
  Radio,
  Store,
  Package,
  Users,
  Wallet,
  LogOut,
  Menu,
  X,
  Loader2,
  Shield,
} from 'lucide-react';
import { adminApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { TranslationKey, useI18n } from '@/lib/i18n';
import { useDispatchSocket } from '@/lib/socket';
import { LoginScreen } from './login-screen';

interface NavItem {
  href: string;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
  matchPrefix?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { href: '/', labelKey: 'navDashboard', icon: LayoutDashboard, matchPrefix: false },
  { href: '/dispatch', labelKey: 'navDispatch', icon: Radio, matchPrefix: true },
  { href: '/stores', labelKey: 'navStores', icon: Store, matchPrefix: true },
  { href: '/catalog', labelKey: 'navCatalog', icon: Package, matchPrefix: true },
  { href: '/shoppers', labelKey: 'navShoppers', icon: Users, matchPrefix: true },
  { href: '/finance', labelKey: 'navFinance', icon: Wallet, matchPrefix: true },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const { user, isLoading, logout } = useAuth();
  const { locale, setLocale, t } = useI18n();
  const { isConnected } = useDispatchSocket();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const statsQuery = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => adminApi.getDashboard(),
    enabled: Boolean(user),
    refetchInterval: 30_000,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-surface-canvas">
        <BrandLogo panelLabel="Admin" size="lg" />
        <div className="flex items-center gap-2 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
          <span className="text-sm font-medium">{t('loading')}</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const staleCount = statsQuery.data?.staleUnassignedOrders ?? 0;
  const pendingShoppersCount = statsQuery.data?.pendingShoppers ?? 0;

  const isNavActive = (item: NavItem) => {
    if (!item.matchPrefix) return pathname === item.href;
    return pathname === item.href || pathname.startsWith(`${item.href}/`);
  };

  const activeNav = NAV_ITEMS.find((item) => isNavActive(item)) ?? NAV_ITEMS[0];

  const sidebarContent = (
    <div className="flex h-full select-none flex-col border-r border-brand-800/70 bg-[#062818] text-emerald-50">
      <div className="p-3.5 pb-2">
        <div className="flex items-center justify-between gap-2 rounded-2xl bg-surface-canvas px-3 py-2.5 shadow-sm ring-1 ring-white/10">
          <Link
            href="/"
            className="min-w-0"
            onClick={() => setMobileOpen(false)}
          >
            <BrandLogo panelLabel="Admin" size="sm" />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-500 hover:bg-surface-muted hover:text-slate-900 lg:hidden cursor-pointer"
            aria-label={t('close')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
        {NAV_ITEMS.map((item) => {
          const active = isNavActive(item);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center justify-between gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all',
                active
                  ? 'bg-brand-700 text-white shadow-sm ring-1 ring-brand-500/40'
                  : 'text-emerald-100/75 hover:bg-brand-800/75 hover:text-white',
              )}
            >
              <span className="flex min-w-0 items-center gap-2.5">
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    active ? 'text-brand-200' : 'text-emerald-300/60',
                  )}
                />
                <span className="truncate">{t(item.labelKey)}</span>
              </span>
              {item.href === '/dispatch' && staleCount > 0 ? (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-rose-500 px-1.5 text-[11px] font-bold text-white tabular-nums shadow-xs">
                  {staleCount}
                </span>
              ) : null}
              {item.href === '/shoppers' && pendingShoppersCount > 0 ? (
                <span className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent-500 px-1.5 text-[11px] font-bold text-white tabular-nums shadow-xs">
                  {pendingShoppersCount}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2.5 border-t border-brand-800/80 p-3">
        <div className="rounded-2xl border border-brand-700/60 bg-brand-800/70 px-3 py-2.5">
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="truncate text-xs font-semibold text-white">
              {user.fullName || user.phone}
            </span>
            <span
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                user.role === 'ADMIN'
                  ? 'bg-brand-500/25 text-brand-100 ring-1 ring-brand-500/40'
                  : 'bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/40',
              )}
            >
              <Shield className="h-2.5 w-2.5" />
              {user.role}
            </span>
          </div>
          <div className="font-mono text-[11px] text-emerald-200/70">
            {user.phone}
          </div>
        </div>

        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-brand-700/70 bg-brand-800/40 px-3 py-2 text-xs font-semibold text-emerald-100/85 transition-colors hover:border-rose-500/50 hover:bg-rose-950/60 hover:text-rose-100 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>{t('logout')}</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-surface-canvas">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shrink-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-surface-border bg-white/90 px-4 backdrop-blur-md lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-surface-border bg-white p-1.5 text-slate-700 hover:bg-surface-muted lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <div className="lg:hidden">
              <BrandLogo panelLabel="Admin" size="sm" />
            </div>

            <div className="hidden items-center gap-2 text-xs text-slate-500 sm:flex">
              <span className="font-semibold text-slate-800">{t('brandName')}</span>
              <span className="text-slate-300">/</span>
              <span className="truncate font-medium text-brand-700">
                {t(activeNav.labelKey)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Badge
              variant={isConnected ? 'success' : 'warning'}
              size="md"
              dot
              pulse={isConnected}
            >
              {isConnected ? t('socketLive') : t('socketReconnecting')}
            </Badge>

            <LocaleSwitcher locale={locale} onChange={setLocale} size="sm" />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1600px] flex-1 p-4 lg:p-6">
          {children}
        </main>
      </div>
    </div>
  );
}
