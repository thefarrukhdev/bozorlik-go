'use client';

import {
  CreateOrderInput,
  DEFAULT_PRICING_POLICY,
  PaymentMethod,
  SUBSTITUTION_POLICY_LABELS,
  SubstitutionPolicy,
  UNIT_LABELS,
  calculateDistanceKm,
  calculateOrderTotals,
  formatUzs,
} from '@bozorlik/shared';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  cn,
  useToast,
} from '@bozorlik/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Lock,
  MapPin,
  ShoppingBag,
  Sparkles,
  Store,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import React, { useMemo, useState } from 'react';
import { useAddress } from '@/lib/address';
import { createOrder, getPricingPolicy } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useCart } from '@/lib/cart';
import { pickLocalizedText, useI18n } from '@/lib/i18n';

const POLICIES: SubstitutionPolicy[] = [
  SubstitutionPolicy.ASK_ME,
  SubstitutionPolicy.BEST_MATCH,
  SubstitutionPolicy.REMOVE_ITEM,
];

export default function CheckoutPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { locale, t } = useI18n();
  const { isAuthenticated, openLoginModal } = useAuth();
  const { selectedAddress, openAddressModal } = useAddress();
  const {
    storeBranchId,
    branchSnapshot,
    items,
    itemsSubtotal,
    updateItemPolicy,
    toOrderItemsInput,
    clearCart,
  } = useCart();
  const toast = useToast();

  const deliverySlots = useMemo(
    () => [
      {
        value: 'Hozir tezda (45-60 daq)',
        title: t.checkout.slots.now.title,
        desc: t.checkout.slots.now.desc,
      },
      {
        value: 'Bugun 18:00-20:00',
        title: t.checkout.slots.todayEvening.title,
        desc: t.checkout.slots.todayEvening.desc,
      },
      {
        value: 'Ertaga 10:00-12:00',
        title: t.checkout.slots.tomorrowMorning.title,
        desc: t.checkout.slots.tomorrowMorning.desc,
      },
    ],
    [t],
  );

  const [scheduledSlot, setScheduledSlot] = useState<string>(
    'Hozir tezda (45-60 daq)',
  );
  const [globalPolicy, setGlobalPolicy] = useState<SubstitutionPolicy>(
    SubstitutionPolicy.ASK_ME,
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PaymentMethod.CASH_ON_DELIVERY,
  );

  const { data: pricingPolicy = DEFAULT_PRICING_POLICY } = useQuery({
    queryKey: ['pricing-policy'],
    queryFn: getPricingPolicy,
    staleTime: 300_000,
  });

  const distanceKm = branchSnapshot
    ? calculateDistanceKm(
        selectedAddress.lat,
        selectedAddress.lng,
        branchSnapshot.lat,
        branchSnapshot.lng,
      )
    : 0;

  const totals = calculateOrderTotals({
    itemsSubtotal,
    distanceKm,
    pricing: pricingPolicy,
  });

  const createOrderMutation = useMutation({
    mutationFn: createOrder,
    onSuccess: (createdOrder) => {
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      clearCart();
      router.push(`/orders/${createdOrder.id}`);
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : t.common.error;
      toast.error(msg);
    },
  });

  const submitOrder = () => {
    if (!storeBranchId || items.length === 0) return;

    const payload: CreateOrderInput = {
      storeBranchId,
      address: {
        label: selectedAddress.label,
        addressText: selectedAddress.addressText,
        lat: selectedAddress.lat,
        lng: selectedAddress.lng,
        entrance: selectedAddress.entrance,
        floor: selectedAddress.floor,
        apartment: selectedAddress.apartment,
        comment: selectedAddress.comment,
      },
      substitutionPolicy: globalPolicy,
      paymentMethod,
      scheduledSlot,
      items: toOrderItemsInput(),
    };

    createOrderMutation.mutate(payload);
  };

  const handlePlaceOrder = () => {
    if (!isAuthenticated) {
      openLoginModal(() => {
        // User signed in via modal
      });
      return;
    }
    submitOrder();
  };

  if (items.length === 0 || !branchSnapshot || !storeBranchId) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <EmptyState
          icon={<ShoppingBag className="h-7 w-7" />}
          title={t.checkout.emptyCartTitle}
          description={t.checkout.emptyCartDesc}
          action={
            <Link href="/">
              <Button variant="primary" size="lg">
                {t.checkout.goShopping}
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <Link
        href="/"
        className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition hover:text-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        {t.checkout.backToStore}
      </Link>

      <h1 className="mb-6 text-2xl font-extrabold tracking-tight text-slate-900">
        {t.checkout.title}
      </h1>

      {!isAuthenticated && (
        <div className="mb-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-amber-300 bg-amber-50 p-5 shadow-card sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-amber-950">
                {t.checkout.loginRequiredTitle}
              </h2>
              <p className="mt-0.5 text-xs text-amber-900/80">
                {t.checkout.loginRequiredDesc}
              </p>
            </div>
          </div>
          <Button
            variant="primary"
            size="md"
            onClick={() => openLoginModal()}
            className="shrink-0"
          >
            {t.checkout.loginBtn}
          </Button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Checkout Form */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. Delivery Address */}
          <Card padding="md">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">
                {t.checkout.addressSection}
              </h2>
              <Button variant="secondary" size="sm" onClick={openAddressModal}>
                {t.checkout.change}
              </Button>
            </div>

            <div className="mt-3.5 flex items-start gap-3 rounded-2xl border border-surface-border bg-surface-canvas p-3.5">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
              <div className="space-y-1 text-sm">
                <p className="font-bold text-slate-900">
                  {selectedAddress.label}
                </p>
                <p className="text-slate-700">{selectedAddress.addressText}</p>
                {(selectedAddress.entrance ||
                  selectedAddress.floor ||
                  selectedAddress.apartment) && (
                  <p className="text-xs text-slate-500">
                    {selectedAddress.entrance &&
                      `${t.address.entranceField}: ${selectedAddress.entrance} `}
                    {selectedAddress.floor &&
                      `· ${t.address.floorField}: ${selectedAddress.floor} `}
                    {selectedAddress.apartment &&
                      `· ${t.address.apartmentField}: ${selectedAddress.apartment}`}
                  </p>
                )}
                {selectedAddress.comment && (
                  <p className="text-xs italic text-slate-500">
                    “{selectedAddress.comment}”
                  </p>
                )}
              </div>
            </div>
          </Card>

          {/* 2. Delivery Slot */}
          <Card padding="md">
            <h2 className="mb-3.5 text-base font-bold text-slate-900">
              {t.checkout.slotSection}
            </h2>
            <div className="grid gap-2.5">
              {deliverySlots.map((slot) => {
                const active = scheduledSlot === slot.value;
                return (
                  <button
                    key={slot.value}
                    type="button"
                    onClick={() => setScheduledSlot(slot.value)}
                    className={cn(
                      'flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer',
                      active
                        ? 'border-brand-600 bg-brand-50/50 ring-2 ring-brand-600/20'
                        : 'border-surface-border bg-white hover:border-brand-300',
                    )}
                  >
                    <Clock
                      className={cn(
                        'mt-0.5 h-5 w-5 shrink-0',
                        active ? 'text-brand-600' : 'text-slate-400',
                      )}
                    />
                    <div className="flex-1">
                      <p className="text-sm font-bold text-slate-900">
                        {slot.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {slot.desc}
                      </p>
                    </div>
                    {active && (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600" />
                    )}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* 3. Global Substitution Policy */}
          <Card padding="md">
            <h2 className="text-base font-bold text-slate-900">
              {t.checkout.policySection}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {t.checkout.policyDesc}
            </p>
            <div className="mt-3.5 grid gap-2">
              {POLICIES.map((p) => {
                const active = globalPolicy === p;
                return (
                  <label
                    key={p}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-2xl border p-3 text-sm font-medium transition',
                      active
                        ? 'border-brand-600 bg-brand-50/50 text-brand-900'
                        : 'border-surface-border bg-white text-slate-700 hover:bg-surface-canvas',
                    )}
                  >
                    <input
                      type="radio"
                      name="global-policy"
                      checked={active}
                      onChange={() => setGlobalPolicy(p)}
                      className="accent-brand-600"
                    />
                    <span>{SUBSTITUTION_POLICY_LABELS[p][locale]}</span>
                  </label>
                );
              })}
            </div>
          </Card>

          {/* 4. Payment Method */}
          <Card padding="md">
            <h2 className="mb-3.5 text-base font-bold text-slate-900">
              {t.checkout.paymentSection}
            </h2>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setPaymentMethod(PaymentMethod.CASH_ON_DELIVERY)}
                className={cn(
                  'flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition cursor-pointer',
                  paymentMethod === PaymentMethod.CASH_ON_DELIVERY
                    ? 'border-brand-600 bg-brand-50/50 ring-2 ring-brand-600/20'
                    : 'border-surface-border bg-white hover:border-brand-300',
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <Banknote className="h-5 w-5 text-brand-600" />
                  {paymentMethod === PaymentMethod.CASH_ON_DELIVERY && (
                    <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  )}
                </div>
                <p className="text-sm font-bold text-slate-900">
                  {t.checkout.cashOnDelivery}
                </p>
                <p className="text-xs text-slate-500">{t.checkout.cashDesc}</p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod(PaymentMethod.CARD_ON_DELIVERY)}
                className={cn(
                  'flex flex-col items-start gap-2 rounded-2xl border p-4 text-left transition cursor-pointer',
                  paymentMethod === PaymentMethod.CARD_ON_DELIVERY
                    ? 'border-brand-600 bg-brand-50/50 ring-2 ring-brand-600/20'
                    : 'border-surface-border bg-white hover:border-brand-300',
                )}
              >
                <div className="flex w-full items-center justify-between">
                  <CreditCard className="h-5 w-5 text-brand-600" />
                  {paymentMethod === PaymentMethod.CARD_ON_DELIVERY && (
                    <CheckCircle2 className="h-4 w-4 text-brand-600" />
                  )}
                </div>
                <p className="text-sm font-bold text-slate-900">
                  {t.checkout.cardOnDelivery}
                </p>
                <p className="text-xs text-slate-500">{t.checkout.cardDesc}</p>
              </button>
            </div>
          </Card>
        </div>

        {/* Right Summary Panel */}
        <div className="lg:col-span-5">
          <Card padding="md" className="sticky top-[88px] shadow-elevated">
            <div className="flex items-center gap-2.5 border-b border-surface-border pb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                <Store className="h-5 w-5" />
              </div>
              <div>
                <p className="text-xs font-bold text-brand-700">
                  {branchSnapshot.chainName}
                </p>
                <h3 className="text-sm font-bold text-slate-900">
                  {branchSnapshot.name}
                </h3>
              </div>
            </div>

            <div className="mt-4">
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                {t.checkout.itemsSummary} ({items.length})
              </p>
              <div className="thin-scrollbar max-h-64 space-y-2.5 overflow-y-auto pr-1">
                {items.map((item) => {
                  const title =
                    item.kind === 'custom'
                      ? item.customName || item.nameUz
                      : pickLocalizedText(item.nameUz, item.nameRu, locale);
                  return (
                    <div
                      key={item.localId}
                      className="rounded-xl border border-surface-border bg-surface-canvas/70 p-2.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {item.kind === 'custom' && (
                              <Badge variant="accent" size="sm">
                                <Sparkles className="h-3 w-3" />
                                {t.cart.customTag}
                              </Badge>
                            )}
                            <span className="font-bold text-slate-900">
                              {title}
                            </span>
                          </div>
                          <span className="mt-0.5 block text-[11px] text-slate-500">
                            {item.requestedQty} {UNIT_LABELS[item.unit][locale]}
                            {item.note ? ` · ${item.note}` : ''}
                          </span>
                        </div>
                        <span className="shrink-0 font-extrabold text-slate-900">
                          {item.estimatedUnitPrice > 0
                            ? formatUzs(
                                item.estimatedUnitPrice * item.requestedQty,
                                locale,
                              )
                            : '—'}
                        </span>
                      </div>

                      <select
                        value={item.substitutionPolicy}
                        onChange={(e) =>
                          updateItemPolicy(
                            item.localId,
                            e.target.value as SubstitutionPolicy,
                          )
                        }
                        className="mt-2 w-full rounded-lg border border-surface-border bg-white px-2 py-1 text-[11px] text-slate-600 outline-none focus:border-brand-600"
                      >
                        {POLICIES.map((p) => (
                          <option key={p} value={p}>
                            {SUBSTITUTION_POLICY_LABELS[p][locale]}
                          </option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-surface-border pt-4 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>{t.cart.itemsSubtotal}</span>
                <span className="font-semibold text-slate-800">
                  {formatUzs(totals.itemsSubtotal, locale)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  {t.cart.serviceFee} ({pricingPolicy.serviceFeePercent}%)
                </span>
                <span className="font-semibold text-slate-800">
                  {formatUzs(totals.serviceFee, locale)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>
                  {t.cart.deliveryFee} ({distanceKm.toFixed(1)} {t.stores.kmAway})
                </span>
                <span className="font-semibold text-slate-800">
                  {formatUzs(totals.deliveryFee, locale)}
                </span>
              </div>
              <div className="flex justify-between border-t border-surface-border pt-2.5 text-base font-extrabold text-slate-900">
                <span>{t.cart.estimatedTotal}</span>
                <span className="text-brand-700">
                  {formatUzs(totals.total, locale)}
                </span>
              </div>
            </div>

            <p className="mt-2.5 text-xs text-slate-500">{t.cart.finalNote}</p>

            <Button
              variant="primary"
              size="xl"
              fullWidth
              loading={createOrderMutation.isPending}
              onClick={handlePlaceOrder}
              className="mt-5"
            >
              {createOrderMutation.isPending
                ? t.checkout.placingOrder
                : t.checkout.placeOrder}
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
