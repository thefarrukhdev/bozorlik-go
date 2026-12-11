'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Lock, Receipt } from 'lucide-react';
import {
  calculatePriceVariancePercent,
  formatUzs,
  OrderDetailDto,
  OrderItemStatus,
} from '@bozorlik/shared';
import { Badge, Button, Card, cn, Input, useToast } from '@bozorlik/ui';
import { shopperApi } from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { FileUploadButton } from '@/components/ui/FileUploadButton';

interface CheckoutCardProps {
  order: OrderDetailDto;
  onCheckedOut: () => Promise<void> | void;
}

export function CheckoutCard({ order, onCheckedOut }: CheckoutCardProps) {
  const { locale, t } = useI18n();
  const { showToast } = useToast();

  const unresolvedCount = order.items.filter(
    (item) =>
      item.status === OrderItemStatus.PENDING ||
      item.status === OrderItemStatus.SUBSTITUTION_PROPOSED,
  ).length;
  const isLocked = unresolvedCount > 0;

  const pickedItemsSum = useMemo(() => {
    return order.items.reduce((sum, item) => {
      if (item.status === OrderItemStatus.FOUND) {
        const qty = item.actualQty ?? item.requestedQty;
        const unitPrice = item.actualUnitPrice ?? item.estimatedUnitPrice;
        return sum + qty * unitPrice;
      }
      if (item.status === OrderItemStatus.SUBSTITUTED) {
        const qty = item.actualQty ?? item.requestedQty;
        const unitPrice = item.replacementPrice ?? item.estimatedUnitPrice;
        return sum + qty * unitPrice;
      }
      return sum;
    }, 0);
  }, [order.items]);

  const [receiptImageUrl, setReceiptImageUrl] = useState<string | null>(
    order.receiptImageUrl,
  );
  const [actualTotalInput, setActualTotalInput] = useState<string>(
    String(
      Math.round(
        order.actualItemsTotal ?? (pickedItemsSum || order.estimatedItemsTotal),
      ),
    ),
  );
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!order.actualItemsTotal && pickedItemsSum > 0) {
      setActualTotalInput(String(Math.round(pickedItemsSum)));
    }
  }, [pickedItemsSum, order.actualItemsTotal]);

  const numericActualTotal = Number(actualTotalInput) || 0;
  const variancePercent = calculatePriceVariancePercent(
    order.estimatedItemsTotal,
    numericActualTotal,
  );
  const isHighVariance = Math.abs(variancePercent) > 15;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isLocked) return;
    if (!receiptImageUrl) {
      showToast(t('receiptPhotoLabel'), 'warning');
      return;
    }
    if (!Number.isFinite(numericActualTotal) || numericActualTotal <= 0) {
      showToast(t('actualReceiptTotalLabel'), 'warning');
      return;
    }

    setSubmitting(true);
    try {
      await shopperApi.checkoutOrder(order.id, {
        receiptImageUrl,
        actualItemsTotal: Math.round(numericActualTotal),
      });
      showToast(t('checkoutSuccessToast'), 'success');
      await onCheckedOut();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card padding="md" className="rounded-3xl">
      <div className="flex items-center gap-2.5">
        <div
          className={cn(
            'flex h-10 w-10 items-center justify-center rounded-2xl',
            isLocked
              ? 'bg-surface-muted text-slate-500'
              : 'bg-brand-50 text-brand-700',
          )}
        >
          {isLocked ? (
            <Lock className="h-5 w-5" />
          ) : (
            <Receipt className="h-5 w-5" />
          )}
        </div>
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            {t('checkoutSectionTitle')}
          </h3>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            {t('pickedSumLabel')}: {formatUzs(pickedItemsSum, locale)}
          </p>
        </div>
      </div>

      {isLocked ? (
        <div className="mt-4 rounded-2xl border border-surface-border bg-surface-canvas p-3.5 text-xs leading-relaxed text-slate-600">
          <p className="font-bold text-slate-800">
            {unresolvedCount} {t('remainingItemsCount')}
          </p>
          <p className="mt-1">{t('checkoutLockedNotice')}</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-surface-border bg-surface-canvas p-3 text-xs">
            <div>
              <p className="font-medium text-slate-500">
                {t('estimatedSumLabel')}
              </p>
              <p className="mt-0.5 font-extrabold text-slate-900 tabular-nums">
                {formatUzs(order.estimatedItemsTotal, locale)}
              </p>
            </div>
            <div>
              <p className="font-medium text-slate-500">{t('pickedSumLabel')}</p>
              <p className="mt-0.5 font-extrabold text-brand-700 tabular-nums">
                {formatUzs(pickedItemsSum, locale)}
              </p>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {t('receiptPhotoLabel')}
            </label>
            <FileUploadButton
              bucket="receipts"
              capture="environment"
              value={receiptImageUrl}
              onChange={setReceiptImageUrl}
              label={t('uploadPhoto')}
            />
          </div>

          <Input
            label={t('actualReceiptTotalLabel')}
            type="number"
            min="100"
            step="100"
            inputMode="numeric"
            value={actualTotalInput}
            onChange={(e) => setActualTotalInput(e.target.value)}
            required
            className="h-14 text-lg font-black tabular-nums"
          />

          {/* Live Price Variance Meter */}
          <div
            className={cn(
              'rounded-2xl border p-3.5',
              isHighVariance
                ? 'border-amber-300 bg-amber-50 text-amber-950'
                : 'border-surface-border bg-surface-canvas text-slate-700',
            )}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{t('priceVarianceLabel')}</span>
              <Badge
                variant={isHighVariance ? 'warning' : 'success'}
                size="md"
                className="font-extrabold tabular-nums"
              >
                {variancePercent > 0
                  ? `+${variancePercent}%`
                  : `${variancePercent}%`}
              </Badge>
            </div>

            {isHighVariance && (
              <div className="mt-2 flex items-start gap-2 text-xs leading-snug text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                <span className="font-semibold">
                  {t('priceVarianceWarning')}
                </span>
              </div>
            )}
          </div>

          <Button
            type="submit"
            variant="primary"
            size="xl"
            fullWidth
            loading={submitting}
            disabled={!receiptImageUrl}
            className="h-14 font-extrabold shadow-sm"
          >
            {t('confirmCheckoutBtn')}
          </Button>
        </form>
      )}
    </Card>
  );
}
