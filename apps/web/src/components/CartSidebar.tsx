'use client';

import {
  DEFAULT_PRICING_POLICY,
  PricingPolicy,
  SUBSTITUTION_POLICY_LABELS,
  SubstitutionPolicy,
  UNIT_LABELS,
  calculateDistanceKm,
  calculateOrderTotals,
  formatUzs,
} from '@bozorlik/shared';
import { Badge, Button, EmptyState } from '@bozorlik/ui';
import {
  ArrowRight,
  FilePlus2,
  Minus,
  Plus,
  ShoppingBag,
  PenLine,
  Trash2,
  X,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import React from 'react';
import { useAddress } from '@/lib/address';
import { getQtyStep, useCart } from '@/lib/cart';
import { pickLocalizedText, useI18n } from '@/lib/i18n';
import { GroceryArtwork } from './CategoryArtwork';

interface CartPanelProps {
  pricingPolicy?: PricingPolicy;
  onOpenCustomItem?: () => void;
  onCloseMobile?: () => void;
}

const POLICIES: SubstitutionPolicy[] = [
  SubstitutionPolicy.ASK_ME,
  SubstitutionPolicy.BEST_MATCH,
  SubstitutionPolicy.REMOVE_ITEM,
];

export function CartPanel({
  pricingPolicy = DEFAULT_PRICING_POLICY,
  onOpenCustomItem,
  onCloseMobile,
}: CartPanelProps) {
  const router = useRouter();
  const { locale, t } = useI18n();
  const { selectedAddress } = useAddress();
  const {
    branchSnapshot,
    items,
    itemsSubtotal,
    updateItemQty,
    updateItemPolicy,
    removeItem,
    clearCart,
  } = useCart();

  const distanceKm = branchSnapshot
    ? (branchSnapshot.distanceKm ??
      calculateDistanceKm(
        selectedAddress.lat,
        selectedAddress.lng,
        branchSnapshot.lat,
        branchSnapshot.lng,
      ))
    : 0;

  const totals = calculateOrderTotals({
    itemsSubtotal,
    distanceKm,
    pricing: pricingPolicy,
  });

  const handleCheckout = () => {
    onCloseMobile?.();
    router.push('/checkout');
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-surface-card">
      <div className="flex items-center justify-between border-b border-surface-border px-5 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md border border-surface-border bg-surface-muted text-brand-700">
            <ShoppingBag className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-stone-900">{t.cart.title}</h2>
            {branchSnapshot && (
              <p className="text-xs font-semibold text-brand-700">
                {branchSnapshot.chainName} · {branchSnapshot.name}
              </p>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="rounded-lg px-2 py-1 text-xs font-semibold text-stone-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
            >
              {t.cart.clearCart}
            </button>
          )}
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-xl p-1.5 text-stone-400 transition hover:bg-surface-muted hover:text-stone-700 lg:hidden cursor-pointer"
              aria-label={t.common.close}
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>
      </div>

      {items.length === 0 ? (
        <div className="flex items-center justify-center p-5">
          <EmptyState
            icon={<ShoppingBag className="h-6 w-6" />}
            title={t.cart.emptyTitle}
            description={t.cart.emptyDesc}
            className="w-full bg-surface-canvas/70"
            action={
              onOpenCustomItem ? (
                <Button
                  variant="accent"
                  size="sm"
                  leftIcon={<FilePlus2 className="h-4 w-4" />}
                  onClick={() => {
                    onCloseMobile?.();
                    onOpenCustomItem();
                  }}
                >
                  {t.cart.addCustomQuick}
                </Button>
              ) : undefined
            }
          />
        </div>
      ) : (
        <>
          <div className="thin-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {items.map((item) => {
              const title =
                item.kind === 'custom'
                  ? item.customName || item.nameUz
                  : pickLocalizedText(item.nameUz, item.nameRu, locale);
              const step = getQtyStep(item.unit);
              const lineTotal = item.estimatedUnitPrice * item.requestedQty;

              return (
                <div
                  key={item.localId}
                  className="rounded-xl border border-surface-border bg-surface-canvas p-3"
                >
                  <div className="flex items-start gap-3">
                    {item.kind === 'custom' ? (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-md border border-dashed border-stone-400 text-stone-600">
                        <PenLine className="h-5 w-5" />
                      </div>
                    ) : (
                      <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-surface-border">
                        <GroceryArtwork
                          primaryUrl={item.imageUrl}
                          categorySlug={item.categorySlug}
                          alt={title}
                          iconSize="sm"
                        />
                      </div>
                    )}

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {item.kind === 'custom' && (
                            <Badge variant="accent" size="sm" className="mb-1">
                              {t.cart.customTag}
                            </Badge>
                          )}
                          <p className="line-clamp-2 text-sm font-bold text-stone-900">
                            {title}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeItem(item.localId)}
                          className="rounded-lg p-1 text-stone-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      {item.note && (
                        <p className="mt-1 text-xs text-stone-500">
                          {t.cart.notePrefix} {item.note}
                        </p>
                      )}

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-xl border border-surface-border bg-white p-0.5">
                          <button
                            type="button"
                            onClick={() =>
                              updateItemQty(
                                item.localId,
                                item.requestedQty - step,
                              )
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-600 transition hover:bg-surface-muted cursor-pointer"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[54px] px-1.5 text-center text-xs font-bold text-stone-900">
                            {item.requestedQty} {UNIT_LABELS[item.unit][locale]}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateItemQty(
                                item.localId,
                                item.requestedQty + step,
                              )
                            }
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-brand-700 transition hover:bg-brand-50 cursor-pointer"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <span className="text-xs font-extrabold text-stone-900">
                          {item.estimatedUnitPrice > 0
                            ? formatUzs(lineTotal, locale)
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center gap-2 border-t border-surface-border/80 pt-2">
                    <span className="shrink-0 text-[11px] font-medium text-stone-500">
                      {t.cart.substitutionLabel}
                    </span>
                    <select
                      value={item.substitutionPolicy}
                      onChange={(e) =>
                        updateItemPolicy(
                          item.localId,
                          e.target.value as SubstitutionPolicy,
                        )
                      }
                      className="w-full rounded-lg border border-surface-border bg-white px-2 py-1 text-[11px] font-medium text-stone-700 outline-none focus:border-brand-600"
                    >
                      {POLICIES.map((p) => (
                        <option key={p} value={p}>
                          {SUBSTITUTION_POLICY_LABELS[p][locale]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })}

            {onOpenCustomItem && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobile?.();
                  onOpenCustomItem();
                }}
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl border border-dashed border-accent-400 bg-accent-50/60 py-2.5 text-xs font-bold text-accent-600 transition hover:bg-accent-50 cursor-pointer"
              >
                <FilePlus2 className="h-4 w-4" />
                {t.cart.addCustomQuick}
              </button>
            )}
          </div>

          <div className="border-t border-surface-border bg-surface-canvas px-5 py-4">
            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-stone-600">
                <span>{t.cart.itemsSubtotal}</span>
                <span className="font-semibold text-stone-800">
                  {formatUzs(totals.itemsSubtotal, locale)}
                </span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>
                  {t.cart.serviceFee} ({pricingPolicy.serviceFeePercent}%)
                </span>
                <span className="font-semibold text-stone-800">
                  {formatUzs(totals.serviceFee, locale)}
                </span>
              </div>
              <div className="flex justify-between text-stone-600">
                <span>
                  {t.cart.deliveryFee} ({distanceKm.toFixed(1)} {t.stores.kmAway})
                </span>
                <span className="font-semibold text-stone-800">
                  {formatUzs(totals.deliveryFee, locale)}
                </span>
              </div>
              <div className="flex justify-between border-t border-surface-border pt-2 text-sm font-extrabold text-stone-900">
                <span>{t.cart.estimatedTotal}</span>
                <span className="text-brand-700">
                  {formatUzs(totals.total, locale)}
                </span>
              </div>
            </div>

            <p className="mt-2 text-[11px] leading-snug text-stone-500">
              {t.cart.finalNote}
            </p>

            <Button
              variant="primary"
              size="lg"
              fullWidth
              onClick={handleCheckout}
              rightIcon={<ArrowRight className="h-4 w-4" />}
              className="mt-3.5"
            >
              {t.cart.checkoutCta}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

export function MobileCartDrawer({
  pricingPolicy,
  onOpenCustomItem,
}: {
  pricingPolicy?: PricingPolicy;
  onOpenCustomItem?: () => void;
}) {
  const { locale, t } = useI18n();
  const {
    items,
    itemsSubtotal,
    isMobileCartOpen,
    setMobileCartOpen,
  } = useCart();

  return (
    <>
      {items.length > 0 && !isMobileCartOpen && (
        <div className="fixed bottom-4 left-4 right-4 z-40 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileCartOpen(true)}
            className="flex w-full items-center justify-between rounded-2xl bg-brand-700 px-4 py-3.5 text-white shadow-elevated transition hover:bg-brand-800 active:scale-[0.99] cursor-pointer"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/20 text-xs font-bold">
                {items.length}
              </span>
              <span className="text-sm font-semibold">{t.nav.cart}</span>
            </div>
            <span className="text-sm font-extrabold">
              {formatUzs(itemsSubtotal, locale)}
            </span>
          </button>
        </div>
      )}

      {isMobileCartOpen && (
        <div
          className="fixed inset-0 z-[65] flex justify-end bg-stone-950/50 lg:hidden"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setMobileCartOpen(false);
          }}
        >
          <div className="flex h-full w-full max-w-md flex-col border-l border-brand-700 bg-surface-card">
            <CartPanel
              pricingPolicy={pricingPolicy}
              onOpenCustomItem={onOpenCustomItem}
              onCloseMobile={() => setMobileCartOpen(false)}
            />
          </div>
        </div>
      )}
    </>
  );
}
