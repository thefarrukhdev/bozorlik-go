export const UserRole = {
  CUSTOMER: 'CUSTOMER',
  SHOPPER: 'SHOPPER',
  OPERATOR: 'OPERATOR',
  ADMIN: 'ADMIN',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const ShopperVerificationStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  SUSPENDED: 'SUSPENDED',
} as const;
export type ShopperVerificationStatus =
  (typeof ShopperVerificationStatus)[keyof typeof ShopperVerificationStatus];

export const VehicleType = {
  WALK: 'WALK',
  BICYCLE: 'BICYCLE',
  SCOOTER: 'SCOOTER',
  CAR: 'CAR',
} as const;
export type VehicleType = (typeof VehicleType)[keyof typeof VehicleType];

export const ProductUnit = {
  PIECE: 'PIECE',
  KG: 'KG',
  LITER: 'LITER',
} as const;
export type ProductUnit = (typeof ProductUnit)[keyof typeof ProductUnit];

export const SubstitutionPolicy = {
  ASK_ME: 'ASK_ME',
  BEST_MATCH: 'BEST_MATCH',
  REMOVE_ITEM: 'REMOVE_ITEM',
} as const;
export type SubstitutionPolicy =
  (typeof SubstitutionPolicy)[keyof typeof SubstitutionPolicy];

export const PaymentMethod = {
  CASH_ON_DELIVERY: 'CASH_ON_DELIVERY',
  CARD_ON_DELIVERY: 'CARD_ON_DELIVERY',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentStatus = {
  PENDING: 'PENDING',
  PAID: 'PAID',
  REFUNDED: 'REFUNDED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const OrderStatus = {
  CREATED: 'CREATED',
  SEARCHING_SHOPPER: 'SEARCHING_SHOPPER',
  ASSIGNED: 'ASSIGNED',
  AT_STORE: 'AT_STORE',
  PICKING: 'PICKING',
  CHECKOUT_CONFIRMED: 'CHECKOUT_CONFIRMED',
  ON_THE_WAY: 'ON_THE_WAY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
  DISPUTED: 'DISPUTED',
} as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export const OrderItemStatus = {
  PENDING: 'PENDING',
  FOUND: 'FOUND',
  SUBSTITUTION_PROPOSED: 'SUBSTITUTION_PROPOSED',
  SUBSTITUTED: 'SUBSTITUTED',
  NOT_FOUND: 'NOT_FOUND',
} as const;
export type OrderItemStatus =
  (typeof OrderItemStatus)[keyof typeof OrderItemStatus];

export const LedgerEntryType = {
  SHOPPER_EARNING: 'SHOPPER_EARNING',
  PLATFORM_COMMISSION: 'PLATFORM_COMMISSION',
  PAYOUT: 'PAYOUT',
  ADJUSTMENT: 'ADJUSTMENT',
} as const;
export type LedgerEntryType =
  (typeof LedgerEntryType)[keyof typeof LedgerEntryType];

export type Locale = 'uz' | 'ru';
