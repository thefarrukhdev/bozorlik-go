import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import {
  calculateOrderTotals,
  calculatePriceVariancePercent,
  DEFAULT_PRICING_POLICY,
  LedgerEntryType,
  OrderItemStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  ShopperVerificationStatus,
  SubstitutionPolicy,
  UserRole,
  VehicleType,
} from '@bozorlik/shared';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import { RedisService } from '../redis/redis.service';
import { ShopperService } from './shopper.service';

describe('ShopperService', () => {
  const shopperUser = {
    id: 'shop-1',
    phone: '+998902220001',
    fullName: 'Azizbek Shopper',
    role: UserRole.SHOPPER,
    preferredLocale: 'uz' as const,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const customerUser = {
    id: 'cust-1',
    phone: '+998903330001',
    fullName: 'Malika Karimova',
    role: UserRole.CUSTOMER,
    preferredLocale: 'uz' as const,
    isActive: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const branch = {
    id: 'branch-1',
    chainId: 'chain-1',
    name: 'Korzinka Yunusobod',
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

  function makeOrderRecord(overrides: Record<string, unknown> = {}) {
    return {
      id: 'order-1',
      orderNumber: 'BZ-1001',
      status: OrderStatus.SEARCHING_SHOPPER,
      customerId: customerUser.id,
      shopperId: null,
      storeBranchId: branch.id,
      addressSnapshot: {
        label: 'Uy',
        addressText: 'Yunusobod 11',
        lat: 41.3621,
        lng: 69.2912,
      },
      addressText: 'Yunusobod 11',
      distanceKm: 1.5,
      substitutionPolicy: SubstitutionPolicy.ASK_ME,
      paymentMethod: PaymentMethod.CASH_ON_DELIVERY,
      paymentStatus: PaymentStatus.PENDING,
      scheduledSlot: null,
      deliveryPin: '4821',
      estimatedItemsTotal: 100000,
      actualItemsTotal: null,
      serviceFee: 5000,
      deliveryFee: 13300,
      estimatedTotal: 118300,
      finalTotal: null,
      shopperEarning: 15600,
      platformCommission: 2700,
      priceVariancePercent: null,
      requiresPriceApproval: false,
      receiptImageUrl: null,
      cancelReason: null,
      customerRating: null,
      customerReview: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      customer: customerUser,
      shopper: null,
      branch,
      items: [],
      messages: [],
      ...overrides,
    };
  }

  function createMocks() {
    const prisma = {
      shopperProfile: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      order: {
        findUnique: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      pricingConfig: {
        findFirst: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    const redis = {
      acquireLock: jest.fn().mockResolvedValue('lock-token-1'),
      releaseLock: jest.fn().mockResolvedValue(undefined),
    };

    const realtime = {
      emitOrderClaimed: jest.fn(),
      emitOrderUpdated: jest.fn(),
      emitOrderItemUpdated: jest.fn(),
    };

    const service = new ShopperService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
      realtime as unknown as RealtimeGateway,
    );

    return { service, prisma, redis, realtime };
  }

  it('prevents non-APPROVED shoppers from going online', async () => {
    const { service, prisma } = createMocks();
    prisma.shopperProfile.findUnique.mockResolvedValue({
      id: 'prof-1',
      userId: shopperUser.id,
      status: ShopperVerificationStatus.PENDING,
      isOnline: false,
      vehicleType: VehicleType.BICYCLE,
      user: shopperUser,
    });

    await expect(
      service.setAvailability(shopperUser, { isOnline: true }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents non-APPROVED shoppers from claiming orders', async () => {
    const { service, prisma } = createMocks();
    prisma.shopperProfile.findUnique.mockResolvedValue({
      id: 'prof-1',
      userId: shopperUser.id,
      status: ShopperVerificationStatus.PENDING,
      isOnline: false,
      vehicleType: VehicleType.BICYCLE,
      user: shopperUser,
    });

    await expect(service.claimOrder(shopperUser, 'order-1')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('atomically claims SEARCHING_SHOPPER order and releases Redis lock', async () => {
    const { service, prisma, redis, realtime } = createMocks();
    prisma.shopperProfile.findUnique.mockResolvedValue({
      id: 'prof-1',
      userId: shopperUser.id,
      status: ShopperVerificationStatus.APPROVED,
      isOnline: true,
      vehicleType: VehicleType.CAR,
      user: shopperUser,
    });

    const claimedRecord = makeOrderRecord({
      status: OrderStatus.ASSIGNED,
      shopperId: shopperUser.id,
      shopper: {
        ...shopperUser,
        shopperProfile: { ratingAvg: 4.9, vehicleType: VehicleType.CAR },
      },
    });

    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        order: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: jest.fn().mockResolvedValue(claimedRecord),
        },
      };
      return cb(tx);
    });

    const result = await service.claimOrder(shopperUser, 'order-1');

    expect(result.status).toBe(OrderStatus.ASSIGNED);
    expect(result.shopperId).toBe(shopperUser.id);
    expect(result.deliveryPin).toBeNull();
    expect(redis.acquireLock).toHaveBeenCalledWith(
      'lock:order:claim:order-1',
      5000,
    );
    expect(redis.releaseLock).toHaveBeenCalledWith(
      'lock:order:claim:order-1',
      'lock-token-1',
    );
    expect(realtime.emitOrderClaimed).toHaveBeenCalledTimes(1);
    expect(realtime.emitOrderUpdated).toHaveBeenCalledTimes(1);
  });

  it('throws ConflictException when order is already claimed concurrently', async () => {
    const { service, prisma, redis } = createMocks();
    prisma.shopperProfile.findUnique.mockResolvedValue({
      id: 'prof-1',
      userId: shopperUser.id,
      status: ShopperVerificationStatus.APPROVED,
      isOnline: true,
      vehicleType: VehicleType.CAR,
      user: shopperUser,
    });

    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        order: {
          updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          findUnique: jest.fn().mockResolvedValue({
            id: 'order-1',
            status: OrderStatus.ASSIGNED,
            shopperId: 'other-shopper',
          }),
        },
      };
      return cb(tx);
    });

    await expect(service.claimOrder(shopperUser, 'order-1')).rejects.toThrow(
      ConflictException,
    );
    expect(redis.releaseLock).toHaveBeenCalledTimes(1);
  });

  it('rejects invalid state transition via updateOrderStatus', async () => {
    const { service, prisma } = createMocks();
    prisma.order.findUnique.mockResolvedValue(
      makeOrderRecord({
        status: OrderStatus.ASSIGNED,
        shopperId: shopperUser.id,
      }),
    );

    await expect(
      service.updateOrderStatus(shopperUser, 'order-1', {
        status: OrderStatus.ON_THE_WAY,
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks checkout if any item is still PENDING or SUBSTITUTION_PROPOSED', async () => {
    const { service, prisma } = createMocks();
    prisma.order.findUnique.mockResolvedValue(
      makeOrderRecord({
        status: OrderStatus.PICKING,
        shopperId: shopperUser.id,
        items: [{ id: 'i1', status: OrderItemStatus.PENDING }],
      }),
    );

    await expect(
      service.checkoutOrder(shopperUser, 'order-1', {
        actualItemsTotal: 105000,
        receiptImageUrl: '/api/uploads/private/receipts/rec.jpg?token=x',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('computes priceVariancePercent, requiresPriceApproval (>15%), and totals at checkout', async () => {
    const { service, prisma } = createMocks();
    prisma.order.findUnique.mockResolvedValue(
      makeOrderRecord({
        status: OrderStatus.PICKING,
        shopperId: shopperUser.id,
        estimatedItemsTotal: 100000,
        distanceKm: 2.0,
        items: [{ id: 'i1', status: OrderItemStatus.FOUND }],
      }),
    );
    prisma.pricingConfig.findFirst.mockResolvedValue(null);

    const actualItemsTotal = 120000; // +20% > 15% threshold
    const expectedVariance = calculatePriceVariancePercent(
      100000,
      actualItemsTotal,
    );
    const expectedTotals = calculateOrderTotals({
      itemsSubtotal: actualItemsTotal,
      distanceKm: 2.0,
      pricing: DEFAULT_PRICING_POLICY,
    });

    let capturedUpdate: Record<string, unknown> | undefined;
    prisma.order.update.mockImplementation(async (args) => {
      capturedUpdate = args.data;
      return makeOrderRecord({
        ...args.data,
        shopperId: shopperUser.id,
      });
    });

    await service.checkoutOrder(shopperUser, 'order-1', {
      actualItemsTotal,
      receiptImageUrl: '/api/uploads/private/receipts/rec.jpg?token=x',
    });

    expect(expectedVariance).toBe(20);
    expect(capturedUpdate?.priceVariancePercent).toBe(20);
    expect(capturedUpdate?.requiresPriceApproval).toBe(true);
    expect(capturedUpdate?.serviceFee).toBe(expectedTotals.serviceFee);
    expect(capturedUpdate?.deliveryFee).toBe(expectedTotals.deliveryFee);
    expect(capturedUpdate?.finalTotal).toBe(expectedTotals.total);
    expect(capturedUpdate?.shopperEarning).toBe(expectedTotals.shopperEarning);
    expect(capturedUpdate?.platformCommission).toBe(
      expectedTotals.platformCommission,
    );
    expect(capturedUpdate?.status).toBe(OrderStatus.CHECKOUT_CONFIRMED);
  });

  it('rejects wrong deliveryPin on deliverOrder', async () => {
    const { service, prisma } = createMocks();
    prisma.order.findUnique.mockResolvedValue(
      makeOrderRecord({
        status: OrderStatus.ON_THE_WAY,
        shopperId: shopperUser.id,
        deliveryPin: '4821',
      }),
    );

    await expect(
      service.deliverOrder(shopperUser, 'order-1', { deliveryPin: '9999' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('credits shopper balance and writes SHOPPER_EARNING + PLATFORM_COMMISSION ledger rows on valid PIN delivery', async () => {
    const { service, prisma, realtime } = createMocks();
    const orderOnTheWay = makeOrderRecord({
      status: OrderStatus.ON_THE_WAY,
      shopperId: shopperUser.id,
      deliveryPin: '4821',
      shopperEarning: 17400,
      platformCommission: 3100,
    });
    prisma.order.findUnique.mockResolvedValue(orderOnTheWay);

    const shopperUpdateMock = jest.fn().mockResolvedValue({});
    const ledgerCreateManyMock = jest.fn().mockResolvedValue({ count: 2 });

    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        order: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          findUniqueOrThrow: jest.fn().mockResolvedValue(
            makeOrderRecord({
              ...orderOnTheWay,
              status: OrderStatus.DELIVERED,
              paymentStatus: PaymentStatus.PAID,
            }),
          ),
        },
        shopperProfile: {
          update: shopperUpdateMock,
        },
        ledgerTransaction: {
          createMany: ledgerCreateManyMock,
        },
      };
      return cb(tx);
    });

    const delivered = await service.deliverOrder(shopperUser, 'order-1', {
      deliveryPin: '4821',
    });

    expect(delivered.status).toBe(OrderStatus.DELIVERED);
    expect(delivered.paymentStatus).toBe(PaymentStatus.PAID);
    expect(delivered.deliveryPin).toBeNull();
    expect(shopperUpdateMock).toHaveBeenCalledWith({
      where: { userId: shopperUser.id },
      data: {
        completedOrdersCount: { increment: 1 },
        balance: { increment: 17400 },
      },
    });
    expect(ledgerCreateManyMock).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          orderId: 'order-1',
          shopperId: shopperUser.id,
          type: LedgerEntryType.SHOPPER_EARNING,
          amount: 17400,
        }),
        expect.objectContaining({
          orderId: 'order-1',
          shopperId: shopperUser.id,
          type: LedgerEntryType.PLATFORM_COMMISSION,
          amount: 3100,
        }),
      ],
    });
    expect(realtime.emitOrderUpdated).toHaveBeenCalledTimes(1);
  });
});
