'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  calculateOrderTotals,
  DEFAULT_PRICING_POLICY,
  formatUzs,
  LedgerEntryType,
  PricingPolicy,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  useToast,
  cn,
} from '@bozorlik/ui';
import {
  Calculator,
  Loader2,
  Lock,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { adminApi } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import {
  formatDateTime,
  getErrorMessage,
  getLedgerTypeMeta,
} from '@/lib/format';
import { useI18n } from '@/lib/i18n';

const LEDGER_TYPES = ['ALL', ...Object.values(LedgerEntryType)] as const;

export default function FinancePage() {
  const { locale, t } = useI18n();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();

  // Pricing form state
  const [baseDeliveryFee, setBaseDeliveryFee] = useState(
    String(DEFAULT_PRICING_POLICY.baseDeliveryFee),
  );
  const [perKmFee, setPerKmFee] = useState(String(DEFAULT_PRICING_POLICY.perKmFee));
  const [freeThresholdEnabled, setFreeThresholdEnabled] = useState(false);
  const [freeDeliveryThreshold, setFreeDeliveryThreshold] = useState('300000');
  const [serviceFeePercent, setServiceFeePercent] = useState(
    String(DEFAULT_PRICING_POLICY.serviceFeePercent),
  );
  const [shopperCommissionPercent, setShopperCommissionPercent] = useState(
    String(DEFAULT_PRICING_POLICY.shopperCommissionPercent),
  );
  const [maxPriceVariancePercent, setMaxPriceVariancePercent] = useState(
    String(DEFAULT_PRICING_POLICY.maxPriceVariancePercent),
  );

  // Simulator state
  const [simSubtotal, setSimSubtotal] = useState('220000');
  const [simDistance, setSimDistance] = useState('3.5');

  // Ledger filters
  const [ledgerType, setLedgerType] = useState<string>('ALL');
  const [ledgerSearch, setLedgerSearch] = useState('');

  const pricingQuery = useQuery({
    queryKey: ['admin', 'pricing'],
    queryFn: () => adminApi.getPricing(),
  });

  const ledgerQuery = useQuery({
    queryKey: ['admin', 'ledger', ledgerType],
    queryFn: () => adminApi.getLedger({ type: ledgerType }),
    enabled: isAdmin,
  });

  useEffect(() => {
    if (!pricingQuery.data) return;
    const p = pricingQuery.data;
    setBaseDeliveryFee(String(p.baseDeliveryFee));
    setPerKmFee(String(p.perKmFee));
    if (p.freeDeliveryThreshold !== null && p.freeDeliveryThreshold > 0) {
      setFreeThresholdEnabled(true);
      setFreeDeliveryThreshold(String(p.freeDeliveryThreshold));
    } else {
      setFreeThresholdEnabled(false);
    }
    setServiceFeePercent(String(p.serviceFeePercent));
    setShopperCommissionPercent(String(p.shopperCommissionPercent));
    setMaxPriceVariancePercent(String(p.maxPriceVariancePercent));
  }, [pricingQuery.data]);

  const currentPolicy: PricingPolicy = useMemo(
    () => ({
      baseDeliveryFee: Math.max(0, Number(baseDeliveryFee) || 0),
      perKmFee: Math.max(0, Number(perKmFee) || 0),
      freeDeliveryThreshold: freeThresholdEnabled
        ? Math.max(0, Number(freeDeliveryThreshold) || 0)
        : null,
      serviceFeePercent: Math.min(50, Math.max(0, Number(serviceFeePercent) || 0)),
      shopperCommissionPercent: Math.min(
        80,
        Math.max(0, Number(shopperCommissionPercent) || 0),
      ),
      maxPriceVariancePercent: Math.min(
        100,
        Math.max(1, Number(maxPriceVariancePercent) || 1),
      ),
    }),
    [
      baseDeliveryFee,
      perKmFee,
      freeThresholdEnabled,
      freeDeliveryThreshold,
      serviceFeePercent,
      shopperCommissionPercent,
      maxPriceVariancePercent,
    ],
  );

  const simulated = useMemo(
    () =>
      calculateOrderTotals({
        itemsSubtotal: Math.max(0, Number(simSubtotal) || 0),
        distanceKm: Math.max(0, Number(simDistance) || 0),
        pricing: currentPolicy,
      }),
    [simSubtotal, simDistance, currentPolicy],
  );

  const savePricingMutation = useMutation({
    mutationFn: (payload: PricingPolicy) => adminApi.updatePricing(payload),
    onSuccess: () => {
      toast.success(t('actionSuccess'));
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pricing'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const filteredLedger = useMemo(() => {
    const raw = ledgerQuery.data ?? [];
    const q = ledgerSearch.trim().toLowerCase();
    return raw.filter((tx) => {
      if (ledgerType !== 'ALL' && tx.type !== ledgerType) return false;
      if (q) {
        const hay = `${tx.orderNumber ?? ''} ${tx.shopperName ?? ''} ${tx.description} ${tx.shopperId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ledgerQuery.data, ledgerType, ledgerSearch]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {t('financeTitle')}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
            {t('financeSubtitle')}
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            void pricingQuery.refetch();
            void ledgerQuery.refetch();
          }}
          leftIcon={
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                pricingQuery.isFetching || ledgerQuery.isFetching
                  ? 'animate-spin text-brand-700'
                  : ''
              }`}
            />
          }
        >
          {t('refresh')}
        </Button>
      </div>

      {/* Pricing Config + Live Simulator */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader className="py-3.5">
            <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <SlidersHorizontal className="h-4 w-4 text-brand-700" />
              <span>{t('pricingCardTitle')}</span>
            </CardTitle>
            {pricingQuery.data?.updatedAt ? (
              <Badge variant="neutral" className="font-mono tabular-nums">
                {formatDateTime(pricingQuery.data.updatedAt, locale)}
              </Badge>
            ) : null}
          </CardHeader>

          <CardContent className="space-y-4 p-5">
            {!isAdmin ? (
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
                <Lock className="h-4 w-4 shrink-0 text-amber-600" />
                <span>{t('operatorReadOnlyBanner')}</span>
              </div>
            ) : null}

            {pricingQuery.isLoading ? (
              <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
                <span>{t('loading')}</span>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!isAdmin) return;
                  savePricingMutation.mutate(currentPolicy);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <Input
                    label={t('baseDeliveryFee')}
                    type="number"
                    min="0"
                    step="500"
                    disabled={!isAdmin}
                    value={baseDeliveryFee}
                    onChange={(e) => setBaseDeliveryFee(e.target.value)}
                    className="font-mono"
                  />

                  <Input
                    label={t('perKmFee')}
                    type="number"
                    min="0"
                    step="100"
                    disabled={!isAdmin}
                    value={perKmFee}
                    onChange={(e) => setPerKmFee(e.target.value)}
                    className="font-mono"
                  />

                  <Input
                    label={t('serviceFeePercent')}
                    type="number"
                    min="0"
                    max="50"
                    step="0.5"
                    disabled={!isAdmin}
                    value={serviceFeePercent}
                    onChange={(e) => setServiceFeePercent(e.target.value)}
                    className="font-mono"
                  />

                  <Input
                    label={t('shopperCommissionPercent')}
                    type="number"
                    min="0"
                    max="80"
                    step="0.5"
                    disabled={!isAdmin}
                    value={shopperCommissionPercent}
                    onChange={(e) => setShopperCommissionPercent(e.target.value)}
                    className="font-mono"
                  />

                  <Input
                    label={t('maxPriceVariancePercent')}
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    disabled={!isAdmin}
                    value={maxPriceVariancePercent}
                    onChange={(e) => setMaxPriceVariancePercent(e.target.value)}
                    className="font-mono"
                  />

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-slate-700">
                        {t('freeDeliveryThreshold')}
                      </label>
                      <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs">
                        <input
                          type="checkbox"
                          disabled={!isAdmin}
                          checked={freeThresholdEnabled}
                          onChange={(e) => setFreeThresholdEnabled(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-surface-border text-brand-700"
                        />
                        <span className="text-[11px] font-medium text-slate-500">
                          {freeThresholdEnabled ? t('active') : t('freeDeliveryDisabled')}
                        </span>
                      </label>
                    </div>
                    <Input
                      type="number"
                      min="0"
                      step="10000"
                      disabled={!isAdmin || !freeThresholdEnabled}
                      value={freeThresholdEnabled ? freeDeliveryThreshold : ''}
                      placeholder={t('freeDeliveryDisabled')}
                      onChange={(e) => setFreeDeliveryThreshold(e.target.value)}
                      className="font-mono"
                    />
                  </div>
                </div>

                {isAdmin ? (
                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      loading={savePricingMutation.isPending}
                      leftIcon={<Save className="h-4 w-4" />}
                    >
                      {t('savePricingBtn')}
                    </Button>
                  </div>
                ) : null}
              </form>
            )}
          </CardContent>
        </Card>

        {/* Live Pricing Simulator */}
        <Card padding="md" className="space-y-4 border-brand-800 bg-[#062818] text-emerald-50">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-700 text-brand-200">
              <Calculator className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-white">{t('simulatorTitle')}</h2>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="mb-1 block font-medium text-emerald-200/80">
                {t('simSubtotal')}
              </label>
              <input
                type="number"
                min="0"
                step="10000"
                value={simSubtotal}
                onChange={(e) => setSimSubtotal(e.target.value)}
                className="w-full rounded-xl border border-brand-700 bg-brand-800/80 px-3 py-2 font-mono text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block font-medium text-emerald-200/80">
                {t('simDistance')}
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={simDistance}
                onChange={(e) => setSimDistance(e.target.value)}
                className="w-full rounded-xl border border-brand-700 bg-brand-800/80 px-3 py-2 font-mono text-white focus:border-brand-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-brand-800 pt-3 text-xs tabular-nums">
            <div className="flex justify-between text-emerald-200/75">
              <span>{t('estimatedItems')}:</span>
              <span className="font-semibold text-white">
                {formatUzs(simulated.itemsSubtotal, locale)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-200/75">
              <span>{t('serviceFee')}:</span>
              <span className="font-semibold text-white">
                {formatUzs(simulated.serviceFee, locale)}
              </span>
            </div>
            <div className="flex justify-between text-emerald-200/75">
              <span>{t('deliveryFee')}:</span>
              <span className="font-semibold text-white">
                {formatUzs(simulated.deliveryFee, locale)}
              </span>
            </div>
            <div className="flex justify-between border-t border-brand-800 pt-2.5 text-sm font-extrabold">
              <span className="text-white">{t('simCustomerPays')}:</span>
              <span className="text-brand-500">
                {formatUzs(simulated.total, locale)}
              </span>
            </div>
            <div className="flex justify-between pt-1 text-sky-300">
              <span>{t('simShopperGets')}:</span>
              <span className="font-bold">
                {formatUzs(simulated.shopperEarning, locale)}
              </span>
            </div>
            <div className="flex justify-between text-accent-400">
              <span>{t('simPlatformShare')}:</span>
              <span className="font-bold">
                {formatUzs(simulated.platformCommission, locale)}
              </span>
            </div>
          </div>
        </Card>
      </div>

      {/* Ledger Audit Log */}
      <Card className="overflow-hidden">
        <CardHeader className="flex-wrap gap-3 py-3.5">
          <CardTitle className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <Wallet className="h-4 w-4 text-brand-700" />
            <span>
              {t('ledgerCardTitle')} ({filteredLedger.length})
            </span>
          </CardTitle>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48">
              <Input
                type="text"
                value={ledgerSearch}
                onChange={(e) => setLedgerSearch(e.target.value)}
                placeholder={t('search')}
                leftIcon={<Search className="h-3.5 w-3.5" />}
                className="py-1.5 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {LEDGER_TYPES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => setLedgerType(type)}
                  className={cn(
                    'rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition-all cursor-pointer',
                    ledgerType === type
                      ? 'border-brand-700 bg-brand-700 text-white shadow-xs'
                      : 'border-surface-border bg-surface-canvas text-slate-600 hover:bg-surface-muted',
                  )}
                >
                  {type === 'ALL'
                    ? t('all')
                    : getLedgerTypeMeta(type, locale).label}
                </button>
              ))}
            </div>
          </div>
        </CardHeader>

        {!isAdmin ? (
          <div className="flex items-center gap-2.5 bg-amber-50/70 p-6 text-xs font-medium text-amber-900">
            <Lock className="h-4 w-4 shrink-0 text-amber-600" />
            <span>{t('operatorLedgerReadOnly')}</span>
          </div>
        ) : ledgerQuery.isLoading ? (
          <div className="flex items-center justify-center gap-2 py-12 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin text-brand-700" />
            <span>{t('loading')}</span>
          </div>
        ) : ledgerQuery.isError ? (
          <div className="bg-rose-50 p-4 text-xs text-rose-700">
            {getErrorMessage(ledgerQuery.error, t('errorLoad'))}
          </div>
        ) : filteredLedger.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<Wallet className="h-5 w-5" />}
              title={t('noData')}
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-surface-border bg-surface-canvas text-slate-500">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">{t('ledgerDateCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('ledgerTypeCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('ledgerOrderCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('ledgerShopperCol')}</th>
                  <th className="px-3 py-2.5 font-semibold">{t('ledgerAmountCol')}</th>
                  <th className="px-4 py-2.5 font-semibold">{t('ledgerDescCol')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {filteredLedger.map((tx) => {
                  const typeMeta = getLedgerTypeMeta(tx.type, locale);
                  return (
                    <tr
                      key={tx.id}
                      className="transition-colors hover:bg-surface-canvas/70"
                    >
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500 tabular-nums">
                        {formatDateTime(tx.createdAt, locale)}
                      </td>
                      <td className="px-3 py-3">
                        <Badge variant={typeMeta.variant}>{typeMeta.label}</Badge>
                      </td>
                      <td className="px-3 py-3 font-mono">
                        {tx.orderId ? (
                          <Link
                            href={`/dispatch/${tx.orderId}`}
                            className="font-bold text-brand-700 hover:underline"
                          >
                            #{tx.orderNumber || tx.orderId.slice(0, 8)}
                          </Link>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-800">
                        {tx.shopperName || `${tx.shopperId.slice(0, 8)}…`}
                      </td>
                      <td
                        className={`whitespace-nowrap px-3 py-3 font-extrabold tabular-nums ${
                          tx.amount >= 0 ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.amount >= 0 ? '+' : ''}
                        {formatUzs(tx.amount, locale)}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{tx.description}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
