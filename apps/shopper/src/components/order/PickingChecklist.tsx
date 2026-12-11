'use client';

import React, { useState } from 'react';
import {
  Check,
  Clock,
  MessageSquareText,
  Package,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  formatUzs,
  OrderItemDto,
  OrderItemStatus,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  cn,
  Input,
  Modal,
  ProtectedImage,
  useToast,
} from '@bozorlik/ui';
import {
  getStoredAccessToken,
  PickOrderItemPayload,
  resolveAssetUrl,
  shopperApi,
} from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import { FileUploadButton } from '@/components/ui/FileUploadButton';
import { ITEM_STATUS_BADGE_VARIANT } from '@/lib/utils';

interface PickingChecklistProps {
  orderId: string;
  items: OrderItemDto[];
  readOnly?: boolean;
  onItemUpdated: () => Promise<void> | void;
}

export function PickingChecklist({
  orderId,
  items,
  readOnly = false,
  onItemUpdated,
}: PickingChecklistProps) {
  const { locale, t, itemStatusLabel, substitutionPolicyLabel, unitLabel } =
    useI18n();
  const { showToast } = useToast();

  const [submittingItemId, setSubmittingItemId] = useState<string | null>(null);

  // Found modal state
  const [foundItem, setFoundItem] = useState<OrderItemDto | null>(null);
  const [actualQtyInput, setActualQtyInput] = useState('');
  const [actualPriceInput, setActualPriceInput] = useState('');

  // Substitution modal state
  const [subItem, setSubItem] = useState<OrderItemDto | null>(null);
  const [replacementName, setReplacementName] = useState('');
  const [replacementPriceInput, setReplacementPriceInput] = useState('');
  const [replacementImageUrl, setReplacementImageUrl] = useState<string | null>(
    null,
  );
  const [replacementNote, setReplacementNote] = useState('');

  const resolvedCount = items.filter(
    (item) =>
      item.status === OrderItemStatus.FOUND ||
      item.status === OrderItemStatus.SUBSTITUTED ||
      item.status === OrderItemStatus.NOT_FOUND,
  ).length;
  const awaitingSubCount = items.filter(
    (item) => item.status === OrderItemStatus.SUBSTITUTION_PROPOSED,
  ).length;
  const progressPercent =
    items.length > 0 ? Math.round((resolvedCount / items.length) * 100) : 0;

  function openFoundModal(item: OrderItemDto) {
    setFoundItem(item);
    setActualQtyInput(String(item.actualQty ?? item.requestedQty));
    setActualPriceInput(
      String(item.actualUnitPrice ?? item.estimatedUnitPrice),
    );
  }

  function openSubModal(item: OrderItemDto) {
    setSubItem(item);
    setReplacementName(item.replacementName ?? '');
    setReplacementPriceInput(
      item.replacementPrice
        ? String(item.replacementPrice)
        : String(item.estimatedUnitPrice),
    );
    setReplacementImageUrl(item.replacementImageUrl ?? null);
    setReplacementNote('');
  }

  async function submitPick(itemId: string, payload: PickOrderItemPayload) {
    setSubmittingItemId(itemId);
    try {
      await shopperApi.pickOrderItem(orderId, itemId, payload);
      await onItemUpdated();
      setFoundItem(null);
      setSubItem(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setSubmittingItemId(null);
    }
  }

  async function handleConfirmFound(e: React.FormEvent) {
    e.preventDefault();
    if (!foundItem) return;
    const qty = Number(actualQtyInput.replace(',', '.'));
    const price = Number(actualPriceInput);
    if (
      !Number.isFinite(qty) ||
      qty <= 0 ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      showToast(t('errorGeneric'), 'warning');
      return;
    }
    await submitPick(foundItem.id, {
      status: OrderItemStatus.FOUND,
      actualQty: qty,
      actualUnitPrice: Math.round(price),
    });
  }

  async function handleConfirmSub(e: React.FormEvent) {
    e.preventDefault();
    if (!subItem) return;
    const price = Number(replacementPriceInput);
    if (!replacementName.trim() || !Number.isFinite(price) || price <= 0) {
      showToast(t('errorGeneric'), 'warning');
      return;
    }
    await submitPick(subItem.id, {
      status: OrderItemStatus.SUBSTITUTION_PROPOSED,
      replacementName: replacementName.trim(),
      replacementPrice: Math.round(price),
      ...(replacementImageUrl ? { replacementImageUrl } : {}),
      ...(replacementNote.trim() ? { note: replacementNote.trim() } : {}),
    });
  }

  const foundLineTotal =
    (Number(actualQtyInput.replace(',', '.')) || 0) *
    (Number(actualPriceInput) || 0);

  return (
    <div className="space-y-3">
      {/* Progress Card */}
      <Card padding="md" className="rounded-3xl">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-extrabold text-slate-900">
            <span className="text-brand-700 tabular-nums">
              {resolvedCount} / {items.length}
            </span>{' '}
            {t('pickingProgress')}
          </p>
          <Badge variant="brand" size="md" className="tabular-nums">
            {progressPercent}%
          </Badge>
        </div>

        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-surface-muted">
          <div
            className="h-full rounded-full bg-brand-600 transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {awaitingSubCount > 0 && (
          <div className="mt-3">
            <Badge variant="warning" size="md" dot pulse>
              <Clock className="h-3.5 w-3.5" />
              <span>
                {awaitingSubCount} {t('awaitingCustomerSub')}
              </span>
            </Badge>
          </div>
        )}
      </Card>

      {/* Item Cards */}
      <div className="space-y-3">
        {items.map((item) => {
          const displayName = item.customName || item.nameSnapshot;
          const isCustom = Boolean(item.customName) && !item.productId;
          const isBusy = submittingItemId === item.id;
          const isFound = item.status === OrderItemStatus.FOUND;
          const isSub =
            item.status === OrderItemStatus.SUBSTITUTION_PROPOSED ||
            item.status === OrderItemStatus.SUBSTITUTED;
          const isNotFound = item.status === OrderItemStatus.NOT_FOUND;

          return (
            <Card
              key={item.id}
              padding="md"
              className={cn(
                'rounded-3xl transition',
                (isFound || item.status === OrderItemStatus.SUBSTITUTED) &&
                  'border-brand-200 bg-brand-50/25',
                item.status === OrderItemStatus.SUBSTITUTION_PROPOSED &&
                  'border-amber-200 bg-amber-50/30',
                isNotFound && 'bg-surface-muted/75 opacity-85',
              )}
            >
              {/* Item Header */}
              <div className="flex items-start gap-3">
                <ProtectedImage
                  src={item.imageUrl}
                  alt={displayName}
                  resolveUrl={resolveAssetUrl}
                  getAccessToken={getStoredAccessToken}
                  className="h-14 w-14 shrink-0 rounded-2xl"
                  fallback={
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-surface-border bg-surface-muted text-slate-400">
                      <Package className="h-6 w-6" />
                    </div>
                  }
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isCustom && (
                      <Badge variant="accent" size="sm">
                        {t('customItemBadge')}
                      </Badge>
                    )}
                    <Badge
                      variant={ITEM_STATUS_BADGE_VARIANT[item.status]}
                      size="sm"
                      dot={
                        item.status === OrderItemStatus.SUBSTITUTION_PROPOSED
                      }
                      pulse={
                        item.status === OrderItemStatus.SUBSTITUTION_PROPOSED
                      }
                    >
                      {itemStatusLabel(item.status)}
                    </Badge>
                  </div>

                  <h4
                    className={cn(
                      'mt-1.5 text-sm font-extrabold text-slate-900',
                      isNotFound && 'line-through text-slate-500',
                    )}
                  >
                    {displayName}
                  </h4>

                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                    <span className="font-extrabold text-slate-900 tabular-nums">
                      {item.requestedQty} {unitLabel(item.unit)}
                    </span>
                    <span className="text-slate-500 tabular-nums">
                      {t('estPriceLabel')}:{' '}
                      {formatUzs(item.estimatedUnitPrice, locale)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Policy & Customer Note */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <Badge variant="neutral" size="sm">
                  {substitutionPolicyLabel(item.substitutionPolicy)}
                </Badge>
              </div>

              {item.note && (
                <div className="mt-2.5 flex items-start gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
                  <MessageSquareText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                  <div>
                    <span className="font-bold">{t('customerNoteLabel')}: </span>
                    <span>{item.note}</span>
                  </div>
                </div>
              )}

              {/* Status Details (Found / Substitution) */}
              {isFound &&
                item.actualQty !== null &&
                item.actualUnitPrice !== null && (
                  <div className="mt-2.5 flex items-center justify-between rounded-2xl border border-brand-200 bg-brand-50 px-3.5 py-2 text-xs text-brand-900">
                    <span className="font-bold tabular-nums">
                      {item.actualQty} {unitLabel(item.unit)} ×{' '}
                      {formatUzs(item.actualUnitPrice, locale)}
                    </span>
                    <span className="font-black text-brand-700 tabular-nums">
                      {formatUzs(item.actualQty * item.actualUnitPrice, locale)}
                    </span>
                  </div>
                )}

              {isSub && item.replacementName && (
                <div
                  className={cn(
                    'mt-2.5 flex items-center gap-2.5 rounded-2xl border px-3 py-2 text-xs',
                    item.status === OrderItemStatus.SUBSTITUTED
                      ? 'border-brand-200 bg-brand-50 text-brand-900'
                      : 'border-amber-200 bg-amber-50 text-amber-950',
                  )}
                >
                  {item.replacementImageUrl && (
                    <ProtectedImage
                      src={item.replacementImageUrl}
                      alt={item.replacementName}
                      resolveUrl={resolveAssetUrl}
                      getAccessToken={getStoredAccessToken}
                      className="h-11 w-11 shrink-0 rounded-xl"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-bold">
                      {item.status === OrderItemStatus.SUBSTITUTED
                        ? t('confirmedReplacement')
                        : t('proposedReplacement')}{' '}
                      {item.replacementName}
                    </p>
                    {item.replacementPrice !== null && (
                      <p className="font-extrabold tabular-nums">
                        {formatUzs(item.replacementPrice, locale)}
                      </p>
                    )}
                    {item.status === OrderItemStatus.SUBSTITUTION_PROPOSED && (
                      <p className="mt-0.5 text-[11px] font-semibold text-amber-700 animate-pulse">
                        {t('waitingCustomerReply')}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 3 Large Thumb-Friendly Picking Action Buttons */}
              {!readOnly && (
                <div className="mt-3.5 grid grid-cols-3 gap-2">
                  <Button
                    type="button"
                    variant={isFound ? 'primary' : 'outline'}
                    disabled={isBusy}
                    onClick={() => openFoundModal(item)}
                    leftIcon={<Check className="h-4 w-4" />}
                    className={cn(
                      'h-12 px-2 text-xs font-extrabold rounded-2xl',
                      !isFound &&
                        'border-brand-200 bg-brand-50/70 text-brand-800 hover:bg-brand-100',
                    )}
                  >
                    <span className="truncate">{t('btnFound')}</span>
                  </Button>

                  <Button
                    type="button"
                    variant={isSub ? 'accent' : 'outline'}
                    disabled={isBusy}
                    onClick={() => openSubModal(item)}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                    className={cn(
                      'h-12 px-2 text-xs font-extrabold rounded-2xl',
                      !isSub &&
                        'border-amber-200 bg-amber-50/80 text-amber-900 hover:bg-amber-100',
                    )}
                  >
                    <span className="truncate">{t('btnSubstitute')}</span>
                  </Button>

                  <Button
                    type="button"
                    variant={isNotFound ? 'danger' : 'outline'}
                    loading={isBusy}
                    disabled={isBusy}
                    onClick={() =>
                      void submitPick(item.id, {
                        status: OrderItemStatus.NOT_FOUND,
                      })
                    }
                    leftIcon={<X className="h-4 w-4" />}
                    className={cn(
                      'h-12 px-2 text-xs font-extrabold rounded-2xl',
                      !isNotFound &&
                        'border-rose-200 bg-rose-50/80 text-rose-800 hover:bg-rose-100',
                    )}
                  >
                    <span className="truncate">{t('btnNotFound')}</span>
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* FOUND Modal / Bottom Sheet */}
      <Modal
        open={Boolean(foundItem)}
        onClose={() => setFoundItem(null)}
        title={t('foundModalTitle')}
        subtitle={
          foundItem ? foundItem.customName || foundItem.nameSnapshot : undefined
        }
        maxWidth="md"
      >
        {foundItem && (
          <form onSubmit={handleConfirmFound} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Input
                label={`${t('actualQtyLabel')} (${unitLabel(foundItem.unit)})`}
                type="number"
                step="0.01"
                min="0.01"
                inputMode="decimal"
                value={actualQtyInput}
                onChange={(e) => setActualQtyInput(e.target.value)}
                required
                className="h-12 text-base font-extrabold tabular-nums"
              />

              <Input
                label={t('actualUnitPriceLabel')}
                type="number"
                step="100"
                min="0"
                inputMode="numeric"
                value={actualPriceInput}
                onChange={(e) => setActualPriceInput(e.target.value)}
                required
                className="h-12 text-base font-extrabold tabular-nums"
              />
            </div>

            <div className="flex items-center justify-between rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3">
              <span className="text-xs font-bold text-brand-800">
                {t('lineTotalLabel')}
              </span>
              <span className="text-base font-black text-brand-700 tabular-nums">
                {formatUzs(foundLineTotal, locale)}
              </span>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="xl"
              fullWidth
              loading={submittingItemId === foundItem.id}
              className="h-12 font-extrabold"
            >
              {t('confirmFoundBtn')}
            </Button>
          </form>
        )}
      </Modal>

      {/* SUBSTITUTION Modal / Bottom Sheet */}
      <Modal
        open={Boolean(subItem)}
        onClose={() => setSubItem(null)}
        title={t('subModalTitle')}
        subtitle={
          subItem ? subItem.customName || subItem.nameSnapshot : undefined
        }
        maxWidth="md"
      >
        {subItem && (
          <form onSubmit={handleConfirmSub} className="space-y-3.5">
            <Input
              label={t('replacementNameLabel')}
              type="text"
              value={replacementName}
              onChange={(e) => setReplacementName(e.target.value)}
              placeholder={t('replacementNamePlaceholder')}
              required
              className="h-12 font-semibold"
            />

            <Input
              label={t('replacementPriceLabel')}
              type="number"
              step="100"
              min="100"
              inputMode="numeric"
              value={replacementPriceInput}
              onChange={(e) => setReplacementPriceInput(e.target.value)}
              required
              className="h-12 text-base font-extrabold tabular-nums"
            />

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {t('replacementPhotoLabel')}
              </label>
              <FileUploadButton
                bucket="chat"
                capture="environment"
                compact={!replacementImageUrl}
                value={replacementImageUrl}
                onChange={setReplacementImageUrl}
                label={t('uploadPhoto')}
              />
            </div>

            <Input
              label={t('noteOptionalLabel')}
              type="text"
              value={replacementNote}
              onChange={(e) => setReplacementNote(e.target.value)}
              placeholder={t('noteOptionalPlaceholder')}
              className="h-11"
            />

            <Button
              type="submit"
              variant="accent"
              size="xl"
              fullWidth
              loading={submittingItemId === subItem.id}
              className="h-12 font-extrabold"
            >
              {t('sendProposalBtn')}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
