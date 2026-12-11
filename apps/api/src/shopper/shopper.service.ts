import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  calculateOrderTotals,
  calculatePriceVariancePercent,
  canTransitionOrder,
  LedgerEntryType,
  OrderDetailDto,
  OrderItemStatus,
  OrderStatus,
  OrderSummaryDto,
  PaymentStatus,
  ShopperEarningsDto,
  ShopperProfileDto,
  ShopperVerificationStatus,
} from '@bozorlik/shared';
import { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import {
  ORDER_DETAIL_INCLUDE,
  toLedgerTransactionDto,
  toOrderDetailDto,
  toOrderItemDto,
  toOrderSummaryDto,
  toShopperProfileDto,
} from '../common/utils/mappers';
import { getActivePricingConfig } from '../common/utils/pricing-policy';
import {
  CheckoutOrderDto,
  DeliverOrderDto,
  PickOrderItemDto,
  ShopperOnboardingDto,
  UpdateAvailabilityDto,
  UpdateShopperOrderStatusDto,
} from './dto/shopper.dto';

@Injectable()
export class ShopperService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private async ensureProfile(userId: string) {
    let profile = await this.prisma.shopperProfile.findUnique({
      where: { userId },
      include: { user: true },
    });

    if (!profile) {
      profile = await this.prisma.shopperProfile.create({
        data: {
          userId,
          status: ShopperVerificationStatus.PENDING,
          isOnline: false,
        },
        include: { user: true },
      });
    }

    return profile;
  }

  private async requireApprovedProfile(userId: string) {
    const profile = await this.ensureProfile(userId);
    if (profile.status !== ShopperVerificationStatus.APPROVED) {
      throw new ForbiddenException(
        'Buyurtmalarni qabul qilish uchun shopper profili admin tomonidan tasdiqlanishi kerak',
      );
    }
    return profile;
  }

  async getProfile(user: User): Promise<ShopperProfileDto> {
    const profile = await this.ensureProfile(user.id);
    return toShopperProfileDto(profile);
  }

  async onboarding(
    user: User,
    dto: ShopperOnboardingDto,
  ): Promise<ShopperProfileDto> {
    const existing = await this.prisma.shopperProfile.findUnique({
      where: { userId: user.id },
    });

    const nextStatus =
      existing?.status === ShopperVerificationStatus.APPROVED
        ? ShopperVerificationStatus.APPROVED
        : ShopperVerificationStatus.PENDING;

    const profile = await this.prisma.$transaction(async (tx) => {
      if (dto.fullName?.trim()) {
        await tx.user.update({
          where: { id: user.id },
          data: { fullName: dto.fullName.trim() },
        });
      }

      return tx.shopperProfile.upsert({
        where: { userId: user.id },
        update: {
          vehicleType: dto.vehicleType,
          ...(dto.idDocumentUrl !== undefined
            ? { idDocumentUrl: dto.idDocumentUrl.trim() || null }
            : {}),
          ...(dto.selfieUrl !== undefined
            ? { selfieUrl: dto.selfieUrl.trim() || null }
            : {}),
          status: nextStatus,
        },
        create: {
          userId: user.id,
          vehicleType: dto.vehicleType,
          idDocumentUrl: dto.idDocumentUrl?.trim() || null,
          selfieUrl: dto.selfieUrl?.trim() || null,
          status: ShopperVerificationStatus.PENDING,
          isOnline: false,
        },
        include: { user: true },
      });
    });

    return toShopperProfileDto(profile);
  }

  async setAvailability(
    user: User,
    dto: UpdateAvailabilityDto,
  ): Promise<ShopperProfileDto> {
    const profile = await this.ensureProfile(user.id);

    if (dto.isOnline && profile.status !== ShopperVerificationStatus.APPROVED) {
      throw new ForbiddenException(
        'Faqat tasdiqlangan (APPROVED) shopperlar online rejimiga o‘ta oladi',
      );
    }

    const updated = await this.prisma.shopperProfile.update({
      where: { userId: user.id },
      data: { isOnline: dto.isOnline },
      include: { user: true },
    });

    return toShopperProfileDto(updated);
  }

  async listAvailableOrders(user: User): Promise<OrderSummaryDto[]> {
    const profile = await this.ensureProfile(user.id);
    if (profile.status !== ShopperVerificationStatus.APPROVED) {
      return [];
    }

    const orders = await this.prisma.order.findMany({
      where: {
        status: OrderStatus.SEARCHING_SHOPPER,
        shopperId: null,
      },
      include: {
        branch: { include: { chain: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map(toOrderSummaryDto);
  }

  async listActiveOrders(user: User): Promise<OrderDetailDto[]> {
    const orders = await this.prisma.order.findMany({
      where: {
        shopperId: user.id,
        status: {
          in: [
            OrderStatus.ASSIGNED,
            OrderStatus.AT_STORE,
            OrderStatus.PICKING,
            OrderStatus.CHECKOUT_CONFIRMED,
            OrderStatus.ON_THE_WAY,
          ],
        },
      },
      include: ORDER_DETAIL_INCLUDE,
      orderBy: { updatedAt: 'desc' },
    });

    return orders.map((order) =>
      toOrderDetailDto(order, { includeDeliveryPin: false }),
    );
  }

  async listHistoryOrders(user: User): Promise<OrderSummaryDto[]> {
    const orders = await this.prisma.order.findMany({
      where: {
        shopperId: user.id,
        status: {
          in: [
            OrderStatus.DELIVERED,
            OrderStatus.CANCELLED,
            OrderStatus.DISPUTED,
          ],
        },
      },
      include: {
        branch: { include: { chain: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map(toOrderSummaryDto);
  }

  async claimOrder(user: User, orderId: string): Promise<OrderDetailDto> {
    await this.requireApprovedProfile(user.id);

    const lockKey = `lock:order:claim:${orderId}`;
    const lockToken = await this.redis.acquireLock(lockKey, 5000);
    if (!lockToken) {
      throw new ConflictException(
        'Buyurtma hozir boshqa shopper tomonidan band qilinmoqda',
      );
    }

    try {
      const claimed = await this.prisma.$transaction(async (tx) => {
        const result = await tx.order.updateMany({
          where: {
            id: orderId,
            status: OrderStatus.SEARCHING_SHOPPER,
            shopperId: null,
          },
          data: {
            shopperId: user.id,
            status: OrderStatus.ASSIGNED,
            assignedAt: new Date(),
          },
        });

        if (result.count === 0) {
          const existing = await tx.order.findUnique({
            where: { id: orderId },
            select: { id: true, status: true, shopperId: true },
          });
          if (!existing) {
            throw new NotFoundException('Buyurtma topilmadi');
          }
          throw new ConflictException('Buyurtma allaqachon olingan');
        }

        return tx.order.findUniqueOrThrow({
          where: { id: orderId },
          include: ORDER_DETAIL_INCLUDE,
        });
      });

      const detail = toOrderDetailDto(claimed, { includeDeliveryPin: false });
      this.realtime.emitOrderClaimed({
        orderId: claimed.id,
        orderNumber: claimed.orderNumber,
        shopperId: user.id,
      });
      this.realtime.emitOrderUpdated(detail);
      return detail;
    } finally {
      await this.redis.releaseLock(lockKey, lockToken);
    }
  }

  async updateOrderStatus(
    user: User,
    orderId: string,
    dto: UpdateShopperOrderStatusDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    if (order.shopperId !== user.id) {
      throw new ForbiddenException('Ushbu buyurtma sizga biriktirilmagan');
    }

    if (!canTransitionOrder(order.status, dto.status)) {
      throw new BadRequestException(
        `${order.status} holatidan ${dto.status} holatiga o‘tib bo‘lmaydi`,
      );
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: { status: dto.status },
      include: ORDER_DETAIL_INCLUDE,
    });

    const detail = toOrderDetailDto(updated, { includeDeliveryPin: false });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async pickOrderItem(
    user: User,
    orderId: string,
    itemId: string,
    dto: PickOrderItemDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    if (order.shopperId !== user.id) {
      throw new ForbiddenException('Ushbu buyurtma sizga biriktirilmagan');
    }

    if (
      order.status !== OrderStatus.PICKING &&
      order.status !== OrderStatus.AT_STORE
    ) {
      throw new BadRequestException(
        'Mahsulotlarni faqat do‘konda yig‘ish bosqichida belgilash mumkin',
      );
    }

    const item = await this.prisma.orderItem.findFirst({
      where: { id: itemId, orderId },
    });

    if (!item) {
      throw new NotFoundException('Buyurtma mahsuloti topilmadi');
    }

    if (dto.status === OrderItemStatus.SUBSTITUTION_PROPOSED) {
      if (!dto.replacementName?.trim()) {
        throw new BadRequestException(
          'Almashtirish taklifi uchun replacementName kiritilishi shart',
        );
      }
      if (
        dto.replacementPrice === undefined ||
        dto.replacementPrice === null ||
        dto.replacementPrice < 0
      ) {
        throw new BadRequestException(
          'Almashtirish taklifi uchun replacementPrice kiritilishi shart',
        );
      }
    }

    const result = await this.prisma.$transaction(async (tx) => {
      if (order.status === OrderStatus.AT_STORE) {
        if (!canTransitionOrder(order.status, OrderStatus.PICKING)) {
          throw new BadRequestException('PICKING holatiga o‘tib bo‘lmadi');
        }
        await tx.order.update({
          where: { id: orderId },
          data: { status: OrderStatus.PICKING },
        });
      }

      const itemData =
        dto.status === OrderItemStatus.FOUND
          ? {
              status: OrderItemStatus.FOUND,
              actualQty:
                dto.actualQty !== undefined && dto.actualQty > 0
                  ? dto.actualQty
                  : item.requestedQty,
              actualUnitPrice:
                dto.actualUnitPrice !== undefined
                  ? dto.actualUnitPrice
                  : item.estimatedUnitPrice,
              note: dto.note !== undefined ? dto.note.trim() || null : item.note,
            }
          : dto.status === OrderItemStatus.SUBSTITUTION_PROPOSED
            ? {
                status: OrderItemStatus.SUBSTITUTION_PROPOSED,
                replacementName: dto.replacementName!.trim(),
                replacementPrice: dto.replacementPrice!,
                replacementImageUrl: dto.replacementImageUrl?.trim() || null,
                actualQty:
                  dto.actualQty !== undefined && dto.actualQty > 0
                    ? dto.actualQty
                    : item.requestedQty,
                note:
                  dto.note !== undefined ? dto.note.trim() || null : item.note,
              }
            : {
                status: OrderItemStatus.NOT_FOUND,
                actualQty: 0,
                actualUnitPrice: 0,
                note:
                  dto.note !== undefined ? dto.note.trim() || null : item.note,
              };

      const updatedItem = await tx.orderItem.update({
        where: { id: itemId },
        data: itemData,
      });

      const refreshedOrder = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: ORDER_DETAIL_INCLUDE,
      });

      return { updatedItem, refreshedOrder };
    });

    this.realtime.emitOrderItemUpdated({
      orderId,
      item: toOrderItemDto(result.updatedItem),
    });

    const detail = toOrderDetailDto(result.refreshedOrder, {
      includeDeliveryPin: false,
    });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async checkoutOrder(
    user: User,
    orderId: string,
    dto: CheckoutOrderDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    if (order.shopperId !== user.id) {
      throw new ForbiddenException('Ushbu buyurtma sizga biriktirilmagan');
    }

    if (
      order.status !== OrderStatus.PICKING &&
      order.status !== OrderStatus.AT_STORE
    ) {
      throw new BadRequestException(
        `${order.status} holatidagi buyurtmani kassadan o‘tkazib bo‘lmaydi`,
      );
    }

    const unresolvedItems = order.items.filter(
      (i) =>
        i.status === OrderItemStatus.PENDING ||
        i.status === OrderItemStatus.SUBSTITUTION_PROPOSED,
    );

    if (unresolvedItems.length > 0) {
      throw new BadRequestException(
        `Kassadan o‘tishdan oldin barcha mahsulotlarni yakunlang (${unresolvedItems.length} ta mahsulot kutilmoqda)`,
      );
    }

    const { policy } = await getActivePricingConfig(this.prisma);
    const actualItemsTotal = Math.round(dto.actualItemsTotal);
    const priceVariancePercent = calculatePriceVariancePercent(
      order.estimatedItemsTotal,
      actualItemsTotal,
    );
    const totals = calculateOrderTotals({
      itemsSubtotal: actualItemsTotal,
      distanceKm: order.distanceKm,
      pricing: policy,
    });
    const requiresPriceApproval =
      priceVariancePercent > policy.maxPriceVariancePercent;

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CHECKOUT_CONFIRMED,
        actualItemsTotal: totals.itemsSubtotal,
        serviceFee: totals.serviceFee,
        deliveryFee: totals.deliveryFee,
        finalTotal: totals.total,
        shopperEarning: totals.shopperEarning,
        platformCommission: totals.platformCommission,
        priceVariancePercent,
        requiresPriceApproval,
        receiptImageUrl: dto.receiptImageUrl.trim(),
        checkoutAt: new Date(),
      },
      include: ORDER_DETAIL_INCLUDE,
    });

    const detail = toOrderDetailDto(updated, { includeDeliveryPin: false });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async deliverOrder(
    user: User,
    orderId: string,
    dto: DeliverOrderDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    if (order.shopperId !== user.id) {
      throw new ForbiddenException('Ushbu buyurtma sizga biriktirilmagan');
    }

    if (
      order.status !== OrderStatus.ON_THE_WAY ||
      !canTransitionOrder(order.status, OrderStatus.DELIVERED)
    ) {
      throw new BadRequestException(
        'Buyurtmani topshirish uchun avval ON_THE_WAY holatiga o‘tkazing',
      );
    }

    if (dto.deliveryPin.trim() !== order.deliveryPin) {
      throw new BadRequestException('Noto‘g‘ri topshirish PIN-kodi');
    }

    const delivered = await this.prisma.$transaction(async (tx) => {
      const updatedCount = await tx.order.updateMany({
        where: {
          id: orderId,
          shopperId: user.id,
          status: OrderStatus.ON_THE_WAY,
        },
        data: {
          status: OrderStatus.DELIVERED,
          paymentStatus: PaymentStatus.PAID,
          deliveredAt: new Date(),
        },
      });

      if (updatedCount.count !== 1) {
        throw new ConflictException(
          'Buyurtma holati allaqachon o‘zgartirilgan',
        );
      }

      await tx.shopperProfile.update({
        where: { userId: user.id },
        data: {
          completedOrdersCount: { increment: 1 },
          balance: { increment: order.shopperEarning },
        },
      });

      await tx.ledgerTransaction.createMany({
        data: [
          {
            orderId: order.id,
            shopperId: user.id,
            type: LedgerEntryType.SHOPPER_EARNING,
            amount: order.shopperEarning,
            description: `Buyurtma ${order.orderNumber} yetkazish daromadi`,
          },
          {
            orderId: order.id,
            shopperId: user.id,
            type: LedgerEntryType.PLATFORM_COMMISSION,
            amount: order.platformCommission,
            description: `Buyurtma ${order.orderNumber} platforma komissiyasi`,
          },
        ],
      });

      return tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: ORDER_DETAIL_INCLUDE,
      });
    });

    const detail = toOrderDetailDto(delivered, { includeDeliveryPin: false });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async getEarnings(user: User): Promise<ShopperEarningsDto> {
    const profile = await this.ensureProfile(user.id);

    const transactions = await this.prisma.ledgerTransaction.findMany({
      where: { shopperId: user.id },
      include: {
        order: { select: { orderNumber: true } },
        shopperProfile: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    let todayEarnings = 0;
    let totalEarnings = 0;

    for (const tx of transactions) {
      if (tx.type === LedgerEntryType.SHOPPER_EARNING) {
        totalEarnings += tx.amount;
        if (tx.createdAt >= startOfToday) {
          todayEarnings += tx.amount;
        }
      }
    }

    return {
      balance: profile.balance,
      todayEarnings,
      totalEarnings,
      completedOrdersCount: profile.completedOrdersCount,
      transactions: transactions.map(toLedgerTransactionDto),
    };
  }
}
