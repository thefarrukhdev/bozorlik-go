'use client';

import { isOrderActive } from '@bozorlik/shared';
import { BrandLogo, Button, LocaleSwitcher, cn } from '@bozorlik/ui';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronDown,
  ClipboardList,
  LogOut,
  MapPin,
  ShoppingBag,
  User,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import React, { useState } from 'react';
import { useAddress } from '@/lib/address';
import { getOrders } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { useI18n } from '@/lib/i18n';

export function Navbar() {
  const pathname = usePathname();
  const { locale, setLocale, t } = useI18n();
  const { user, isAuthenticated, openLoginModal, logout } = useAuth();
  const { selectedAddress, hasCustomAddress, openAddressModal } = useAddress();
  const { totalItemsCount, setMobileCartOpen } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);

  const { data: orders = [] } = useQuery({
    queryKey: ['orders'],
    queryFn: getOrders,
    enabled: isAuthenticated,
    staleTime: 30_000,
  });

  const activeOrdersCount = orders.filter((o) => isOrderActive(o.status)).length;

  return (
    <header className="sticky top-0 z-40 border-b border-surface-border bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3 sm:gap-5">
          <Link
            href="/"
            className="shrink-0 transition hover:opacity-90"
            aria-label={t.brand}
          >
            <BrandLogo size="md" showText={true} />
          </Link>

          <button
            type="button"
            onClick={openAddressModal}
            className="flex min-w-0 max-w-[190px] items-center gap-2 rounded-full border border-surface-border bg-surface-canvas px-3.5 py-1.5 text-left transition hover:border-brand-500 hover:bg-brand-50/40 sm:max-w-[290px] cursor-pointer"
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
              <MapPin className="h-3.5 w-3.5" />
            </span>
            <div className="min-w-0 flex-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {t.nav.deliverTo}
              </span>
              <span className="block truncate text-xs font-semibold text-slate-800">
                {hasCustomAddress
                  ? `${selectedAddress.label}: ${selectedAddress.addressText}`
                  : t.nav.selectAddress}
              </span>
            </div>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <LocaleSwitcher locale={locale} onChange={setLocale} size="sm" />

          <Link
            href="/orders"
            className={cn(
              'relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition',
              pathname?.startsWith('/orders')
                ? 'bg-brand-50 text-brand-700 ring-1 ring-brand-200/80'
                : 'text-slate-700 hover:bg-surface-muted',
            )}
          >
            <ClipboardList className="h-4 w-4" />
            <span className="hidden md:inline">{t.nav.myOrders}</span>
            {activeOrdersCount > 0 && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent-500 px-1.5 text-[10px] font-bold text-white shadow-sm">
                {activeOrdersCount}
              </span>
            )}
          </Link>

          {pathname === '/' && totalItemsCount > 0 && (
            <button
              type="button"
              onClick={() => setMobileCartOpen(true)}
              className="relative inline-flex items-center gap-1.5 rounded-xl bg-brand-50 px-2.5 py-2 text-xs font-bold text-brand-700 ring-1 ring-brand-200/80 lg:hidden cursor-pointer"
              aria-label={t.nav.cart}
            >
              <ShoppingBag className="h-4 w-4" />
              <span>{totalItemsCount}</span>
            </button>
          )}

          {isAuthenticated && user ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-surface-border bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-brand-300 cursor-pointer"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-brand-100 text-brand-700">
                  <User className="h-3.5 w-3.5" />
                </div>
                <span className="hidden max-w-[110px] truncate sm:inline">
                  {user.fullName || user.phone}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {menuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMenuOpen(false)}
                  />
                  <div className="absolute right-0 z-40 mt-2 w-56 rounded-2xl border border-surface-border bg-white p-2 shadow-elevated">
                    <div className="border-b border-surface-border px-3 py-2">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {user.fullName || t.nav.profile}
                      </p>
                      <p className="text-[11px] text-slate-500">{user.phone}</p>
                    </div>
                    <Link
                      href="/orders"
                      onClick={() => setMenuOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-surface-canvas"
                    >
                      <ClipboardList className="h-4 w-4 text-brand-600" />
                      {t.nav.myOrders}
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        openAddressModal();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-slate-700 transition hover:bg-surface-canvas cursor-pointer"
                    >
                      <MapPin className="h-4 w-4 text-brand-600" />
                      {t.address.modalTitle}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        logout();
                      }}
                      className="mt-1 flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-600 transition hover:bg-rose-50 cursor-pointer"
                    >
                      <LogOut className="h-4 w-4" />
                      {t.nav.logout}
                    </button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <Button
              variant="primary"
              size="sm"
              leftIcon={<User className="h-3.5 w-3.5" />}
              onClick={() => openLoginModal()}
              className="sm:h-9 sm:px-3.5"
            >
              {t.nav.login}
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
