'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Banknote,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Power,
  RefreshCw,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import {
  ApiError,
  formatUzs,
  OrderSummaryDto,
  PaymentMethod,
  ShopperVerificationStatus,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardSkeleton,
  cn,
  EmptyState,
  OrderStatusBadge,
  useToast,
} from '@bozorlik/ui';
import { shopperApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { useShopperPoolSocket } from '@/lib/socket';
import { AppShell } from '@/components/AppShell';
import { formatRelativeAge } from '@/lib/utils';

export default function OrdersFeedPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user, profile, isInitialized, isApproved, setProfileState } =
    useAuth();
  const { locale, t, paymentMethodLabel } = useI18n();
  const { showToast } = useToast();

  const [togglingShift, setTogglingShift] = useState(false);
  const [claimingId, setClaimingId] = useState<string | null>(null);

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

  useShopperPoolSocket(Boolean(user && isApproved), {
    onOrderCreated: () => {
      void queryClient.invalidateQueries({
        queryKey: ['shopper', 'available-orders'],
      });
    },
    onOrderClaimed: (payload) => {
      const claimedId =
        payload && typeof payload === 'object' && 'orderId' in payload
          ? String((payload as { orderId: unknown }).orderId)
          : payload && typeof payload === 'object' && 'id' in payload
            ? String((payload as { id: unknown }).id)
            : null;
      if (claimedId) {
        queryClient.setQueryData<OrderSummaryDto[]>(
          ['shopper', 'available-orders'],
          (prev) => (prev ? prev.filter((o) => o.id !== claimedId) : prev),
        );
      }
      void queryClient.invalidateQueries({
        queryKey: ['shopper', 'available-orders'],
      });
    },
  });

  const {
    data: availableOrders = [],
    isLoading: isLoadingOrders,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['shopper', 'available-orders'],
    queryFn: () => shopperApi.getAvailableOrders(),
    enabled: Boolean(user && isApproved),
    refetchInterval: profile?.isOnline ? 15_000 : false,
  });

  const { data: activeOrders = [] } = useQuery({
    queryKey: ['shopper', 'active-orders'],
    queryFn: () => shopperApi.getActiveOrders(),
    enabled: Boolean(user && isApproved),
    staleTime: 10_000,
  });

  const activeOrder = activeOrders[0];

  async function handleToggleAvailability() {
    if (!profile || togglingShift) return;
    const nextOnline = !profile.isOnline;
    setTogglingShift(true);
    try {
      const updated = await shopperApi.setAvailability(nextOnline);
      setProfileState(updated);
      await refetch();
      showToast(
        nextOnline ? t('shiftCardOnlineTitle') : t('shiftCardOfflineTitle'),
        'info',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setTogglingShift(false);
    }
  }

  async function handleClaim(orderId: string) {
    if (claimingId) return;
    setClaimingId(orderId);
    try {
      const claimed = await shopperApi.claimOrder(orderId);
      showToast(t('orderClaimedSuccess'), 'success');
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['shopper', 'available-orders'],
        }),
        queryClient.invalidateQueries({
          queryKey: ['shopper', 'active-orders'],
        }),
      ]);
      router.push(`/orders/${claimed.id || orderId}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        showToast(t('orderAlreadyClaimed'), 'warning');
      } else {
        showToast(
          err instanceof Error ? err.message : t('errorGeneric'),
          'error',
        );
      }
      await refetch();
    } finally {
      setClaimingId(null);
    }
  }

  if (!isInitialized || !user || !isApproved || !profile) {
    return (
      <AppShell title={t('navFeed')}>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-700" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell title={t('navFeed')}>
      <div className="space-y-4">
        {/* Prominent Online / Offline Shift Card */}
        {profile.isOnline ? (
          <div className="rounded-3xl border border-brand-800 bg-gradient-to-br from-brand-800 via-brand-700 to-brand-600 p-4 text-white shadow-elevated">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="relative flex h-2.5 w-2.5 shrink-0 items-center justify-center">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-200" />
                  </span>
                  <h2 className="text-base font-extrabold tracking-tight">
                    {t('shiftCardOnlineTitle')}
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-emerald-100">
                  {t('shiftCardOnlineSub')}
                </p>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="md"
                loading={togglingShift}
                onClick={handleToggleAvailability}
                leftIcon={<Power className="h-4 w-4" />}
                className="shrink-0 bg-white/15 text-white hover:bg-white/25 active:bg-white/30"
              >
                {t('goOffline')}
              </Button>
            </div>
          </div>
        ) : (
          <Card padding="md" className="rounded-3xl">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-slate-300" />
                  <h2 className="text-base font-extrabold tracking-tight text-slate-900">
                    {t('shiftCardOfflineTitle')}
                  </h2>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  {t('shiftCardOfflineSub')}
                </p>
              </div>

              <Button
                type="button"
                variant="primary"
                size="lg"
                loading={togglingShift}
                onClick={handleToggleAvailability}
                leftIcon={<Power className="h-4 w-4" />}
                className="shrink-0"
              >
                {t('goOnline')}
              </Button>
            </div>
          </Card>
        )}

        {/* Active Order Quick Resume Banner */}
        {activeOrder && (
          <Link
            href={`/orders/${activeOrder.id}`}
            className="block rounded-3xl border border-brand-800 bg-brand-900 p-4 text-white shadow-elevated transition hover:bg-brand-800 active:scale-[0.99]"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                <Sparkles className="h-3.5 w-3.5" />
                {t('activeOrderBannerTitle')}
              </span>
              <OrderStatusBadge status={activeOrder.status} locale={locale} />
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold">
                  {activeOrder.chainName} — {activeOrder.branchName}
                </p>
                <p className="truncate text-xs text-emerald-100/80">
                  #{activeOrder.orderNumber} • {activeOrder.itemsCount}{' '}
                  {t('itemsUnitShort')}
                </p>
              </div>
              <span className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand-500 px-3.5 text-xs font-extrabold text-white shadow-sm">
                {t('continueOrder')}
                <ArrowRight className="h-4 w-4" />
              </span>
            </div>
          </Link>
        )}

        {/* Section Header */}
        <div className="flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
              {t('availableOrdersTitle')}
            </h3>
            <Badge variant="brand" size="md" className="tabular-nums">
              {availableOrders.length}
            </Badge>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refetch()}
            disabled={isRefetching}
            leftIcon={
              <RefreshCw
                className={cn('h-3.5 w-3.5', isRefetching && 'animate-spin')}
              />
            }
          >
            {t('refresh')}
          </Button>
        </div>

        {/* Feed Content */}
        {isLoadingOrders ? (
          <div className="space-y-3">
            <CardSkeleton rows={3} />
            <CardSkeleton rows={3} />
          </div>
        ) : availableOrders.length === 0 ? (
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title={t('noOrdersTitle')}
            description={t('noOrdersDesc')}
            action={
              <Button
                type="button"
                variant="outline"
                size="md"
                onClick={() => void refetch()}
                leftIcon={<RefreshCw className="h-4 w-4" />}
              >
                {t('refresh')}
              </Button>
            }
            className="rounded-3xl"
          />
        ) : (
          <div className="space-y-3.5">
            {availableOrders.map((order) => (
              <Card
                key={order.id}
                interactive
                padding="md"
                className="rounded-3xl"
              >
                {/* Header: Chain + Deep Emerald Earning Badge */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700 ring-1 ring-brand-200/70">
                      <Store className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-white">
                          {order.chainName}
                        </span>
                        <span className="font-mono text-[11px] font-semibold text-slate-400">
                          #{order.orderNumber}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-extrabold text-slate-900">
                        {order.branchName}
                      </p>
                    </div>
                  </div>

                  {/* Deep Emerald Earning Badge */}
                  <div className="shrink-0 rounded-2xl bg-brand-700 px-3 py-1.5 text-right text-white shadow-sm ring-1 ring-brand-800/30">
                    <span className="block text-[9px] font-bold uppercase tracking-wider text-emerald-200">
                      {t('yourEarning')}
                    </span>
                    <span className="block text-sm font-black tabular-nums">
                      +{formatUzs(order.shopperEarning, locale)}
                    </span>
                  </div>
                </div>

                {/* Clear Branch / Distance / Items / Age Chips */}
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  <Badge variant="brand" size="md" className="tabular-nums">
                    <Navigation className="h-3.5 w-3.5" />
                    <span>{order.distanceKm} km</span>
                  </Badge>
                  <Badge variant="neutral" size="md" className="tabular-nums">
                    <Package className="h-3.5 w-3.5 text-slate-500" />
                    <span>
                      {order.itemsCount} {t('itemsUnitShort')}
                    </span>
                  </Badge>
                  <Badge variant="neutral" size="md">
                    {order.paymentMethod === PaymentMethod.CASH_ON_DELIVERY ? (
                      <Banknote className="h-3.5 w-3.5 text-brand-700" />
                    ) : (
                      <CreditCard className="h-3.5 w-3.5 text-sky-600" />
                    )}
                    <span className="truncate max-w-[140px]">
                      {paymentMethodLabel(order.paymentMethod)}
                    </span>
                  </Badge>
                  <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                    <Clock className="h-3 w-3" />
                    {formatRelativeAge(order.createdAt, locale)}
                  </span>
                </div>

                {/* Delivery Destination + Estimated Items Subtotal */}
                <div className="mt-3 rounded-2xl border border-surface-border bg-surface-canvas p-3 space-y-2">
                  <div className="flex items-start gap-2 text-xs text-slate-700">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
                    <span className="flex-1 font-semibold leading-snug">
                      {order.addressText}
                    </span>
                  </div>

                  <div className="flex items-center justify-between border-t border-surface-border pt-2 text-xs">
                    <span className="font-medium text-slate-500">
                      {t('estItemsSubtotal')}
                    </span>
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      {formatUzs(order.estimatedItemsTotal, locale)}
                    </span>
                  </div>
                </div>

                {/* Large 1-Tap Atomic Claim Button */}
                <Button
                  type="button"
                  variant="primary"
                  size="xl"
                  fullWidth
                  loading={claimingId === order.id}
                  disabled={Boolean(claimingId)}
                  onClick={() => void handleClaim(order.id)}
                  rightIcon={<ArrowRight className="h-5 w-5" />}
                  className="mt-3.5 h-14 font-extrabold shadow-sm"
                >
                  {claimingId === order.id
                    ? t('claiming')
                    : t('claimOrderBtn')}
                </Button>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
