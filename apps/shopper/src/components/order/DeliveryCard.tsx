'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  KeyRound,
  MapPin,
  Navigation,
  Phone,
  Receipt,
  Truck,
  User,
} from 'lucide-react';
import {
  formatUzs,
  OrderDetailDto,
  OrderStatus,
  PaymentMethod,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  ProtectedImage,
  useToast,
} from '@bozorlik/ui';
import {
  getStoredAccessToken,
  resolveAssetUrl,
  shopperApi,
} from '@/lib/api';
import { useI18n } from '@/lib/i18n';
import {
  buildGoogleMapsUrl,
  buildYandexMapsUrl,
  formatPhoneDisplay,
} from '@/lib/utils';

interface DeliveryCardProps {
  order: OrderDetailDto;
  onUpdated: () => Promise<void> | void;
}

export function DeliveryCard({ order, onUpdated }: DeliveryCardProps) {
  const { locale, t, paymentMethodLabel } = useI18n();
  const { showToast } = useToast();

  const [pin, setPin] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);
  const [submittingPin, setSubmittingPin] = useState(false);

  const addr = order.addressSnapshot;
  const amountToCollect = order.finalTotal ?? order.estimatedTotal;

  async function handleStartDelivery() {
    setSubmittingStatus(true);
    try {
      await shopperApi.updateOrderStatus(order.id, OrderStatus.ON_THE_WAY);
      await onUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setSubmittingStatus(false);
    }
  }

  async function handleCompleteDelivery(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = pin.replace(/\D/g, '');
    if (cleaned.length !== 4) {
      showToast(t('deliveryPinHint'), 'warning');
      return;
    }

    setSubmittingPin(true);
    try {
      await shopperApi.deliverOrder(order.id, { deliveryPin: cleaned });
      showToast(t('deliveredSuccessTitle'), 'success');
      await onUpdated();
    } catch (err) {
      showToast(err instanceof Error ? err.message : t('errorGeneric'), 'error');
    } finally {
      setSubmittingPin(false);
    }
  }

  return (
    <div className="space-y-4">
      {order.requiresPriceApproval && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-semibold text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
          <span>{t('priceApprovalBanner')}</span>
        </div>
      )}

      {/* Customer & Address Card */}
      <Card padding="md" className="rounded-3xl">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold uppercase tracking-wider text-slate-700">
            {t('customerInfoTitle')}
          </h3>
          {order.receiptImageUrl && (
            <Badge variant="success" size="sm">
              <Receipt className="h-3 w-3" />
              <span>{t('receiptUploaded')}</span>
            </Badge>
          )}
        </div>

        {/* Customer Contact + 1-Tap Tel Call */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-surface-border bg-surface-canvas p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 shadow-card">
              <User className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-extrabold text-slate-900">
                {order.customer.fullName || t('customerRole')}
              </p>
              <p className="font-mono text-xs font-semibold text-slate-500">
                {formatPhoneDisplay(order.customer.phone)}
              </p>
            </div>
          </div>

          <a
            href={`tel:${order.customer.phone}`}
            className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-2xl bg-brand-700 px-4 text-xs font-extrabold text-white shadow-sm transition hover:bg-brand-800 active:scale-95"
          >
            <Phone className="h-4 w-4" />
            <span>{t('callCustomer')}</span>
          </a>
        </div>

        {/* Full Address */}
        <div className="mt-3 rounded-2xl border border-surface-border bg-surface-canvas/70 p-3.5">
          <div className="flex items-start gap-2.5">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
            <div className="min-w-0 flex-1">
              <Badge variant="neutral" size="sm">
                {addr.label}
              </Badge>
              <p className="mt-1.5 text-sm font-bold leading-snug text-slate-900">
                {addr.addressText}
              </p>
            </div>
          </div>

          {(addr.entrance || addr.floor || addr.apartment) && (
            <div className="mt-3 grid grid-cols-3 gap-2 border-t border-surface-border pt-2.5 text-center text-xs">
              <div className="rounded-xl bg-white py-1.5">
                <span className="block text-[10px] font-semibold text-slate-400">
                  {t('entranceLabel')}
                </span>
                <span className="font-extrabold text-slate-800">
                  {addr.entrance || '—'}
                </span>
              </div>
              <div className="rounded-xl bg-white py-1.5">
                <span className="block text-[10px] font-semibold text-slate-400">
                  {t('floorLabel')}
                </span>
                <span className="font-extrabold text-slate-800">
                  {addr.floor || '—'}
                </span>
              </div>
              <div className="rounded-xl bg-white py-1.5">
                <span className="block text-[10px] font-semibold text-slate-400">
                  {t('apartmentLabel')}
                </span>
                <span className="font-extrabold text-slate-800">
                  {addr.apartment || '—'}
                </span>
              </div>
            </div>
          )}

          {addr.comment && (
            <p className="mt-2.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-950">
              <span className="font-bold">{t('addressCommentLabel')}: </span>
              {addr.comment}
            </p>
          )}
        </div>

        {/* 1-Tap External Maps Links */}
        <div className="mt-3 grid grid-cols-2 gap-2.5">
          <a
            href={buildYandexMapsUrl(addr.lat, addr.lng)}
            target="_blank"
            rel="noreferrer"
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-amber-300 bg-amber-50 px-3 text-xs font-extrabold text-slate-900 transition hover:bg-amber-100 active:scale-95"
          >
            <Navigation className="h-4 w-4 text-rose-600" />
            <span>{t('openInYandex')}</span>
            <ExternalLink className="h-3.5 w-3.5 text-slate-500" />
          </a>

          <a
            href={buildGoogleMapsUrl(addr.lat, addr.lng)}
            target="_blank"
            rel="noreferrer"
            className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-sky-200 bg-sky-50 px-3 text-xs font-extrabold text-sky-900 transition hover:bg-sky-100 active:scale-95"
          >
            <MapPin className="h-4 w-4 text-sky-600" />
            <span>{t('openInGoogle')}</span>
            <ExternalLink className="h-3.5 w-3.5 text-sky-600" />
          </a>
        </div>

        {/* Receipt Preview via ProtectedImage */}
        {order.receiptImageUrl && (
          <div className="mt-3.5 space-y-1.5 border-t border-surface-border pt-3.5">
            <p className="text-xs font-bold text-slate-600">
              {t('receiptPhotoLabel')}
            </p>
            <ProtectedImage
              src={order.receiptImageUrl}
              alt={t('receiptPhotoLabel')}
              resolveUrl={resolveAssetUrl}
              getAccessToken={getStoredAccessToken}
              className="h-36 w-full rounded-2xl"
            />
          </div>
        )}
      </Card>

      {/* Stage CHECKOUT_CONFIRMED -> Start Delivery */}
      {order.status === OrderStatus.CHECKOUT_CONFIRMED && (
        <Button
          type="button"
          variant="primary"
          size="xl"
          fullWidth
          loading={submittingStatus}
          onClick={handleStartDelivery}
          leftIcon={<Truck className="h-5 w-5" />}
          className="h-14 font-extrabold shadow-sm"
        >
          {t('startDeliveryBtn')}
        </Button>
      )}

      {/* Stage ON_THE_WAY -> Collect & PIN Complete */}
      {order.status === OrderStatus.ON_THE_WAY && (
        <Card padding="md" className="space-y-4 rounded-3xl border-brand-200">
          {/* Amount to Collect */}
          <div className="rounded-2xl bg-brand-900 p-4 text-white">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-200">
                {t('collectAmountTitle')}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">
                {order.paymentMethod === PaymentMethod.CASH_ON_DELIVERY ? (
                  <Banknote className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <CreditCard className="h-3.5 w-3.5 text-sky-300" />
                )}
                {paymentMethodLabel(order.paymentMethod)}
              </span>
            </div>
            <p className="mt-1.5 text-2xl font-black text-emerald-300 tabular-nums">
              {formatUzs(amountToCollect, locale)}
            </p>
          </div>

          {/* 4-Digit Delivery PIN Input */}
          <form onSubmit={handleCompleteDelivery} className="space-y-3">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-700">
                <KeyRound className="h-4 w-4 text-brand-700" />
                <span>{t('deliveryPinTitle')}</span>
              </label>
              <p className="mb-2.5 text-xs text-slate-500">
                {t('deliveryPinHint')}
              </p>

              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={pin}
                onChange={(e) =>
                  setPin(e.target.value.replace(/\D/g, '').slice(0, 4))
                }
                placeholder="• • • •"
                required
                className="h-16 w-full rounded-2xl border-2 border-surface-border bg-surface-canvas text-center font-mono text-3xl font-black tracking-[0.5em] text-slate-900 outline-none transition focus:border-brand-700 focus:bg-white focus:ring-4 focus:ring-brand-500/15"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="xl"
              fullWidth
              loading={submittingPin}
              disabled={pin.length !== 4}
              leftIcon={<CheckCircle2 className="h-5 w-5" />}
              className="h-14 font-extrabold shadow-sm"
            >
              {t('completeDeliveryBtn')}
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
