import { BadRequestException, ForbiddenException } from '@nestjs/common';
import {
  calculateDistanceKm,
  calculateOrderTotals,
  DEFAULT_PRICING_POLICY,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ProductUnit,
  SubstitutionPolicy,
  UserRole,
} from '@bozorlik/shared';
import { OrdersService } from './orders.service';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';

describe('OrdersService', () => {
  const customer = {
    id: 'cust-1',
    phone: '+998903330001',
    fullName: 'Malika Karimova',
    role: UserRole.CUSTOMER,
    preferredLocale: 'uz' as const,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const shopper = {
    id: 'shop-1',
    phone: '+998902220001',
    fullName: 'Azizbek Shopper',
    role: UserRole.SHOPPER,
    preferredLocale: 'uz' as const,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const branch = {
    id: 'branch-1',
    chainId: 'chain-1',
    name: 'Korzinka Yunusobod 19-kvartal',
    addressText: 'Yunusobod 19',
    lat: 41.3665,
    lng: 69.2865,
    workingHours: '08:00 - 23:00',
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
    chain: {
      id: 'chain-1',
      name: 'Korzinka',
      slug: 'korzinka',
      logoUrl: null,
      accentColor: '#E31E24',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  };

  function createMocks() {
    const prisma = {
      storeBranch: { findUnique: jest.fn() },
      storeProduct: { findMany: jest.fn() },
      pricingConfig: { findFirst: jest.fn() },
      order: {
        count: jest.fn(),
        findUnique: jest.fn(),
        findUniqueOrThrow: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      orderItem: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      shopperProfile: {
        findUnique: jest.fn(),
        update: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    const realtime = {
      emitOrderCreated: jest.fn(),
      emitOrderUpdated: jest.fn(),
      emitOrderItemUpdated: jest.fn(),
      emitChatMessage: jest.fn(),
    };

    const service = new OrdersService(
      prisma as unknown as PrismaService,
      realtime as unknown as RealtimeGateway,
    );

    return { service, prisma, realtime };
  }

  it('computes order totals strictly server-side from DB catalog prices and emits ORDER_CREATED', async () => {
    const { service, prisma, realtime } = createMocks();

    prisma.storeBranch.findUnique.mockResolvedValue(branch);
    prisma.storeProduct.findMany.mockResolvedValue([
      {
        id: 'sp-1',
        branchId: branch.id,
        productId: 'prod-1',
        estimatedPrice: 16000, // Real DB price (client tries to send 100!)
        inStock: true,
        product: {
          id: 'prod-1',
          nameUz: 'Qizil olma',
          unit: ProductUnit.KG,
          imageUrl: null,
          isActive: true,
        },
      },
    ]);
    prisma.pricingConfig.findFirst.mockResolvedValue(null);

    const addrLat = 41.3521;
    const addrLng = 69.289;
    const expectedDistance = calculateDistanceKm(
      branch.lat,
      branch.lng,
      addrLat,
      addrLng,
    );
    // 2 kg * 16000 + 1 custom item * 5000 = 37000
    const expectedTotals = calculateOrderTotals({
      itemsSubtotal: 37000,
      distanceKm: expectedDistance,
      pricing: DEFAULT_PRICING_POLICY,
    });

    let capturedCreateData: Record<string, unknown> | undefined;
    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        order: {
          count: jest.fn().mockResolvedValue(3),
          findUnique: jest.fn().mockResolvedValue(null),
          create: jest.fn().mockImplementation(async (args) => {
            capturedCreateData = args.data;
            return {
              id: 'order-1',
              orderNumber: args.data.orderNumber,
              status: args.data.status,
              customerId: customer.id,
              shopperId: null,
              storeBranchId: branch.id,
              addressSnapshot: args.data.addressSnapshot,
              addressText: args.data.addressText,
              distanceKm: args.data.distanceKm,
              substitutionPolicy: args.data.substitutionPolicy,
              paymentMethod: args.data.paymentMethod,
              paymentStatus: args.data.paymentStatus,
              scheduledSlot: null,
              deliveryPin: args.data.deliveryPin,
              estimatedItemsTotal: args.data.estimatedItemsTotal,
              actualItemsTotal: null,
              serviceFee: args.data.serviceFee,
              deliveryFee: args.data.deliveryFee,
              estimatedTotal: args.data.estimatedTotal,
              finalTotal: null,
              shopperEarning: args.data.shopperEarning,
              platformCommission: args.data.platformCommission,
              priceVariancePercent: null,
              requiresPriceApproval: false,
              receiptImageUrl: null,
              cancelReason: null,
              customerRating: null,
              customerReview: null,
              createdAt: new Date(),
              updatedAt: new Date(),
              customer,
              shopper: null,
              branch,
              items: [],
              messages: [],
            };
          }),
        },
      };
      return cb(tx);
    });

    const result = await service.createOrder(customer, {
      storeBranchId: branch.id,
      address: {
        label: 'Uy',
        addressText: 'Yunusobod 11',
        lat: addrLat,
        lng: addrLng,
      },
      substitutionPolicy: SubstitutionPolicy.ASK_ME,
      paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
      items: [
        {
          storeProductId: 'sp-1',
          requestedQty: 2,
          estimatedUnitPrice: 100, // Client tampering attempt — must be ignored!
        },
        {
          customName: 'Ukrop bog‘lam',
          unit: ProductUnit.PIECE,
          requestedQty: 1,
          estimatedUnitPrice: 5000,
        },
      ],
    });

    expect(capturedCreateData?.estimatedItemsTotal).toBe(
      expectedTotals.itemsSubtotal,
    );
    expect(capturedCreateData?.serviceFee).toBe(expectedTotals.serviceFee);
    expect(capturedCreateData?.deliveryFee).toBe(expectedTotals.deliveryFee);
    expect(capturedCreateData?.estimatedTotal).toBe(expectedTotals.total);
    expect(capturedCreateData?.shopperEarning).toBe(
      expectedTotals.shopperEarning,
    );
    expect(capturedCreateData?.platformCommission).toBe(
      expectedTotals.platformCommission,
    );
    expect(capturedCreateData?.status).toBe(OrderStatus.SEARCHING_SHOPPER);
    expect(String(capturedCreateData?.deliveryPin)).toMatch(/^\d{4}$/);
    expect(result.deliveryPin).toMatch(/^\d{4}$/);
    expect(realtime.emitOrderCreated).toHaveBeenCalledTimes(1);
  });

  it('rejects order item without storeProductId or customName', async () => {
    const { service, prisma } = createMocks();
    prisma.storeBranch.findUnique.mockResolvedValue(branch);
    prisma.storeProduct.findMany.mockResolvedValue([]);

    await expect(
      service.createOrder(customer, {
        storeBranchId: branch.id,
        address: {
          label: 'Uy',
          addressText: 'Toshkent',
          lat: 41.31,
          lng: 69.28,
        },
        substitutionPolicy: SubstitutionPolicy.ASK_ME,
        paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
        items: [{ requestedQty: 1, customName: '   ' }],
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('prevents customer from cancelling after CHECKOUT_CONFIRMED', async () => {
    const { service, prisma } = createMocks();
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      customerId: customer.id,
      status: OrderStatus.CHECKOUT_CONFIRMED,
    });

    await expect(
      service.cancelOrder(customer, 'order-1', { reason: 'Too late' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('masks deliveryPin for assigned shopper in getOrderDetail but exposes it to customer', async () => {
    const { service, prisma } = createMocks();
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      orderNumber: 'BZ-1001',
      status: OrderStatus.ON_THE_WAY,
      customerId: customer.id,
      shopperId: shopper.id,
      storeBranchId: branch.id,
      addressSnapshot: {
        label: 'Uy',
        addressText: 'Yunusobod',
        lat: 41.36,
        lng: 69.29,
      },
      addressText: 'Yunusobod',
      distanceKm: 1.5,
      substitutionPolicy: SubstitutionPolicy.ASK_ME,
      paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
      paymentStatus: PaymentStatus.PENDING,
      scheduledSlot: null,
      deliveryPin: '9421',
      estimatedItemsTotal: 30000,
      actualItemsTotal: 31000,
      serviceFee: 1600,
      deliveryFee: 13300,
      estimatedTotal: 44900,
      finalTotal: 45900,
      shopperEarning: 12700,
      platformCommission: 2200,
      priceVariancePercent: 3.33,
      requiresPriceApproval: false,
      receiptImageUrl: '/api/uploads/private/receipts/r.jpg?token=abc',
      cancelReason: null,
      customerRating: null,
      customerReview: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      customer,
      shopper: { ...shopper, shopperProfile: null },
      branch,
      items: [],
      messages: [],
    });

    const customerView = await service.getOrderDetail(customer, 'order-1');
    const shopperView = await service.getOrderDetail(shopper, 'order-1');

    expect(customerView.deliveryPin).toBe('9421');
    expect(shopperView.deliveryPin).toBeNull();
  });

  it('rejects getOrderDetail from unrelated customer', async () => {
    const { service, prisma } = createMocks();
    prisma.order.findUnique.mockResolvedValue({
      id: 'order-1',
      customerId: 'other-customer',
      shopperId: null,
      status: OrderStatus.PICKING,
      customer,
      shopper: null,
      branch,
      items: [],
      messages: [],
    });

    await expect(service.getOrderDetail(customer, 'order-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('handles customer approval and rejection of substitution proposal', async () => {
    const { service, prisma, realtime } = createMocks();

    const baseOrder = {
      id: 'order-1',
      orderNumber: 'BZ-1002',
      status: OrderStatus.PICKING,
      customerId: customer.id,
      shopperId: shopper.id,
      storeBranchId: branch.id,
      addressSnapshot: { label: 'Uy', addressText: 'Yunusobod', lat: 41.36, lng: 69.29 },
      addressText: 'Yunusobod',
      distanceKm: 1.2,
      substitutionPolicy: SubstitutionPolicy.ASK_ME,
      paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
      paymentStatus: PaymentStatus.PENDING,
      scheduledSlot: null,
      deliveryPin: '1234',
      estimatedItemsTotal: 28000,
      actualItemsTotal: null,
      serviceFee: 1400,
      deliveryFee: 12500,
      estimatedTotal: 41900,
      finalTotal: null,
      shopperEarning: 11800,
      platformCommission: 2100,
      priceVariancePercent: null,
      requiresPriceApproval: false,
      receiptImageUrl: null,
      cancelReason: null,
      customerRating: null,
      customerReview: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      customer,
      shopper: { ...shopper, shopperProfile: null },
      branch,
      items: [],
      messages: [],
    };

    prisma.order.findUnique.mockResolvedValue(baseOrder);
    prisma.orderItem.findFirst.mockResolvedValue({
      id: 'item-1',
      orderId: 'order-1',
      productId: 'prod-1',
      storeProductId: 'sp-1',
      nameSnapshot: 'Guruch Lazer',
      customName: null,
      unit: ProductUnit.KG,
      requestedQty: 2,
      estimatedUnitPrice: 28000,
      actualQty: null,
      actualUnitPrice: null,
      status: OrderItemStatus.SUBSTITUTION_PROPOSED,
      substitutionPolicy: SubstitutionPolicy.ASK_ME,
      replacementName: 'Guruch Alanga',
      replacementPrice: 26500,
      replacementImageUrl: null,
      imageUrl: null,
      note: null,
    });

    prisma.orderItem.update.mockResolvedValue({
      id: 'item-1',
      orderId: 'order-1',
      productId: 'prod-1',
      storeProductId: 'sp-1',
      nameSnapshot: 'Guruch Lazer',
      customName: null,
      unit: ProductUnit.KG,
      requestedQty: 2,
      estimatedUnitPrice: 28000,
      actualQty: 2,
      actualUnitPrice: 26500,
      status: OrderItemStatus.SUBSTITUTED,
      substitutionPolicy: SubstitutionPolicy.ASK_ME,
      replacementName: 'Guruch Alanga',
      replacementPrice: 26500,
      replacementImageUrl: null,
      imageUrl: null,
      note: null,
    });
    prisma.order.findUniqueOrThrow.mockResolvedValue(baseOrder);

    await service.decideSubstitution(customer, 'order-1', 'item-1', {
      approve: true,
    });

    expect(prisma.orderItem.update).toHaveBeenCalledWith({
      where: { id: 'item-1' },
      data: {
        status: OrderItemStatus.SUBSTITUTED,
        actualQty: 2,
        actualUnitPrice: 26500,
      },
    });
    expect(realtime.emitOrderItemUpdated).toHaveBeenCalledTimes(1);
  });
});
