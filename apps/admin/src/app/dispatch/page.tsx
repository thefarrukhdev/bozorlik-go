'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  formatUzs,
  isOrderActive,
  ORDER_STATUS_LABELS,
  OrderStatus,
  OrderSummaryDto,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  OrderStatusBadge,
  cn,
} from '@bozorlik/ui';
import {
  AlertTriangle,
  ExternalLink,
  Loader2,
  Radio,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import { adminApi } from '@/lib/api';
import { formatDateTime, getErrorMessage, getMinutesSince } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { useDispatchSocket } from '@/lib/socket';
import { OrderInspector } from '@/components/order-inspector';

type StatusFilter = 'ALL' | 'ACTIVE' | OrderStatus;

const STATUS_TABS: StatusFilter[] = [
  'ALL',
  'ACTIVE',
  OrderStatus.SEARCHING_SHOPPER,
  OrderStatus.ASSIGNED,
  OrderStatus.AT_STORE,
  OrderStatus.PICKING,
  OrderStatus.CHECKOUT_CONFIRMED,
  OrderStatus.ON_THE_WAY,
  OrderStatus.DISPUTED,
  OrderStatus.DELIVERED,
  OrderStatus.CANCELLED,
];

function DispatchContent() {
  const { locale, t } = useI18n();
  const { isConnected } = useDispatchSocket();
  const searchParams = useSearchParams();
  const initialStatus = searchParams.get('status');

  const [statusFilter, setStatusFilter] = useState<StatusFilter>(() => {
    if (
      initialStatus &&
      (initialStatus === 'ALL' ||
        initialStatus === 'ACTIVE' ||
        Object.values(OrderStatus).includes(initialStatus as OrderStatus))
    ) {
      return initialStatus as StatusFilter;
    }
    return 'ALL';
  });

  const [search, setSearch] = useState('');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [, setTick] = useState(0);

  // Re-evaluate elapsed minutes every 30s
  useEffect(() => {
    const timer = window.setInterval(() => setTick((v) => v + 1), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const ordersQuery = useQuery({
    queryKey: ['admin', 'orders', { status: statusFilter, search }],
    queryFn: () =>
      adminApi.getOrders({
        status: statusFilter,
        search,
      }),
    refetchInterval: 15_000,
  });

  const filteredOrders: OrderSummaryDto[] = useMemo(() => {
    const raw = ordersQuery.data ?? [];
    const q = search.trim().toLowerCase();
    return raw.filter((o) => {
      if (statusFilter === 'ACTIVE' && !isOrderActive(o.status)) {
        return false;
      }
      if (
        statusFilter !== 'ALL' &&
        statusFilter !== 'ACTIVE' &&
        o.status !== statusFilter
      ) {
        return false;
      }
      if (q) {
        const hay = `${o.orderNumber} ${o.addressText} ${o.branchName} ${o.chainName} ${o.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ordersQuery.data, statusFilter, search]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {t('dispatchTitle')}
            </h1>
            <Badge
              variant={isConnected ? 'success' : 'warning'}
              size="md"
              dot
              pulse={isConnected}
            >
              {isConnected ? t('socketLive') : t('socketReconnecting')}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {t('dispatchSubtitle')}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void ordersQuery.refetch()}
          leftIcon={
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                ordersQuery.isFetching ? 'animate-spin text-brand-700' : ''
              }`}
            />
          }
        >
          {t('refresh')}
        </Button>
      </div>

      {/* Filters & Search */}
      <Card padding="sm" className="space-y-3">
        <div className="relative max-w-md">
          <Input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('dispatchSearchPlaceholder')}
            leftIcon={<Search className="h-4 w-4" />}
            className="py-2 pr-8 text-xs"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-0.5 text-slate-400 hover:bg-surface-muted hover:text-slate-700 cursor-pointer"
              aria-label={t('close')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab;
            const label =
              tab === 'ALL'
                ? t('filterAll')
                : tab === 'ACTIVE'
                  ? t('filterActive')
                  : ORDER_STATUS_LABELS[tab][locale];
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={cn(
                  'rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer',
                  active
                    ? 'border-brand-700 bg-brand-700 text-white shadow-xs'
                    : 'border-surface-border bg-surface-canvas text-slate-600 hover:bg-surface-muted hover:text-slate-900',
                )}
              >
                {label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Orders Table */}
      <Card className="overflow-hidden">
        {ordersQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
            <span className="text-sm font-medium">{t('loading')}</span>
          </div>
        ) : ordersQuery.isError ? (
          <div className="bg-rose-50 p-4 text-sm text-rose-700">
            {getErrorMessage(ordersQuery.error, t('errorLoad'))}
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Radio className="h-5 w-5" />}
              title={t('noData')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-border bg-surface-canvas text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{t('orderNumber')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('branchCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('statusCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('shopperCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('totalCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('timeCol')}</th>
                  <th className="px-4 py-2.5 text-right font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredOrders.map((order) => {
                  const waitMin = getMinutesSince(order.createdAt);
                  const isStale =
                    order.status === OrderStatus.SEARCHING_SHOPPER && waitMin >= 5;
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className={`cursor-pointer transition-colors ${
                        isStale
                          ? 'bg-rose-50/55 hover:bg-rose-50'
                          : 'hover:bg-surface-canvas/70'
                      }`}
                    >
                      <td className="px-4 py-3 align-top">
                        <div className="font-mono font-extrabold text-slate-900">
                          #{order.orderNumber}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                          {order.itemsCount} items · {order.distanceKm} km
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="font-semibold text-slate-800">
                          {order.chainName} — {order.branchName}
                        </div>
                        <div className="mt-0.5 max-w-[280px] truncate text-[11px] text-slate-500">
                          {order.addressText}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        <div className="flex flex-col items-start gap-1.5">
                          <OrderStatusBadge status={order.status} locale={locale} />
                          {isStale ? (
                            <Badge variant="danger" dot pulse>
                              <AlertTriangle className="h-3 w-3" />
                              <span>
                                {t('staleBadge')} ({waitMin} {t('minutesAgo')})
                              </span>
                            </Badge>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-3 py-3 align-top">
                        {order.shopperId ? (
                          <Badge variant="brand" className="font-mono">
                            {order.shopperId.slice(0, 8)}…
                          </Badge>
                        ) : (
                          <Badge variant="warning">{t('unassigned')}</Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 align-top tabular-nums">
                        <div className="font-bold text-slate-900">
                          {formatUzs(order.finalTotal ?? order.estimatedTotal, locale)}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Fee: {formatUzs(order.shopperEarning, locale)}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 align-top text-slate-500 tabular-nums">
                        {formatDateTime(order.createdAt, locale)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right align-top">
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedOrderId(order.id);
                            }}
                          >
                            {t('inspectOrder')}
                          </Button>
                          <Link
                            href={`/dispatch/${order.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-brand-50 hover:text-brand-700"
                            title={t('openFullPage')}
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Order Detail Slide-over Drawer */}
      {selectedOrderId ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setSelectedOrderId(null)}
          />
          <div className="relative z-10 h-full w-full max-w-4xl overflow-y-auto border-l border-surface-border bg-surface-canvas shadow-2xl">
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-surface-border bg-white/95 px-5 py-3 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {t('inspectOrder')}
                </h2>
                <Link
                  href={`/dispatch/${selectedOrderId}`}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>{t('openFullPage')}</span>
                </Link>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setSelectedOrderId(null)}
                aria-label={t('close')}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-5">
              <OrderInspector orderId={selectedOrderId} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default function DispatchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex items-center justify-center gap-2 py-16 text-slate-500">
          <Loader2 className="h-5 w-5 animate-spin text-brand-700" />
        </div>
      }
    >
      <DispatchContent />
    </Suspense>
  );
}
