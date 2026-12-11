import { Locale } from './enums';

export interface PricingPolicy {
  baseDeliveryFee: number;
  perKmFee: number;
  freeDeliveryThreshold: number | null;
  serviceFeePercent: number;
  shopperCommissionPercent: number;
  maxPriceVariancePercent: number;
}

export interface OrderEstimateBreakdown {
  itemsSubtotal: number;
  serviceFee: number;
  deliveryFee: number;
  total: number;
  shopperEarning: number;
  platformCommission: number;
}

export const DEFAULT_PRICING_POLICY: PricingPolicy = {
  baseDeliveryFee: 12000,
  perKmFee: 2500,
  freeDeliveryThreshold: null,
  serviceFeePercent: 5,
  shopperCommissionPercent: 15,
  maxPriceVariancePercent: 15,
};

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const earthRadiusKm = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 100) / 100;
}

export function roundUzs(amount: number): number {
  return Math.round(amount / 100) * 100;
}

export function calculateDeliveryFee(
  distanceKm: number,
  pricing: PricingPolicy,
  itemsSubtotal = 0,
): number {
  if (
    pricing.freeDeliveryThreshold !== null &&
    pricing.freeDeliveryThreshold > 0 &&
    itemsSubtotal >= pricing.freeDeliveryThreshold
  ) {
    return 0;
  }
  const billableKm = Math.max(0, distanceKm - 1);
  return roundUzs(pricing.baseDeliveryFee + billableKm * pricing.perKmFee);
}

export function calculateServiceFee(
  itemsSubtotal: number,
  serviceFeePercent: number,
): number {
  return roundUzs((Math.max(0, itemsSubtotal) * serviceFeePercent) / 100);
}

export function calculateOrderTotals(params: {
  itemsSubtotal: number;
  distanceKm: number;
  pricing: PricingPolicy;
}): OrderEstimateBreakdown {
  const itemsSubtotal = Math.max(0, Math.round(params.itemsSubtotal));
  const deliveryFee = calculateDeliveryFee(
    params.distanceKm,
    params.pricing,
    itemsSubtotal,
  );
  const serviceFee = calculateServiceFee(
    itemsSubtotal,
    params.pricing.serviceFeePercent,
  );
  const total = itemsSubtotal + serviceFee + deliveryFee;

  const grossFeePool = deliveryFee + serviceFee;
  const platformCommission = roundUzs(
    (grossFeePool * params.pricing.shopperCommissionPercent) / 100,
  );
  const shopperEarning = Math.max(0, grossFeePool - platformCommission);

  return {
    itemsSubtotal,
    serviceFee,
    deliveryFee,
    total,
    shopperEarning,
    platformCommission,
  };
}

export function calculatePriceVariancePercent(
  estimated: number,
  actual: number,
): number {
  if (estimated <= 0) {
    return actual > 0 ? 100 : 0;
  }
  return Math.round(((actual - estimated) / estimated) * 10000) / 100;
}

export function formatUzs(amount: number, locale: Locale = 'uz'): string {
  const formatted = new Intl.NumberFormat('ru-RU').format(Math.round(amount));
  return locale === 'ru' ? `${formatted} сум` : `${formatted} so‘m`;
}
