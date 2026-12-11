import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  calculateDistanceKm,
  calculateOrderTotals,
  canTransitionOrder,
  isOrderCancellableByCustomer,
  OrderDetailDto,
  OrderItemStatus,
  OrderMessageDto,
  OrderStatus,
  OrderSummaryDto,
  PaymentStatus,
  ProductUnit,
  ShopperVerificationStatus,
  UserRole,
} from '@bozorlik/shared';
import { Prisma, User } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import {
  ORDER_DETAIL_INCLUDE,
  toOrderDetailDto,
  toOrderItemDto,
  toOrderMessageDto,
  toOrderSummaryDto,
} from '../common/utils/mappers';
import { getActivePricingConfig } from '../common/utils/pricing-policy';
import {
  CancelOrderDto,
  CreateOrderDto,
  CreateOrderMessageDto,
  MyOrdersQueryDto,
  RateOrderDto,
  SubstitutionDecisionDto,
} from './dto/orders.dto';

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  private async generateOrderNumber(
    tx: Prisma.TransactionClient,
  ): Promise<string> {
    const count = await tx.order.count();
    let seq = 1001 + count;
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const candidate = `BZ-${seq + attempt}`;
      const existing = await tx.order.findUnique({
        where: { orderNumber: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }
    return `BZ-${crypto.randomInt(100000, 999999)}`;
  }

  private generateDeliveryPin(): string {
    return String(crypto.randomInt(1000, 10000));
  }

  async createOrder(
    customer: User,
    dto: CreateOrderDto,
  ): Promise<OrderDetailDto> {
    const branch = await this.prisma.storeBranch.findUnique({
      where: { id: dto.storeBranchId },
      include: { chain: true },
    });

    if (!branch || !branch.isActive || !branch.chain.isActive) {
      throw new NotFoundException('Tanlangan do‘kon filiali faol emas yoki topilmadi');
    }

    const storeProductIds = dto.items
      .map((item) => item.storeProductId)
      .filter((id): id is string => Boolean(id));

    const storeProducts = storeProductIds.length
      ? await this.prisma.storeProduct.findMany({
          where: {
            id: { in: storeProductIds },
            branchId: branch.id,
          },
          include: { product: true },
        })
      : [];

    const storeProductMap = new Map(storeProducts.map((sp) => [sp.id, sp]));

    const preparedItems: Array<{
      productId: string | null;
      storeProductId: string | null;
      nameSnapshot: string;
      customName: string | null;
      unit: ProductUnit;
      requestedQty: number;
      estimatedUnitPrice: number;
      substitutionPolicy: CreateOrderDto['substitutionPolicy'];
      imageUrl: string | null;
      note: string | null;
    }> = [];

    for (const item of dto.items) {
      const hasStoreProduct = Boolean(item.storeProductId);
      const trimmedCustomName = item.customName?.trim() || '';

      if (!hasStoreProduct && !trimmedCustomName) {
        throw new BadRequestException(
          'Har bir mahsulotda storeProductId yoki customName bo‘lishi shart',
        );
      }

      if (hasStoreProduct) {
        const sp = storeProductMap.get(item.storeProductId!);
        if (!sp) {
          throw new BadRequestException(
            `Mahsulot tanlangan filialda topilmadi (${item.storeProductId})`,
          );
        }
        if (!sp.product.isActive || !sp.inStock) {
          throw new BadRequestException(
            `${sp.product.nameUz} hozirda sotuvda mavjud emas`,
          );
        }

        // Price and unit are strictly loaded from DB, never from client input
        preparedItems.push({
          productId: sp.productId,
          storeProductId: sp.id,
          nameSnapshot: sp.product.nameUz,
          customName: null,
          unit: sp.product.unit,
          requestedQty: item.requestedQty,
          estimatedUnitPrice: sp.estimatedPrice,
          substitutionPolicy:
            item.substitutionPolicy ?? dto.substitutionPolicy,
          imageUrl: sp.product.imageUrl,
          note: item.note?.trim() || null,
        });
      } else {
        preparedItems.push({
          productId: null,
          storeProductId: null,
          nameSnapshot: trimmedCustomName,
          customName: trimmedCustomName,
          unit: item.unit ?? ProductUnit.PIECE,
          requestedQty: item.requestedQty,
          estimatedUnitPrice: Math.max(
            0,
            Math.round(item.estimatedUnitPrice ?? 0),
          ),
          substitutionPolicy:
            item.substitutionPolicy ?? dto.substitutionPolicy,
          imageUrl: null,
          note: item.note?.trim() || null,
        });
      }
    }

    const estimatedItemsTotal = preparedItems.reduce(
      (sum, item) =>
        sum + Math.round(item.estimatedUnitPrice * item.requestedQty),
      0,
    );

    const distanceKm = calculateDistanceKm(
      branch.lat,
      branch.lng,
      dto.address.lat,
      dto.address.lng,
    );

    const { policy } = await getActivePricingConfig(this.prisma);
    const totals = calculateOrderTotals({
      itemsSubtotal: estimatedItemsTotal,
      distanceKm,
      pricing: policy,
    });

    const addressSnapshot = {
      label: dto.address.label.trim(),
      addressText: dto.address.addressText.trim(),
      lat: dto.address.lat,
      lng: dto.address.lng,
      entrance: dto.address.entrance?.trim() || null,
      floor: dto.address.floor?.trim() || null,
      apartment: dto.address.apartment?.trim() || null,
      comment: dto.address.comment?.trim() || null,
    };

    const created = await this.prisma.$transaction(async (tx) => {
      const orderNumber = await this.generateOrderNumber(tx);
      const deliveryPin = this.generateDeliveryPin();

      return tx.order.create({
        data: {
          orderNumber,
          status: OrderStatus.SEARCHING_SHOPPER,
          customerId: customer.id,
          storeBranchId: branch.id,
          addressSnapshot,
          addressText: addressSnapshot.addressText,
          distanceKm,
          substitutionPolicy: dto.substitutionPolicy,
          paymentMethod: dto.paymentMethod,
          paymentStatus: PaymentStatus.PENDING,
          scheduledSlot: dto.scheduledSlot?.trim() || null,
          deliveryPin,
          estimatedItemsTotal: totals.itemsSubtotal,
          serviceFee: totals.serviceFee,
          deliveryFee: totals.deliveryFee,
          estimatedTotal: totals.total,
          shopperEarning: totals.shopperEarning,
          platformCommission: totals.platformCommission,
          items: {
            create: preparedItems.map((item) => ({
              ...item,
              status: OrderItemStatus.PENDING,
            })),
          },
        },
        include: ORDER_DETAIL_INCLUDE,
      });
    });

    const summaryDto = toOrderSummaryDto(created);
    this.realtime.emitOrderCreated(summaryDto);

    return toOrderDetailDto(created, { includeDeliveryPin: true });
  }

  async listMyOrders(
    customerId: string,
    query: MyOrdersQueryDto,
  ): Promise<OrderSummaryDto[]> {
    const orders = await this.prisma.order.findMany({
      where: {
        customerId,
        ...(query.status ? { status: query.status } : {}),
      },
      include: {
        branch: { include: { chain: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map(toOrderSummaryDto);
  }

  async getOrderDetail(user: User, orderId: string): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_DETAIL_INCLUDE,
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    const isAdmin =
      user.role === UserRole.ADMIN || user.role === UserRole.OPERATOR;
    const isCustomer = order.customerId === user.id;
    const isAssignedShopper = order.shopperId === user.id;

    let isPoolShopper = false;
    if (
      user.role === UserRole.SHOPPER &&
      order.status === OrderStatus.SEARCHING_SHOPPER &&
      !order.shopperId
    ) {
      const profile = await this.prisma.shopperProfile.findUnique({
        where: { userId: user.id },
        select: { status: true },
      });
      isPoolShopper = profile?.status === ShopperVerificationStatus.APPROVED;
    }

    if (!isAdmin && !isCustomer && !isAssignedShopper && !isPoolShopper) {
      throw new ForbiddenException('Ushbu buyurtmani ko‘rish huquqingiz yo‘q');
    }

    return toOrderDetailDto(order, {
      includeDeliveryPin: isCustomer || isAdmin,
    });
  }

  async cancelOrder(
    user: User,
    orderId: string,
    dto: CancelOrderDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    const isAdmin =
      user.role === UserRole.ADMIN || user.role === UserRole.OPERATOR;
    const isCustomer = order.customerId === user.id;

    if (!isAdmin && !isCustomer) {
      throw new ForbiddenException('Buyurtmani bekor qilishga ruxsat yo‘q');
    }

    if (isCustomer && !isAdmin && !isOrderCancellableByCustomer(order.status)) {
      throw new BadRequestException(
        'Buyurtma kassadan o‘tganidan keyin bekor qilib bo‘lmaydi',
      );
    }

    if (!canTransitionOrder(order.status, OrderStatus.CANCELLED)) {
      throw new BadRequestException(
        `${order.status} holatidagi buyurtmani bekor qilib bo‘lmaydi`,
      );
    }

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: OrderStatus.CANCELLED,
        cancelReason: dto.reason?.trim() || 'Mijoz tomonidan bekor qilindi',
        cancelledAt: new Date(),
      },
      include: ORDER_DETAIL_INCLUDE,
    });

    const detail = toOrderDetailDto(updated, {
      includeDeliveryPin: isCustomer || isAdmin,
    });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async decideSubstitution(
    customer: User,
    orderId: string,
    itemId: string,
    dto: SubstitutionDecisionDto,
  ): Promise<OrderDetailDto> {
    const approve =
      dto.approve ??
      dto.approved ??
      (dto.decision !== undefined ? dto.decision === 'APPROVE' : undefined);

    if (typeof approve !== 'boolean') {
      throw new BadRequestException(
        'Almashtirish qarori ko‘rsatilishi shart (approve: true | false)',
      );
    }

    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    if (order.customerId !== customer.id) {
      throw new ForbiddenException('Faqat buyurtma egasi tasdiqlay oladi');
    }

    if (
      order.status !== OrderStatus.PICKING &&
      order.status !== OrderStatus.AT_STORE
    ) {
      throw new BadRequestException(
        'Almashtirish qarori faqat yig‘ish jarayonida qabul qilinadi',
      );
    }

    const item = await this.prisma.orderItem.findFirst({
      where: { id: itemId, orderId },
    });

    if (!item) {
      throw new NotFoundException('Buyurtma mahsuloti topilmadi');
    }

    if (item.status !== OrderItemStatus.SUBSTITUTION_PROPOSED) {
      throw new BadRequestException(
        'Ushbu mahsulot uchun almashtirish taklifi kutilmayapti',
      );
    }

    const updatedItem = await this.prisma.orderItem.update({
      where: { id: itemId },
      data: approve
        ? {
            status: OrderItemStatus.SUBSTITUTED,
            actualQty: item.actualQty ?? item.requestedQty,
            actualUnitPrice: item.replacementPrice ?? item.estimatedUnitPrice,
          }
        : {
            status: OrderItemStatus.NOT_FOUND,
            actualQty: 0,
            actualUnitPrice: 0,
          },
    });

    const refreshed = await this.prisma.order.findUniqueOrThrow({
      where: { id: orderId },
      include: ORDER_DETAIL_INCLUDE,
    });

    this.realtime.emitOrderItemUpdated({
      orderId,
      item: toOrderItemDto(updatedItem),
    });

    const detail = toOrderDetailDto(refreshed, { includeDeliveryPin: true });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async rateOrder(
    customer: User,
    orderId: string,
    dto: RateOrderDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    if (order.customerId !== customer.id) {
      throw new ForbiddenException('Faqat buyurtma egasi baholay oladi');
    }

    if (order.status !== OrderStatus.DELIVERED) {
      throw new BadRequestException(
        'Faqat topshirilgan buyurtmani baholash mumkin',
      );
    }

    if (order.customerRating !== null) {
      throw new BadRequestException('Buyurtma allaqachon baholangan');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          customerRating: dto.rating,
          customerReview: dto.review?.trim() || null,
        },
        include: ORDER_DETAIL_INCLUDE,
      });

      if (order.shopperId) {
        const profile = await tx.shopperProfile.findUnique({
          where: { userId: order.shopperId },
        });
        if (profile) {
          const newCount = profile.ratingCount + 1;
          const newAvg =
            Math.round(
              ((profile.ratingAvg * profile.ratingCount + dto.rating) /
                newCount) *
                100,
            ) / 100;

          await tx.shopperProfile.update({
            where: { userId: order.shopperId },
            data: {
              ratingAvg: newAvg,
              ratingCount: newCount,
            },
          });
        }
      }

      return updatedOrder;
    });

    const detail = toOrderDetailDto(updated, { includeDeliveryPin: true });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  private async verifyMessageParticipant(
    user: User,
    orderId: string,
  ): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { id: true, customerId: true, shopperId: true },
    });

    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    const isAdmin =
      user.role === UserRole.ADMIN || user.role === UserRole.OPERATOR;
    const isCustomer = order.customerId === user.id;
    const isShopper = order.shopperId === user.id;

    if (!isAdmin && !isCustomer && !isShopper) {
      throw new ForbiddenException('Buyurtma chatiga kirish huquqingiz yo‘q');
    }
  }

  async listMessages(user: User, orderId: string): Promise<OrderMessageDto[]> {
    await this.verifyMessageParticipant(user, orderId);

    const messages = await this.prisma.orderMessage.findMany({
      where: { orderId },
      include: { sender: true },
      orderBy: { createdAt: 'asc' },
    });

    return messages.map(toOrderMessageDto);
  }

  async sendMessage(
    user: User,
    orderId: string,
    dto: CreateOrderMessageDto,
  ): Promise<OrderMessageDto> {
    await this.verifyMessageParticipant(user, orderId);

    const text = dto.message?.trim() ?? '';
    const imageUrl = dto.imageUrl?.trim() || null;

    if (!text && !imageUrl) {
      throw new BadRequestException('Xabar matni yoki rasm bo‘lishi shart');
    }

    const created = await this.prisma.orderMessage.create({
      data: {
        orderId,
        senderId: user.id,
        message: text,
        imageUrl,
      },
      include: { sender: true },
    });

    const msgDto = toOrderMessageDto(created);
    this.realtime.emitChatMessage(msgDto);
    return msgDto;
  }
}
