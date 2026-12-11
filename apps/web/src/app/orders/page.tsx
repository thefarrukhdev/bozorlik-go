'use client';

import { formatUzs, isOrderActive } from '@bozorlik/shared';
import {
  Button,
  Card,
  CardSkeleton,
  EmptyState,
  OrderStatusBadge,
  cn,
} from '@bozorlik/ui';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  ClipboardList,
  Clock,
  Lock,
  MapPin,
  Package,
  Store,
} from 'lucide-react';
import Link from 'next/link';
import React, { useMemo, useState } from 'react';
import { getOrders } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';

export default function OrdersPage() {
  const { locale, t } = useI18n();
  const { isAuthenticated, isHydrating, openLoginModal } = useAuth();
  const [tab, setTab] = useState<'active' | 'history' | 'all'>('active');

  const { data: orders = [], isLoading } = useQuery({
    queryKey: ['orders'],
    queryFn: getOrders,
    enabled: isAuthenticated,
    refetchInterval: 20_000,
  });

  const filteredOrders = useMemo(() => {
    const sorted = [...orders].sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    if (tab === 'active') {
      return sorted.filter((o) => isOrderActive(o.status));
    }
    if (tab === 'history') {
      return sorted.filter((o) => !isOrderActive(o.status));
    }
    return sorted;
  }, [orders, tab]);

  if (!isHydrating && !isAuthenticated) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<Lock className="h-6 w-6" />}
          title={t.orders.loginPromptTitle}
          description={t.orders.loginPromptDesc}
          action={
            <Button
              variant="primary"
              size="lg"
              onClick={() => openLoginModal()}
            >
              {t.nav.login}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
            <ClipboardList className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            {t.orders.title}
          </h1>
        </div>

        <div className="inline-flex rounded-2xl border border-surface-border bg-white p-1 shadow-card">
          {(
            [
              { key: 'active', label: t.orders.activeTab },
              { key: 'history', label: t.orders.historyTab },
              { key: 'all', label: t.orders.allTab },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'rounded-xl px-4 py-1.5 text-xs font-bold transition cursor-pointer',
                tab === item.key
                  ? 'bg-brand-700 text-white shadow-sm'
                  : 'text-stone-600 hover:text-stone-900',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading || isHydrating ? (
        <div className="space-y-3.5">
          {[1, 2, 3].map((idx) => (
            <CardSkeleton key={idx} rows={2} />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <EmptyState
          icon={<Package className="h-6 w-6" />}
          title={
            tab === 'active' ? t.orders.emptyActive : t.orders.emptyHistory
          }
          action={
            <Link href="/">
              <Button
                variant="primary"
                size="md"
                rightIcon={<ArrowRight className="h-4 w-4" />}
              >
                {t.orders.startOrder}
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3.5">
          {filteredOrders.map((order) => {
            const total = order.finalTotal ?? order.estimatedTotal;
            const dateText = new Date(order.createdAt).toLocaleString(
              locale === 'ru' ? 'ru-RU' : 'uz-UZ',
              {
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              },
            );

            return (
              <Link
                key={order.id}
                href={`/orders/${order.id}`}
                className="group block"
              >
                <Card interactive padding="md">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-sm font-extrabold text-stone-900">
                        #{order.orderNumber}
                      </span>
                      <OrderStatusBadge status={order.status} locale={locale} />
                    </div>
                    <span className="text-xs font-medium text-stone-400">
                      {dateText}
                    </span>
                  </div>

                  <div className="mt-3.5 grid gap-3 sm:grid-cols-3 sm:items-center">
                    <div className="space-y-1 sm:col-span-2">
                      <p className="flex items-center gap-1.5 text-sm font-bold text-stone-900">
                        <Store className="h-4 w-4 text-brand-600" />
                        {order.chainName} · {order.branchName}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs text-stone-600">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                        <span className="line-clamp-1">{order.addressText}</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-xs text-stone-500">
                        <span>
                          {order.itemsCount} {t.orders.items}
                        </span>
                        {order.scheduledSlot && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {order.scheduledSlot}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-surface-border pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                      <div className="sm:text-right">
                        <span className="block text-[11px] text-stone-400">
                          {order.finalTotal !== null
                            ? t.orders.finalTotal
                            : t.orders.estimatedTotal}
                        </span>
                        <span className="text-base font-extrabold text-stone-900">
                          {formatUzs(total, locale)}
                        </span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 transition group-hover:translate-x-0.5 sm:mt-2">
                        {t.orders.viewDetails}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </div>
                </Card>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
