'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Loader2,
  Receipt,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import {
  formatUzs,
  LedgerEntryType,
  ShopperVerificationStatus,
} from '@bozorlik/shared';
import {
  Badge,
  Card,
  CardSkeleton,
  cn,
  EmptyState,
} from '@bozorlik/ui';
import { shopperApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useI18n } from '@/lib/i18n';
import { AppShell } from '@/components/AppShell';
import { formatDateTime } from '@/lib/utils';

type FilterType = 'ALL' | LedgerEntryType;

export default function EarningsPage() {
  const router = useRouter();
  const { user, profile, isInitialized, isApproved } = useAuth();
  const { locale, t, ledgerTypeLabel } = useI18n();
  const [filter, setFilter] = useState<FilterType>('ALL');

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

  const { data: earnings, isLoading } = useQuery({
    queryKey: ['shopper', 'earnings'],
    queryFn: () => shopperApi.getEarnings(),
    enabled: Boolean(user && isApproved),
  });

  if (!isInitialized || !user || !isApproved) {
    return (
      <AppShell title={t('earningsTitle')}>
        <div className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand-700" />
        </div>
      </AppShell>
    );
  }

  const transactions = (earnings?.transactions ?? []).filter((tx) =>
    filter === 'ALL' ? true : tx.type === filter,
  );

  const filterChips: Array<{ value: FilterType; label: string }> = [
    { value: 'ALL', label: locale === 'ru' ? 'Все' : 'Hammasi' },
    { value: LedgerEntryType.SHOPPER_EARNING, label: t('ledgerEarning') },
    {
      value: LedgerEntryType.PLATFORM_COMMISSION,
      label: t('ledgerCommission'),
    },
    { value: LedgerEntryType.PAYOUT, label: t('ledgerPayout') },
  ];

  return (
    <AppShell title={t('earningsTitle')}>
      <div className="space-y-4">
        {/* Hero Balance Card */}
        <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-brand-900 via-brand-800 to-brand-700 p-5 text-white shadow-elevated">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
              <Wallet className="h-4 w-4" />
              {t('currentBalance')}
            </span>
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
              UZS
            </span>
          </div>

          <p className="mt-2 text-3xl font-black tracking-tight tabular-nums">
            {isLoading
              ? '...'
              : formatUzs(earnings?.balance ?? profile?.balance ?? 0, locale)}
          </p>

          <div className="mt-5 grid grid-cols-3 gap-2 border-t border-white/15 pt-4">
            <div>
              <p className="text-[11px] font-medium text-emerald-100/80">
                {t('todayEarnings')}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-emerald-300 tabular-nums">
                {formatUzs(earnings?.todayEarnings ?? 0, locale)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-emerald-100/80">
                {t('totalEarnings')}
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-white tabular-nums">
                {formatUzs(earnings?.totalEarnings ?? 0, locale)}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-medium text-emerald-100/80">
                {t('completedOrders')}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-sm font-extrabold text-white tabular-nums">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-300" />
                {earnings?.completedOrdersCount ??
                  profile?.completedOrdersCount ??
                  0}
              </p>
            </div>
          </div>
        </div>

        {/* Ledger Section Header & Filters */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
              {t('ledgerHistoryTitle')}
            </h2>
            <Badge variant="neutral" size="sm" className="tabular-nums">
              <TrendingUp className="h-3.5 w-3.5 text-brand-700" />
              <span>{transactions.length}</span>
            </Badge>
          </div>

          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {filterChips.map((chip) => (
              <button
                key={chip.value}
                type="button"
                onClick={() => setFilter(chip.value)}
                className={cn(
                  'shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition cursor-pointer',
                  filter === chip.value
                    ? 'border-brand-700 bg-brand-700 text-white shadow-sm'
                    : 'border-surface-border bg-white text-slate-600 hover:bg-surface-muted',
                )}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Ledger List */}
        {isLoading ? (
          <div className="space-y-2.5">
            <CardSkeleton rows={2} />
            <CardSkeleton rows={2} />
            <CardSkeleton rows={2} />
          </div>
        ) : transactions.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-6 w-6" />}
            title={t('noTransactions')}
            className="rounded-3xl"
          />
        ) : (
          <div className="space-y-2.5">
            {transactions.map((tx) => {
              const isDebit =
                tx.type === LedgerEntryType.PLATFORM_COMMISSION ||
                tx.type === LedgerEntryType.PAYOUT ||
                tx.amount < 0;
              const absAmount = Math.abs(tx.amount);

              return (
                <Card
                  key={tx.id}
                  padding="sm"
                  className="flex items-center justify-between gap-3 rounded-2xl"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className={cn(
                        'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                        tx.type === LedgerEntryType.SHOPPER_EARNING
                          ? 'bg-brand-50 text-brand-700'
                          : tx.type === LedgerEntryType.PLATFORM_COMMISSION
                            ? 'bg-amber-50 text-amber-700'
                            : tx.type === LedgerEntryType.PAYOUT
                              ? 'bg-sky-50 text-sky-600'
                              : 'bg-surface-muted text-slate-600',
                      )}
                    >
                      {tx.type === LedgerEntryType.SHOPPER_EARNING ? (
                        <ArrowDownLeft className="h-5 w-5" />
                      ) : tx.type === LedgerEntryType.PLATFORM_COMMISSION ? (
                        <Coins className="h-5 w-5" />
                      ) : tx.type === LedgerEntryType.PAYOUT ? (
                        <ArrowUpRight className="h-5 w-5" />
                      ) : (
                        <SlidersHorizontal className="h-5 w-5" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {ledgerTypeLabel(tx.type)}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {tx.description}
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                        <span>{formatDateTime(tx.createdAt, locale)}</span>
                        {tx.orderId && (
                          <Link
                            href={`/orders/${tx.orderId}`}
                            className="font-mono font-bold text-brand-700 hover:underline"
                          >
                            #{tx.orderNumber ?? tx.orderId.slice(0, 8)}
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>

                  <p
                    className={cn(
                      'shrink-0 text-sm font-black tabular-nums',
                      isDebit ? 'text-rose-600' : 'text-brand-700',
                    )}
                  >
                    {isDebit ? '-' : '+'}
                    {formatUzs(absAmount, locale)}
                  </p>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
