'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  formatUzs,
  ORDER_STATUS_LABELS,
  OrderStatus,
  OrderSummaryDto,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardSkeleton,
  CardTitle,
  EmptyState,
  OrderStatusBadge,
} from '@bozorlik/ui';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  DollarSign,
  ExternalLink,
  Percent,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { adminApi } from '@/lib/api';
import { formatShortTime, getErrorMessage, getMinutesSince } from '@/lib/format';
import { useI18n } from '@/lib/i18n';
import { OrderInspector } from '@/components/order-inspector';

const STATUS_BAR_COLORS: Record<OrderStatus, string> = {
  CREATED: 'bg-slate-400',
  SEARCHING_SHOPPER: 'bg-amber-500',
  ASSIGNED: 'bg-sky-500',
  AT_STORE: 'bg-indigo-500',
  PICKING: 'bg-violet-500',
  CHECKOUT_CONFIRMED: 'bg-orange-500',
  ON_THE_WAY: 'bg-cyan-500',
  DELIVERED: 'bg-emerald-500',
  CANCELLED: 'bg-rose-400',
  DISPUTED: 'bg-rose-600',
};

const ORDERED_STATUSES = Object.values(OrderStatus) as OrderStatus[];

export default function DashboardPage() {
  const { locale, t } = useI18n();
  const [inspectOrderId, setInspectOrderId] = useState<string | null>(null);

  const statsQuery = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => adminApi.getDashboard(),
    refetchInterval: 20_000,
  });

  const recentOrdersQuery = useQuery({
    queryKey: ['admin', 'orders', { dashboard: true }],
    queryFn: () => adminApi.getOrders(),
    refetchInterval: 20_000,
  });

  const stats = statsQuery.data;
  const recentOrders: OrderSummaryDto[] = (recentOrdersQuery.data ?? []).slice(0, 8);

  const totalByStatus = stats
    ? ORDERED_STATUSES.reduce((acc, s) => acc + (stats.ordersByStatus?.[s] ?? 0), 0)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {t('dashTitle')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">{t('dashSubtitle')}</p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void statsQuery.refetch();
            void recentOrdersQuery.refetch();
          }}
          leftIcon={
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                statsQuery.isFetching ? 'animate-spin text-brand-700' : ''
              }`}
            />
          }
        >
          {t('refresh')}
        </Button>
      </div>

      {/* Stale Unassigned Alert Banner */}
      {stats && stats.staleUnassignedOrders > 0 ? (
        <Card
          padding="md"
          className="flex flex-wrap items-center justify-between gap-4 border-rose-300 bg-rose-50/95"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-rose-950">
                  {t('staleAlertTitle')}
                </h2>
                <Badge variant="danger" dot pulse>
                  {stats.staleUnassignedOrders}
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-rose-800">
                <strong className="font-bold">{stats.staleUnassignedOrders}</strong>{' '}
                {t('staleAlertDesc')}
              </p>
            </div>
          </div>
          <Link href="/dispatch?status=SEARCHING_SHOPPER">
            <Button
              type="button"
              variant="danger"
              size="sm"
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              {t('openDispatchBtn')}
            </Button>
          </Link>
        </Card>
      ) : null}

      {statsQuery.isLoading ? (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <CardSkeleton key={i} rows={1} />
          ))}
        </div>
      ) : statsQuery.isError ? (
        <Card padding="md" className="border-rose-200 bg-rose-50 text-sm text-rose-700">
          {getErrorMessage(statsQuery.error, t('errorLoad'))}
        </Card>
      ) : stats ? (
        <>
          {/* KPI Cards Grid (7 KPIs) */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="md" className="flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('kpiOrdersToday')}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <ShoppingBag className="h-4 w-4" />
                </div>
              </div>
              <div className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {stats.ordersToday}
              </div>
            </Card>

            <Card padding="md" className="flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('kpiActiveOrders')}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
                  <TrendingUp className="h-4 w-4" />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                  {stats.activeOrders}
                </span>
                {stats.activeOrders > 0 ? (
                  <Badge variant="info" dot pulse>
                    {t('filterActive')}
                  </Badge>
                ) : null}
              </div>
            </Card>

            <Link href="/dispatch?status=SEARCHING_SHOPPER" className="block">
              <Card
                interactive
                padding="md"
                className={`flex h-full flex-col justify-between gap-3 ${
                  stats.staleUnassignedOrders > 0
                    ? 'border-rose-300 bg-rose-50/90 hover:border-rose-400'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      stats.staleUnassignedOrders > 0
                        ? 'text-rose-800'
                        : 'text-slate-500'
                    }`}
                  >
                    {t('kpiStaleOrders')}
                  </span>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      stats.staleUnassignedOrders > 0
                        ? 'bg-rose-600 text-white'
                        : 'bg-surface-muted text-slate-500'
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span
                    className={`text-2xl font-extrabold tracking-tight tabular-nums ${
                      stats.staleUnassignedOrders > 0
                        ? 'text-rose-700'
                        : 'text-slate-900'
                    }`}
                  >
                    {stats.staleUnassignedOrders}
                  </span>
                  {stats.staleUnassignedOrders > 0 ? (
                    <Badge variant="danger" dot pulse>
                      {t('staleBadge')}
                    </Badge>
                  ) : (
                    <Badge variant="success">{t('kpiStaleOkBadge')}</Badge>
                  )}
                </div>
              </Card>
            </Link>

            <Card padding="md" className="flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('kpiGmvToday')}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <DollarSign className="h-4 w-4" />
                </div>
              </div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {formatUzs(stats.gmvToday, locale)}
              </div>
            </Card>

            <Card padding="md" className="flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('kpiCommissionToday')}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-50 text-accent-600">
                  <Percent className="h-4 w-4" />
                </div>
              </div>
              <div className="text-xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                {formatUzs(stats.commissionToday, locale)}
              </div>
            </Card>

            <Card padding="md" className="flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500">
                  {t('kpiOnlineShoppers')}
                </span>
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                  <UserCheck className="h-4 w-4" />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                  {stats.onlineShoppers}
                </span>
                <Badge variant="success" dot pulse={stats.onlineShoppers > 0}>
                  {t('onlineTag')}
                </Badge>
              </div>
            </Card>

            <Link href="/shoppers" className="block sm:col-span-2">
              <Card
                interactive
                padding="md"
                className={`flex h-full flex-col justify-between gap-3 ${
                  stats.pendingShoppers > 0
                    ? 'border-amber-300 bg-amber-50/75 hover:border-amber-400'
                    : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-600">
                    {t('kpiPendingShoppers')}
                  </span>
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                      stats.pendingShoppers > 0
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-surface-muted text-slate-500'
                    }`}
                  >
                    <Users className="h-4 w-4" />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
                      {stats.pendingShoppers}
                    </span>
                    {stats.pendingShoppers > 0 ? (
                      <Badge variant="warning" dot pulse>
                        PENDING
                      </Badge>
                    ) : null}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-700">
                    {t('navShoppers')}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
              </Card>
            </Link>
          </div>

          {/* Orders by Status Breakdown */}
          <Card>
            <CardHeader className="py-3.5">
              <CardTitle className="text-sm font-bold text-slate-900">
                {t('ordersByStatusTitle')}
              </CardTitle>
              <Badge variant="neutral" className="font-mono tabular-nums">
                Total: {totalByStatus}
              </Badge>
            </CardHeader>

            <CardContent className="space-y-4 p-4">
              {/* Proportional Bar */}
              <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted">
                {totalByStatus > 0 ? (
                  ORDERED_STATUSES.map((status) => {
                    const count = stats.ordersByStatus?.[status] ?? 0;
                    if (count <= 0) return null;
                    const pct = (count / totalByStatus) * 100;
                    return (
                      <div
                        key={status}
                        style={{ width: `${pct}%` }}
                        title={`${ORDER_STATUS_LABELS[status][locale]}: ${count}`}
                        className={`${STATUS_BAR_COLORS[status]} h-full transition-all`}
                      />
                    );
                  })
                ) : (
                  <div className="h-full w-full bg-surface-muted" />
                )}
              </div>

              {/* Status Grid */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
                {ORDERED_STATUSES.map((status) => {
                  const count = stats.ordersByStatus?.[status] ?? 0;
                  return (
                    <Link
                      key={status}
                      href={`/dispatch?status=${status}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-surface-border bg-surface-canvas/80 p-2.5 transition-all hover:border-brand-200 hover:bg-white hover:shadow-xs"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`h-2 w-2 shrink-0 rounded-full ${STATUS_BAR_COLORS[status]}`}
                          />
                          <span className="truncate text-[11px] font-semibold text-slate-600">
                            {ORDER_STATUS_LABELS[status][locale]}
                          </span>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-slate-900 tabular-nums">
                        {count}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </CardContent>
          </Card>
        </>
      ) : null}

      {/* Recent Orders Quick Table */}
      <Card className="overflow-hidden">
        <CardHeader className="py-3.5">
          <CardTitle className="text-sm font-bold text-slate-900">
            {t('recentOrdersTitle')}
          </CardTitle>
          <Link
            href="/dispatch"
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:text-brand-800"
          >
            <span>{t('viewAllOrders')}</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </CardHeader>

        {recentOrdersQuery.isLoading ? (
          <div className="p-4">
            <CardSkeleton rows={3} />
          </div>
        ) : recentOrders.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<ShoppingBag className="h-5 w-5" />}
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
                  <th className="px-3 py-2.5 font-semibold">{t('totalCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('timeCol')}</th>
                  <th className="px-4 py-2.5 text-right font-semibold" />
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {recentOrders.map((order) => {
                  const stale =
                    order.status === OrderStatus.SEARCHING_SHOPPER &&
                    getMinutesSince(order.createdAt) >= 5;
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setInspectOrderId(order.id)}
                      className={`cursor-pointer transition-colors ${
                        stale
                          ? 'bg-rose-50/50 hover:bg-rose-50'
                          : 'hover:bg-surface-canvas/70'
                      }`}
                    >
                      <td className="px-4 py-3 font-mono font-bold text-slate-900">
                        #{order.orderNumber}
                      </td>
                      <td className="px-3 py-3">
                        <div className="font-semibold text-slate-800">
                          {order.chainName} — {order.branchName}
                        </div>
                        <div className="max-w-[260px] truncate text-[11px] text-slate-500">
                          {order.addressText}
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <OrderStatusBadge status={order.status} locale={locale} />
                      </td>
                      <td className="px-3 py-3 font-bold text-slate-900 tabular-nums">
                        {formatUzs(order.finalTotal ?? order.estimatedTotal, locale)}
                      </td>
                      <td className="px-3 py-3 text-slate-500 tabular-nums">
                        {formatShortTime(order.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="font-bold text-brand-700 hover:underline">
                          {t('inspectOrder')}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Quick Order Inspector Drawer */}
      {inspectOrderId ? (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={() => setInspectOrderId(null)}
          />
          <div className="relative z-10 h-full w-full max-w-4xl overflow-y-auto border-l border-surface-border bg-surface-canvas shadow-2xl">
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-surface-border bg-white/95 px-5 py-3 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <h2 className="text-sm font-bold text-slate-900">
                  {t('inspectOrder')}
                </h2>
                <Link
                  href={`/dispatch/${inspectOrderId}`}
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
                onClick={() => setInspectOrderId(null)}
                aria-label={t('close')}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <div className="p-5">
              <OrderInspector orderId={inspectOrderId} />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
