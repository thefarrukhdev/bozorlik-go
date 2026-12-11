import {
  LedgerEntryType,
  Locale,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductUnit,
  ShopperVerificationStatus,
  SubstitutionPolicy,
  UserRole,
  VehicleType,
} from './enums';
import { PricingPolicy } from './pricing';

export const SOCKET_EVENTS = {
  JOIN_ORDER_ROOM: 'order:join',
  LEAVE_ORDER_ROOM: 'order:leave',
  JOIN_SHOPPER_POOL: 'shopper:join_pool',
  JOIN_ADMIN_DISPATCH: 'admin:join_dispatch',
  ORDER_CREATED: 'order:created',
  ORDER_UPDATED: 'order:updated',
  ORDER_CLAIMED: 'order:claimed',
  ORDER_ITEM_UPDATED: 'order:item_updated',
  CHAT_MESSAGE: 'chat:message',
} as const;

export interface UserDto {
  id: string;
  phone: string;
  fullName: string | null;
  role: UserRole;
  preferredLocale: Locale;
  isActive: boolean;
  createdAt: string;
}

export interface AuthResponseDto {
  accessToken: string;
  refreshToken: string;
  user: UserDto;
}

export interface RequestOtpResponseDto {
  ok: true;
  phone: string;
  expiresInSec: number;
  devOtp?: string;
}

export interface AddressDto {
  id: string;
  userId: string;
  label: string;
  addressText: string;
  lat: number;
  lng: number;
  entrance: string | null;
  floor: string | null;
  apartment: string | null;
  comment: string | null;
  isDefault: boolean;
}

export interface StoreChainDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  accentColor: string | null;
}

export interface StoreBranchDto {
  id: string;
  chainId: string;
  name: string;
  addressText: string;
  lat: number;
  lng: number;
  workingHours: string;
  isActive: boolean;
  chain: StoreChainDto;
  distanceKm?: number;
  estimatedDeliveryFee?: number;
  productCount?: number;
}

export interface CategoryDto {
  id: string;
  nameUz: string;
  nameRu: string;
  slug: string;
  sortOrder: number;
}

export interface StoreProductDto {
  id: string;
  branchId: string;
  productId: string;
  estimatedPrice: number;
  inStock: boolean;
  product: {
    id: string;
    categoryId: string;
    nameUz: string;
    nameRu: string;
    descriptionUz: string | null;
    descriptionRu: string | null;
    unit: ProductUnit;
    imageUrl: string | null;
    sku: string | null;
    category?: CategoryDto;
  };
}

export interface AdminProductDto {
  id: string;
  categoryId: string;
  nameUz: string;
  nameRu: string;
  descriptionUz: string | null;
  descriptionRu: string | null;
  unit: ProductUnit;
  imageUrl: string | null;
  sku: string | null;
  isActive: boolean;
  category: CategoryDto;
  storeOfferings: Array<{
    id: string;
    branchId: string;
    branchName: string;
    estimatedPrice: number;
    inStock: boolean;
  }>;
}

export interface OrderItemDto {
  id: string;
  orderId: string;
  productId: string | null;
  storeProductId: string | null;
  nameSnapshot: string;
  customName: string | null;
  unit: ProductUnit;
  requestedQty: number;
  estimatedUnitPrice: number;
  actualQty: number | null;
  actualUnitPrice: number | null;
  status: OrderItemStatus;
  substitutionPolicy: SubstitutionPolicy;
  replacementName: string | null;
  replacementPrice: number | null;
  replacementImageUrl: string | null;
  imageUrl: string | null;
  note: string | null;
}

export interface OrderMessageDto {
  id: string;
  orderId: string;
  senderId: string;
  senderName: string | null;
  senderRole: UserRole;
  message: string;
  imageUrl: string | null;
  createdAt: string;
}

export interface ShopperProfileDto {
  id: string;
  userId: string;
  status: ShopperVerificationStatus;
  isOnline: boolean;
  vehicleType: VehicleType;
  idDocumentUrl: string | null;
  selfieUrl: string | null;
  verificationNote: string | null;
  ratingAvg: number;
  ratingCount: number;
  completedOrdersCount: number;
  balance: number;
  user?: UserDto;
}

export interface OrderSummaryDto {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  customerId: string;
  shopperId: string | null;
  /** Display name (or phone) of the assigned shopper; only set where the query loads it. */
  shopperName?: string | null;
  storeBranchId: string;
  branchName: string;
  chainName: string;
  addressText: string;
  distanceKm: number;
  itemsCount: number;
  estimatedItemsTotal: number;
  actualItemsTotal: number | null;
  serviceFee: number;
  deliveryFee: number;
  estimatedTotal: number;
  finalTotal: number | null;
  shopperEarning: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  scheduledSlot: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDetailDto extends OrderSummaryDto {
  customer: {
    id: string;
    phone: string;
    fullName: string | null;
  };
  shopper: {
    id: string;
    phone: string;
    fullName: string | null;
    ratingAvg?: number;
    vehicleType?: VehicleType;
  } | null;
  branch: StoreBranchDto;
  addressSnapshot: {
    label: string;
    addressText: string;
    lat: number;
    lng: number;
    entrance?: string | null;
    floor?: string | null;
    apartment?: string | null;
    comment?: string | null;
  };
  substitutionPolicy: SubstitutionPolicy;
  deliveryPin: string | null;
  receiptImageUrl: string | null;
  priceVariancePercent: number | null;
  requiresPriceApproval: boolean;
  customerRating: number | null;
  customerReview: string | null;
  cancelReason: string | null;
  items: OrderItemDto[];
  messages: OrderMessageDto[];
}

export interface PricingConfigDto extends PricingPolicy {
  id: string;
  updatedAt: string;
}

export interface LedgerTransactionDto {
  id: string;
  orderId: string | null;
  orderNumber?: string | null;
  shopperId: string;
  shopperName?: string | null;
  type: LedgerEntryType;
  amount: number;
  description: string;
  createdAt: string;
}

export interface ShopperEarningsDto {
  balance: number;
  todayEarnings: number;
  totalEarnings: number;
  completedOrdersCount: number;
  transactions: LedgerTransactionDto[];
}

export interface AdminDashboardStatsDto {
  ordersToday: number;
  activeOrders: number;
  staleUnassignedOrders: number;
  gmvToday: number;
  commissionToday: number;
  onlineShoppers: number;
  pendingShoppers: number;
  ordersByStatus: Record<OrderStatus, number>;
}

export interface CreateOrderItemInput {
  storeProductId?: string;
  customName?: string;
  unit?: ProductUnit;
  requestedQty: number;
  estimatedUnitPrice?: number;
  substitutionPolicy?: SubstitutionPolicy;
  note?: string;
}

export interface CreateOrderInput {
  storeBranchId: string;
  address: {
    label: string;
    addressText: string;
    lat: number;
    lng: number;
    entrance?: string;
    floor?: string;
    apartment?: string;
    comment?: string;
  };
  substitutionPolicy: SubstitutionPolicy;
  paymentMethod: PaymentMethod;
  scheduledSlot?: string;
  items: CreateOrderItemInput[];
}
