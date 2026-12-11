import {
  AddressDto,
  AdminProductDto,
  CategoryDto,
  LedgerTransactionDto,
  OrderDetailDto,
  OrderItemDto,
  OrderMessageDto,
  OrderSummaryDto,
  ShopperProfileDto,
  StoreBranchDto,
  StoreChainDto,
  StoreProductDto,
  UserDto,
} from '@bozorlik/shared';
import {
  Address,
  Category,
  LedgerTransaction,
  Order,
  OrderItem,
  OrderMessage,
  Product,
  ShopperProfile,
  StoreBranch,
  StoreChain,
  StoreProduct,
  User,
} from '@prisma/client';

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    preferredLocale: user.preferredLocale,
    isActive: user.isActive,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toAddressDto(address: Address): AddressDto {
  return {
    id: address.id,
    userId: address.userId,
    label: address.label,
    addressText: address.addressText,
    lat: address.lat,
    lng: address.lng,
    entrance: address.entrance,
    floor: address.floor,
    apartment: address.apartment,
    comment: address.comment,
    isDefault: address.isDefault,
  };
}

export function toCategoryDto(category: Category): CategoryDto {
  return {
    id: category.id,
    nameUz: category.nameUz,
    nameRu: category.nameRu,
    slug: category.slug,
    sortOrder: category.sortOrder,
  };
}

export function toStoreChainDto(chain: StoreChain): StoreChainDto {
  return {
    id: chain.id,
    name: chain.name,
    slug: chain.slug,
    logoUrl: chain.logoUrl,
    accentColor: chain.accentColor,
  };
}

export function toStoreBranchDto(
  branch: StoreBranch & {
    chain: StoreChain;
    _count?: { storeProducts?: number };
  },
  extras?: { distanceKm?: number; estimatedDeliveryFee?: number },
): StoreBranchDto {
  return {
    id: branch.id,
    chainId: branch.chainId,
    name: branch.name,
    addressText: branch.addressText,
    lat: branch.lat,
    lng: branch.lng,
    workingHours: branch.workingHours,
    isActive: branch.isActive,
    chain: toStoreChainDto(branch.chain),
    ...(extras?.distanceKm !== undefined
      ? { distanceKm: extras.distanceKm }
      : {}),
    ...(extras?.estimatedDeliveryFee !== undefined
      ? { estimatedDeliveryFee: extras.estimatedDeliveryFee }
      : {}),
    ...(branch._count?.storeProducts !== undefined
      ? { productCount: branch._count.storeProducts }
      : {}),
  };
}

export function toStoreProductDto(
  sp: StoreProduct & {
    product: Product & { category?: Category };
  },
): StoreProductDto {
  return {
    id: sp.id,
    branchId: sp.branchId,
    productId: sp.productId,
    estimatedPrice: sp.estimatedPrice,
    inStock: sp.inStock,
    product: {
      id: sp.product.id,
      categoryId: sp.product.categoryId,
      nameUz: sp.product.nameUz,
      nameRu: sp.product.nameRu,
      descriptionUz: sp.product.descriptionUz,
      descriptionRu: sp.product.descriptionRu,
      unit: sp.product.unit,
      imageUrl: sp.product.imageUrl,
      sku: sp.product.sku,
      ...(sp.product.category
        ? { category: toCategoryDto(sp.product.category) }
        : {}),
    },
  };
}

export function toAdminProductDto(
  product: Product & {
    category: Category;
    storeOfferings: Array<
      StoreProduct & { branch: { id: string; name: string } }
    >;
  },
): AdminProductDto {
  return {
    id: product.id,
    categoryId: product.categoryId,
    nameUz: product.nameUz,
    nameRu: product.nameRu,
    descriptionUz: product.descriptionUz,
    descriptionRu: product.descriptionRu,
    unit: product.unit,
    imageUrl: product.imageUrl,
    sku: product.sku,
    isActive: product.isActive,
    category: toCategoryDto(product.category),
    storeOfferings: product.storeOfferings.map((o) => ({
      id: o.id,
      branchId: o.branchId,
      branchName: o.branch.name,
      estimatedPrice: o.estimatedPrice,
      inStock: o.inStock,
    })),
  };
}

export function toOrderItemDto(item: OrderItem): OrderItemDto {
  return {
    id: item.id,
    orderId: item.orderId,
    productId: item.productId,
    storeProductId: item.storeProductId,
    nameSnapshot: item.nameSnapshot,
    customName: item.customName,
    unit: item.unit,
    requestedQty: item.requestedQty,
    estimatedUnitPrice: item.estimatedUnitPrice,
    actualQty: item.actualQty,
    actualUnitPrice: item.actualUnitPrice,
    status: item.status,
    substitutionPolicy: item.substitutionPolicy,
    replacementName: item.replacementName,
    replacementPrice: item.replacementPrice,
    replacementImageUrl: item.replacementImageUrl,
    imageUrl: item.imageUrl,
    note: item.note,
  };
}

export function toOrderMessageDto(
  msg: OrderMessage & { sender: User },
): OrderMessageDto {
  return {
    id: msg.id,
    orderId: msg.orderId,
    senderId: msg.senderId,
    senderName: msg.sender.fullName,
    senderRole: msg.sender.role,
    message: msg.message,
    imageUrl: msg.imageUrl,
    createdAt: msg.createdAt.toISOString(),
  };
}

export function toShopperProfileDto(
  profile: ShopperProfile & { user?: User },
): ShopperProfileDto {
  return {
    id: profile.id,
    userId: profile.userId,
    status: profile.status,
    isOnline: profile.isOnline,
    vehicleType: profile.vehicleType,
    idDocumentUrl: profile.idDocumentUrl,
    selfieUrl: profile.selfieUrl,
    verificationNote: profile.verificationNote,
    ratingAvg: profile.ratingAvg,
    ratingCount: profile.ratingCount,
    completedOrdersCount: profile.completedOrdersCount,
    balance: profile.balance,
    ...(profile.user ? { user: toUserDto(profile.user) } : {}),
  };
}

export type OrderWithSummaryRelations = Order & {
  branch: StoreBranch & { chain: StoreChain };
  _count?: { items?: number };
  items?: Array<{ id: string }>;
  /** Present only when the query selects it (e.g. the admin dispatch list). */
  shopper?: Pick<User, 'fullName' | 'phone'> | null;
};

export function toOrderSummaryDto(
  order: OrderWithSummaryRelations,
): OrderSummaryDto {
  const itemsCount =
    order._count?.items ?? (order.items ? order.items.length : 0);

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    customerId: order.customerId,
    shopperId: order.shopperId,
    shopperName: order.shopper
      ? (order.shopper.fullName ?? order.shopper.phone)
      : null,
    storeBranchId: order.storeBranchId,
    branchName: order.branch.name,
    chainName: order.branch.chain.name,
    addressText: order.addressText,
    distanceKm: order.distanceKm,
    itemsCount,
    estimatedItemsTotal: order.estimatedItemsTotal,
    actualItemsTotal: order.actualItemsTotal,
    serviceFee: order.serviceFee,
    deliveryFee: order.deliveryFee,
    estimatedTotal: order.estimatedTotal,
    finalTotal: order.finalTotal,
    shopperEarning: order.shopperEarning,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    scheduledSlot: order.scheduledSlot,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}

export type OrderWithDetailRelations = Order & {
  customer: User;
  shopper: (User & { shopperProfile: ShopperProfile | null }) | null;
  branch: StoreBranch & { chain: StoreChain };
  items: OrderItem[];
  messages: Array<OrderMessage & { sender: User }>;
};

export const ORDER_DETAIL_INCLUDE = {
  customer: true,
  shopper: {
    include: {
      shopperProfile: true,
    },
  },
  branch: {
    include: {
      chain: true,
    },
  },
  items: {
    orderBy: { createdAt: 'asc' as const },
  },
  messages: {
    include: { sender: true },
    orderBy: { createdAt: 'asc' as const },
  },
};

export function toOrderDetailDto(
  order: OrderWithDetailRelations,
  options: { includeDeliveryPin: boolean } = { includeDeliveryPin: false },
): OrderDetailDto {
  const summary = toOrderSummaryDto({
    ...order,
    _count: { items: order.items.length },
  });

  const snapshot = order.addressSnapshot as OrderDetailDto['addressSnapshot'];

  return {
    ...summary,
    customer: {
      id: order.customer.id,
      phone: order.customer.phone,
      fullName: order.customer.fullName,
    },
    shopper: order.shopper
      ? {
          id: order.shopper.id,
          phone: order.shopper.phone,
          fullName: order.shopper.fullName,
          ...(order.shopper.shopperProfile
            ? {
                ratingAvg: order.shopper.shopperProfile.ratingAvg,
                vehicleType: order.shopper.shopperProfile.vehicleType,
              }
            : {}),
        }
      : null,
    branch: toStoreBranchDto(order.branch),
    addressSnapshot: {
      label: snapshot?.label ?? 'Manzil',
      addressText: snapshot?.addressText ?? order.addressText,
      lat: Number(snapshot?.lat ?? 0),
      lng: Number(snapshot?.lng ?? 0),
      entrance: snapshot?.entrance ?? null,
      floor: snapshot?.floor ?? null,
      apartment: snapshot?.apartment ?? null,
      comment: snapshot?.comment ?? null,
    },
    substitutionPolicy: order.substitutionPolicy,
    deliveryPin: options.includeDeliveryPin ? order.deliveryPin : null,
    receiptImageUrl: order.receiptImageUrl,
    priceVariancePercent: order.priceVariancePercent,
    requiresPriceApproval: order.requiresPriceApproval,
    customerRating: order.customerRating,
    customerReview: order.customerReview,
    cancelReason: order.cancelReason,
    items: order.items.map(toOrderItemDto),
    messages: order.messages.map(toOrderMessageDto),
  };
}

export function toLedgerTransactionDto(
  tx: LedgerTransaction & {
    order?: { orderNumber: string } | null;
    shopperProfile?: { user?: { fullName: string | null } } | null;
  },
): LedgerTransactionDto {
  return {
    id: tx.id,
    orderId: tx.orderId,
    orderNumber: tx.order?.orderNumber ?? null,
    shopperId: tx.shopperId,
    shopperName: tx.shopperProfile?.user?.fullName ?? null,
    type: tx.type,
    amount: tx.amount,
    description: tx.description,
    createdAt: tx.createdAt.toISOString(),
  };
}
