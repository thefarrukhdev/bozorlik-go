'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ClipboardCheck,
  Loader2,
  MapPin,
  Navigation,
  Package,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { formatUzs, ShopperVerificationStatus } from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  cn,
  EmptyState,
  OrderStatusBadge,
} from '@bozorlik/ui';
import { shopperApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell } from '@/components/AppShell';
import { formatDateTime } from '@/lib/utils';

export default function ActiveOrdersPage() {
  const router = useRouter();
  const { user, profile, isInitialized, isApproved } = useAuth();
  const { locale, t } = useI18n();
  const [tab, setTab] = useState<'active' | 'history'>('active');

  useEffect(() => {
    if (!isInitialized) return;
    if (!user) {
      router.replace('/login');
      return;
    }
    if (!profile || profile.status !== ShopperVerificationStatus.APPROVED) {
      router.replace('/onboarding');
    }
  }, [isInitialized, user, profile, router]);

  const { data: activeOrders = [], isLoading: isLoadingActive } = useQuery({
    queryKey: ['shopper', 'active-orders'],
    queryFn: () => shopperApi.getActiveOrders(),
    enabled: Boolean(user && isApproved),
    refetchInterval: 15_000,
  });

  const { data: historyOrders = [], isLoading: isLoadingHistory } = useQuery({
    queryKey: ['shopper', 'history-orders'],
    queryFn: () => shopperApi.getHistoryOrders(),
    enabled: Boolean(user && isApproved),
  });

  if (!isInitialized || !user || !isApproved) {
    return (
      <AppShell title={t('navActive')}>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-700" />
        </div>
      </AppShell>
    );
  }

  const isLoading = tab === 'active' ? isLoadingActive : isLoadingHistory;
  const list = tab === 'active' ? activeOrders : historyOrders;

  return (
    <AppShell title={t('navActive')}>
      <div className="space-y-4">
        {/* Segmented Switcher */}
        <Card
          padding="none"
          className="grid grid-cols-2 gap-1.5 rounded-2xl p-1.5"
        >
          <button
            type="button"
            onClick={() => setTab('active')}
            className={cn(
              'flex h-10 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition cursor-pointer',
              tab === 'active'
                ? 'bg-brand-700 text-white shadow-sm'
                : 'text-stone-600 hover:bg-surface-muted',
            )}
          >
            <span>{t('activeTab')}</span>
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                tab === 'active'
                  ? 'bg-white/20 text-white'
                  : 'bg-surface-muted text-stone-700',
              )}
            >
              {activeOrders.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTab('history')}
            className={cn(
              'flex h-10 items-center justify-center gap-2 rounded-xl text-xs font-extrabold transition cursor-pointer',
              tab === 'history'
                ? 'bg-brand-900 text-white shadow-sm'
                : 'text-stone-600 hover:bg-surface-muted',
            )}
          >
            <span>{t('historyTab')}</span>
            <span
              className={cn(
                'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                tab === 'history'
                  ? 'bg-white/20 text-white'
                  : 'bg-surface-muted text-stone-700',
              )}
            >
              {historyOrders.length}
            </span>
          </button>
        </Card>

        {isLoading ? (
          <div className="space-y-3">
            <CardSkeleton rows={3} />
            <CardSkeleton rows={3} />
          </div>
        ) : list.length === 0 ? (
          <EmptyState
            icon={
              tab === 'active' ? (
                <ClipboardCheck className="h-6 w-6" />
              ) : (
                <ShoppingBag className="h-6 w-6" />
              )
            }
            title={
              tab === 'active'
                ? t('noActiveOrdersTitle')
                : t('noHistoryOrders')
            }
            description={
              tab === 'active' ? t('noActiveOrdersDesc') : undefined
            }
            action={
              tab === 'active' ? (
                <Link href="/">
                  <Button variant="primary" size="lg">
                    {t('goToFeed')}
                  </Button>
                </Link>
              ) : undefined
            }
            className="rounded-3xl"
          />
        ) : (
          <div className="space-y-3">
            {list.map((order) => (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="block active:scale-[0.99] transition-transform"
              >
                <Card interactive padding="md" className="rounded-3xl">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-stone-500">
                          #{order.orderNumber}
                        </span>
                        <OrderStatusBadge
                          status={order.status}
                          locale={locale}
                        />
                      </div>
                      <p className="mt-1.5 flex items-center gap-1.5 text-sm font-extrabold text-stone-900">
                        <Store className="h-4 w-4 shrink-0 text-brand-700" />
                        <span className="truncate">
                          {order.chainName} — {order.branchName}
                        </span>
                      </p>
                    </div>
                    <Badge
                      variant="brand"
                      size="md"
                      className="shrink-0 font-black tabular-nums"
                    >
                      +{formatUzs(order.shopperEarning, locale)}
                    </Badge>
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5 text-xs text-stone-600">
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                    <span className="truncate">{order.addressText}</span>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-surface-border pt-3 text-xs">
                    <div className="flex items-center gap-3 text-stone-500">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Package className="h-3.5 w-3.5" />
                        {order.itemsCount} {t('itemsUnitShort')}
                      </span>
                      <span className="inline-flex items-center gap-1 font-semibold">
                        <Navigation className="h-3.5 w-3.5 text-brand-700" />
                        {order.distanceKm} km
                      </span>
                    </div>

                    {tab === 'active' ? (
                      <span className="inline-flex items-center gap-1 font-extrabold text-brand-700">
                        {t('openWorkspace')}
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    ) : (
                      <span className="text-[11px] font-medium text-stone-400">
                        {formatDateTime(order.updatedAt, locale)}
                      </span>
                    )}
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
