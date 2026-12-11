import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  AdminDashboardStatsDto,
  AdminProductDto,
  canTransitionOrder,
  CategoryDto,
  isOrderActive,
  LedgerEntryType,
  LedgerTransactionDto,
  OrderDetailDto,
  OrderStatus,
  OrderSummaryDto,
  PaymentStatus,
  PricingConfigDto,
  ShopperProfileDto,
  ShopperVerificationStatus,
  StoreBranchDto,
  StoreChainDto,
  UserRole,
} from '@bozorlik/shared';
import { PrismaService } from '../prisma/prisma.service';
import { RealtimeGateway } from '../realtime/realtime.gateway';
import {
  ORDER_DETAIL_INCLUDE,
  toAdminProductDto,
  toCategoryDto,
  toLedgerTransactionDto,
  toOrderDetailDto,
  toOrderSummaryDto,
  toShopperProfileDto,
  toStoreBranchDto,
  toStoreChainDto,
} from '../common/utils/mappers';
import {
  getActivePricingConfig,
  toPricingConfigDto,
} from '../common/utils/pricing-policy';
import {
  AdminLedgerQueryDto,
  AdminOrdersQueryDto,
  AdminOverrideOrderStatusDto,
  AdminProductsQueryDto,
  AdminShoppersQueryDto,
  AssignOrderShopperDto,
  CreateCategoryDto,
  CreateProductDto,
  CreateStoreBranchDto,
  CreateStoreChainDto,
  ImportCatalogCsvDto,
  UpdateCategoryDto,
  UpdatePricingConfigDto,
  UpdateProductDto,
  UpdateStoreBranchDto,
  UpdateStoreChainDto,
  VerifyShopperDto,
} from './dto/admin.dto';
import { parseCatalogCsv } from './utils/csv-parser';

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeGateway,
  ) {}

  async getDashboardStats(): Promise<AdminDashboardStatsDto> {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000);

    const [
      ordersTodayRows,
      staleUnassignedOrders,
      onlineShoppers,
      pendingShoppers,
      statusGroups,
    ] = await Promise.all([
      this.prisma.order.findMany({
        where: { createdAt: { gte: startOfToday } },
        select: {
          status: true,
          estimatedTotal: true,
          finalTotal: true,
          platformCommission: true,
        },
      }),
      this.prisma.order.count({
        where: {
          status: OrderStatus.SEARCHING_SHOPPER,
          shopperId: null,
          createdAt: { lt: tenMinutesAgo },
        },
      }),
      this.prisma.shopperProfile.count({
        where: {
          status: ShopperVerificationStatus.APPROVED,
          isOnline: true,
        },
      }),
      this.prisma.shopperProfile.count({
        where: { status: ShopperVerificationStatus.PENDING },
      }),
      this.prisma.order.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
    ]);

    const ordersByStatus: Record<OrderStatus, number> = {
      CREATED: 0,
      SEARCHING_SHOPPER: 0,
      ASSIGNED: 0,
      AT_STORE: 0,
      PICKING: 0,
      CHECKOUT_CONFIRMED: 0,
      ON_THE_WAY: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      DISPUTED: 0,
    };

    let activeOrders = 0;
    for (const group of statusGroups) {
      ordersByStatus[group.status] = group._count._all;
      if (isOrderActive(group.status)) {
        activeOrders += group._count._all;
      }
    }

    let gmvToday = 0;
    let commissionToday = 0;
    for (const o of ordersTodayRows) {
      if (o.status !== OrderStatus.CANCELLED) {
        gmvToday += o.finalTotal ?? o.estimatedTotal;
      }
      if (o.status === OrderStatus.DELIVERED) {
        commissionToday += o.platformCommission;
      }
    }

    return {
      ordersToday: ordersTodayRows.length,
      activeOrders,
      staleUnassignedOrders,
      gmvToday,
      commissionToday,
      onlineShoppers,
      pendingShoppers,
      ordersByStatus,
    };
  }

  async listOrders(query: AdminOrdersQueryDto): Promise<OrderSummaryDto[]> {
    const search = query.search?.trim();

    const orders = await this.prisma.order.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
        ...(query.branchId ? { storeBranchId: query.branchId } : {}),
        ...(search
          ? {
              OR: [
                { orderNumber: { contains: search, mode: 'insensitive' } },
                { addressText: { contains: search, mode: 'insensitive' } },
                { customer: { phone: { contains: search } } },
                {
                  customer: {
                    fullName: { contains: search, mode: 'insensitive' },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        branch: { include: { chain: true } },
        shopper: { select: { fullName: true, phone: true } },
        _count: { select: { items: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return orders.map(toOrderSummaryDto);
  }

  async getOrderDetail(orderId: string): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: ORDER_DETAIL_INCLUDE,
    });
    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }
    return toOrderDetailDto(order, { includeDeliveryPin: true });
  }

  async assignOrder(
    orderId: string,
    dto: AssignOrderShopperDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    // Support passing either ShopperProfile.userId or ShopperProfile.id
    const profile = await this.prisma.shopperProfile.findFirst({
      where: {
        OR: [{ userId: dto.shopperId }, { id: dto.shopperId }],
      },
      include: { user: true },
    });

    if (!profile || profile.user.role !== UserRole.SHOPPER) {
      throw new NotFoundException('Shopper topilmadi');
    }

    if (profile.status !== ShopperVerificationStatus.APPROVED) {
      throw new BadRequestException(
        'Faqat tasdiqlangan (APPROVED) shopperga buyurtma biriktirish mumkin',
      );
    }

    const canAssignFromCurrent =
      order.status === OrderStatus.SEARCHING_SHOPPER ||
      order.status === OrderStatus.ASSIGNED ||
      order.status === OrderStatus.AT_STORE ||
      order.status === OrderStatus.PICKING;

    if (!canAssignFromCurrent) {
      throw new BadRequestException(
        `${order.status} holatidagi buyurtmaga shopper biriktirib bo‘lmaydi`,
      );
    }

    const nextStatus =
      order.status === OrderStatus.SEARCHING_SHOPPER
        ? OrderStatus.ASSIGNED
        : order.status;

    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        shopperId: profile.userId,
        status: nextStatus,
        assignedAt: order.assignedAt ?? new Date(),
      },
      include: ORDER_DETAIL_INCLUDE,
    });

    const detail = toOrderDetailDto(updated, { includeDeliveryPin: true });
    this.realtime.emitOrderClaimed({
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      shopperId: profile.userId,
    });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async overrideOrderStatus(
    orderId: string,
    dto: AdminOverrideOrderStatusDto,
  ): Promise<OrderDetailDto> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });
    if (!order) {
      throw new NotFoundException('Buyurtma topilmadi');
    }

    if (!canTransitionOrder(order.status, dto.status)) {
      throw new BadRequestException(
        `${order.status} holatidan ${dto.status} holatiga o‘tib bo‘lmaydi`,
      );
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const data: {
        status: OrderStatus;
        cancelReason?: string;
        cancelledAt?: Date;
        deliveredAt?: Date;
        paymentStatus?: PaymentStatus;
        shopperId?: null;
      } = { status: dto.status };

      if (dto.status === OrderStatus.CANCELLED) {
        data.cancelReason =
          dto.reason?.trim() || 'Admin/operator tomonidan bekor qilindi';
        data.cancelledAt = new Date();
      } else if (dto.status === OrderStatus.SEARCHING_SHOPPER) {
        data.shopperId = null;
      } else if (dto.status === OrderStatus.DELIVERED) {
        data.deliveredAt = order.deliveredAt ?? new Date();
        data.paymentStatus = PaymentStatus.PAID;

        // If resolving a dispute into DELIVERED and ledger hasn't been credited yet
        if (order.shopperId) {
          const existingEarning = await tx.ledgerTransaction.findFirst({
            where: {
              orderId: order.id,
              type: LedgerEntryType.SHOPPER_EARNING,
            },
          });
          if (!existingEarning) {
            await tx.shopperProfile.update({
              where: { userId: order.shopperId },
              data: {
                completedOrdersCount: { increment: 1 },
                balance: { increment: order.shopperEarning },
              },
            });
            await tx.ledgerTransaction.createMany({
              data: [
                {
                  orderId: order.id,
                  shopperId: order.shopperId,
                  type: LedgerEntryType.SHOPPER_EARNING,
                  amount: order.shopperEarning,
                  description: `Buyurtma ${order.orderNumber} yetkazish daromadi`,
                },
                {
                  orderId: order.id,
                  shopperId: order.shopperId,
                  type: LedgerEntryType.PLATFORM_COMMISSION,
                  amount: order.platformCommission,
                  description: `Buyurtma ${order.orderNumber} platforma komissiyasi`,
                },
              ],
            });
          }
        }
      }

      return tx.order.update({
        where: { id: orderId },
        data,
        include: ORDER_DETAIL_INCLUDE,
      });
    });

    const detail = toOrderDetailDto(updated, { includeDeliveryPin: true });
    this.realtime.emitOrderUpdated(detail);
    return detail;
  }

  async listShoppers(
    query: AdminShoppersQueryDto,
  ): Promise<ShopperProfileDto[]> {
    const shoppers = await this.prisma.shopperProfile.findMany({
      where: {
        ...(query.status ? { status: query.status } : {}),
      },
      include: { user: true },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
    });

    return shoppers.map(toShopperProfileDto);
  }

  async verifyShopper(
    id: string,
    dto: VerifyShopperDto,
  ): Promise<ShopperProfileDto> {
    const profile = await this.prisma.shopperProfile.findFirst({
      where: { OR: [{ id }, { userId: id }] },
    });

    if (!profile) {
      throw new NotFoundException('Shopper profili topilmadi');
    }

    const statusMap: Record<VerifyShopperDto['status'], ShopperVerificationStatus> = {
      APPROVED: ShopperVerificationStatus.APPROVED,
      APPROVE: ShopperVerificationStatus.APPROVED,
      REJECTED: ShopperVerificationStatus.REJECTED,
      REJECT: ShopperVerificationStatus.REJECTED,
      SUSPENDED: ShopperVerificationStatus.SUSPENDED,
      SUSPEND: ShopperVerificationStatus.SUSPENDED,
    };

    const nextStatus = statusMap[dto.status];
    const note = (dto.note ?? dto.verificationNote)?.trim();

    const updated = await this.prisma.shopperProfile.update({
      where: { id: profile.id },
      data: {
        status: nextStatus,
        ...(note !== undefined ? { verificationNote: note || null } : {}),
        ...(nextStatus !== ShopperVerificationStatus.APPROVED
          ? { isOnline: false }
          : {}),
      },
      include: { user: true },
    });

    return toShopperProfileDto(updated);
  }

  async listStores(): Promise<
    Array<StoreChainDto & { isActive: boolean; branches: StoreBranchDto[] }>
  > {
    const chains = await this.prisma.storeChain.findMany({
      include: {
        branches: {
          include: {
            chain: true,
            _count: { select: { storeProducts: true } },
          },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });

    return chains.map((chain) => ({
      ...toStoreChainDto(chain),
      isActive: chain.isActive,
      branches: chain.branches.map((branch) => toStoreBranchDto(branch)),
    }));
  }

  async createChain(
    dto: CreateStoreChainDto,
  ): Promise<StoreChainDto & { isActive: boolean }> {
    const existing = await this.prisma.storeChain.findUnique({
      where: { slug: dto.slug.trim() },
    });
    if (existing) {
      throw new ConflictException('Bunday slug bilan tarmoq mavjud');
    }

    const created = await this.prisma.storeChain.create({
      data: {
        name: dto.name.trim(),
        slug: dto.slug.trim(),
        logoUrl: dto.logoUrl?.trim() || null,
        accentColor: dto.accentColor?.trim() || null,
        isActive: dto.isActive ?? true,
      },
    });
    return { ...toStoreChainDto(created), isActive: created.isActive };
  }

  async updateChain(
    id: string,
    dto: UpdateStoreChainDto,
  ): Promise<StoreChainDto & { isActive: boolean }> {
    const existing = await this.prisma.storeChain.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Do‘kon tarmog‘i topilmadi');
    }

    const updated = await this.prisma.storeChain.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.slug !== undefined ? { slug: dto.slug.trim() } : {}),
        ...(dto.logoUrl !== undefined
          ? { logoUrl: dto.logoUrl?.trim() || null }
          : {}),
        ...(dto.accentColor !== undefined
          ? { accentColor: dto.accentColor?.trim() || null }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });
    return { ...toStoreChainDto(updated), isActive: updated.isActive };
  }

  async createBranch(dto: CreateStoreBranchDto): Promise<StoreBranchDto> {
    const chain = await this.prisma.storeChain.findUnique({
      where: { id: dto.chainId },
    });
    if (!chain) {
      throw new NotFoundException('Do‘kon tarmog‘i topilmadi');
    }

    const created = await this.prisma.storeBranch.create({
      data: {
        chainId: dto.chainId,
        name: dto.name.trim(),
        addressText: dto.addressText.trim(),
        lat: dto.lat,
        lng: dto.lng,
        workingHours: dto.workingHours?.trim() || '08:00 - 23:00',
        isActive: dto.isActive ?? true,
      },
      include: {
        chain: true,
        _count: { select: { storeProducts: true } },
      },
    });

    return toStoreBranchDto(created);
  }

  async updateBranch(
    id: string,
    dto: UpdateStoreBranchDto,
  ): Promise<StoreBranchDto> {
    const existing = await this.prisma.storeBranch.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Filial topilmadi');
    }

    const updated = await this.prisma.storeBranch.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.addressText !== undefined
          ? { addressText: dto.addressText.trim() }
          : {}),
        ...(dto.lat !== undefined ? { lat: dto.lat } : {}),
        ...(dto.lng !== undefined ? { lng: dto.lng } : {}),
        ...(dto.workingHours !== undefined
          ? { workingHours: dto.workingHours.trim() }
          : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
      include: {
        chain: true,
        _count: { select: { storeProducts: true } },
      },
    });

    return toStoreBranchDto(updated);
  }

  async listCategories(): Promise<CategoryDto[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { nameUz: 'asc' }],
    });
    return categories.map(toCategoryDto);
  }

  async createCategory(dto: CreateCategoryDto): Promise<CategoryDto> {
    const existing = await this.prisma.category.findUnique({
      where: { slug: dto.slug.trim() },
    });
    if (existing) {
      throw new ConflictException('Bunday slug bilan kategoriya mavjud');
    }

    const created = await this.prisma.category.create({
      data: {
        nameUz: dto.nameUz.trim(),
        nameRu: dto.nameRu.trim(),
        slug: dto.slug.trim(),
        sortOrder: dto.sortOrder ?? 0,
      },
    });
    return toCategoryDto(created);
  }

  async updateCategory(
    id: string,
    dto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    const existing = await this.prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Kategoriya topilmadi');
    }

    const updated = await this.prisma.category.update({
      where: { id },
      data: {
        ...(dto.nameUz !== undefined ? { nameUz: dto.nameUz.trim() } : {}),
        ...(dto.nameRu !== undefined ? { nameRu: dto.nameRu.trim() } : {}),
        ...(dto.slug !== undefined ? { slug: dto.slug.trim() } : {}),
        ...(dto.sortOrder !== undefined ? { sortOrder: dto.sortOrder } : {}),
      },
    });
    return toCategoryDto(updated);
  }

  async deleteCategory(id: string): Promise<{ ok: true }> {
    const productCount = await this.prisma.product.count({
      where: { categoryId: id },
    });
    if (productCount > 0) {
      throw new BadRequestException(
        'Ushbu kategoriyada mahsulotlar mavjud, avval mahsulotlarni ko‘chiring',
      );
    }

    await this.prisma.category.delete({ where: { id } });
    return { ok: true };
  }

  async listProducts(query: AdminProductsQueryDto): Promise<AdminProductDto[]> {
    const search = query.search?.trim();

    const products = await this.prisma.product.findMany({
      where: {
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...(query.branchId
          ? { storeOfferings: { some: { branchId: query.branchId } } }
          : {}),
        ...(search
          ? {
              OR: [
                { nameUz: { contains: search, mode: 'insensitive' } },
                { nameRu: { contains: search, mode: 'insensitive' } },
                { sku: { contains: search, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: {
        category: true,
        storeOfferings: {
          include: {
            branch: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ category: { sortOrder: 'asc' } }, { nameUz: 'asc' }],
    });

    return products.map(toAdminProductDto);
  }

  private async ensureUniqueSku(
    sku?: string | null,
    excludeProductId?: string,
  ): Promise<void> {
    const normalized = sku?.trim();
    if (!normalized) return;
    const existingSku = await this.prisma.product.findUnique({
      where: { sku: normalized },
    });
    if (existingSku && existingSku.id !== excludeProductId) {
      throw new ConflictException('Bunday SKU bilan mahsulot mavjud');
    }
  }

  async createProduct(dto: CreateProductDto): Promise<AdminProductDto> {
    const category = await this.prisma.category.findUnique({
      where: { id: dto.categoryId },
    });
    if (!category) {
      throw new NotFoundException('Kategoriya topilmadi');
    }

    await this.ensureUniqueSku(dto.sku);

    const created = await this.prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          categoryId: dto.categoryId,
          nameUz: dto.nameUz.trim(),
          nameRu: dto.nameRu.trim(),
          descriptionUz: dto.descriptionUz?.trim() || null,
          descriptionRu: dto.descriptionRu?.trim() || null,
          unit: dto.unit,
          imageUrl: dto.imageUrl?.trim() || null,
          sku: dto.sku?.trim() || null,
          isActive: dto.isActive ?? true,
        },
      });

      if (dto.storeOfferings?.length) {
        for (const offering of dto.storeOfferings) {
          await tx.storeProduct.upsert({
            where: {
              branchId_productId: {
                branchId: offering.branchId,
                productId: product.id,
              },
            },
            update: {
              estimatedPrice: offering.estimatedPrice,
              inStock: offering.inStock ?? true,
            },
            create: {
              branchId: offering.branchId,
              productId: product.id,
              estimatedPrice: offering.estimatedPrice,
              inStock: offering.inStock ?? true,
            },
          });
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id: product.id },
        include: {
          category: true,
          storeOfferings: {
            include: { branch: { select: { id: true, name: true } } },
          },
        },
      });
    });

    return toAdminProductDto(created);
  }

  async updateProduct(
    id: string,
    dto: UpdateProductDto,
  ): Promise<AdminProductDto> {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Mahsulot topilmadi');
    }

    await this.ensureUniqueSku(dto.sku, id);

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id },
        data: {
          ...(dto.categoryId !== undefined ? { categoryId: dto.categoryId } : {}),
          ...(dto.nameUz !== undefined ? { nameUz: dto.nameUz.trim() } : {}),
          ...(dto.nameRu !== undefined ? { nameRu: dto.nameRu.trim() } : {}),
          ...(dto.descriptionUz !== undefined
            ? { descriptionUz: dto.descriptionUz?.trim() || null }
            : {}),
          ...(dto.descriptionRu !== undefined
            ? { descriptionRu: dto.descriptionRu?.trim() || null }
            : {}),
          ...(dto.unit !== undefined ? { unit: dto.unit } : {}),
          ...(dto.imageUrl !== undefined
            ? { imageUrl: dto.imageUrl?.trim() || null }
            : {}),
          ...(dto.sku !== undefined ? { sku: dto.sku?.trim() || null } : {}),
          ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        },
      });

      if (dto.storeOfferings) {
        for (const offering of dto.storeOfferings) {
          await tx.storeProduct.upsert({
            where: {
              branchId_productId: {
                branchId: offering.branchId,
                productId: id,
              },
            },
            update: {
              estimatedPrice: offering.estimatedPrice,
              inStock: offering.inStock ?? true,
            },
            create: {
              branchId: offering.branchId,
              productId: id,
              estimatedPrice: offering.estimatedPrice,
              inStock: offering.inStock ?? true,
            },
          });
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id },
        include: {
          category: true,
          storeOfferings: {
            include: { branch: { select: { id: true, name: true } } },
          },
        },
      });
    });

    return toAdminProductDto(updated);
  }

  async deleteProduct(id: string): Promise<{ ok: true }> {
    const existing = await this.prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Mahsulot topilmadi');
    }

    await this.prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    return { ok: true };
  }

  async importCatalogCsv(
    csvContent: string,
    dto: ImportCatalogCsvDto,
  ): Promise<{
    imported: number;
    created: number;
    updated: number;
    offeringsUpserted: number;
    errors: Array<{ rowNumber: number; message: string }>;
  }> {
    const { rows, errors } = parseCatalogCsv(csvContent);

    const categories = await this.prisma.category.findMany();
    const categoryBySlug = new Map(categories.map((c) => [c.slug, c]));

    let defaultBranchIds: string[] = [];
    if (dto.branchIds?.length) {
      defaultBranchIds = dto.branchIds;
    } else if (dto.branchId) {
      defaultBranchIds = [dto.branchId];
    } else {
      const activeBranches = await this.prisma.storeBranch.findMany({
        where: { isActive: true },
        select: { id: true },
      });
      defaultBranchIds = activeBranches.map((b) => b.id);
    }

    let created = 0;
    let updated = 0;
    let offeringsUpserted = 0;

    for (const row of rows) {
      const category = categoryBySlug.get(row.categorySlug);
      if (!category) {
        errors.push({
          rowNumber: row.rowNumber,
          message: `Kategoriya slug topilmadi: "${row.categorySlug}"`,
        });
        continue;
      }

      const targetBranchIds = row.branchId
        ? [row.branchId]
        : defaultBranchIds;

      const existing = row.sku
        ? await this.prisma.product.findUnique({ where: { sku: row.sku } })
        : await this.prisma.product.findFirst({
            where: { nameUz: row.nameUz, categoryId: category.id },
          });

      let productId: string;
      if (existing) {
        const saved = await this.prisma.product.update({
          where: { id: existing.id },
          data: {
            categoryId: category.id,
            nameUz: row.nameUz,
            nameRu: row.nameRu,
            unit: row.unit,
            ...(row.descriptionUz ? { descriptionUz: row.descriptionUz } : {}),
            ...(row.descriptionRu ? { descriptionRu: row.descriptionRu } : {}),
            isActive: true,
          },
        });
        productId = saved.id;
        updated += 1;
      } else {
        const saved = await this.prisma.product.create({
          data: {
            categoryId: category.id,
            nameUz: row.nameUz,
            nameRu: row.nameRu,
            descriptionUz: row.descriptionUz,
            descriptionRu: row.descriptionRu,
            unit: row.unit,
            sku: row.sku,
            imageUrl: null,
            isActive: true,
          },
        });
        productId = saved.id;
        created += 1;
      }

      for (const bId of targetBranchIds) {
        await this.prisma.storeProduct.upsert({
          where: {
            branchId_productId: { branchId: bId, productId },
          },
          update: {
            estimatedPrice: row.price,
            inStock: row.inStock,
          },
          create: {
            branchId: bId,
            productId,
            estimatedPrice: row.price,
            inStock: row.inStock,
          },
        });
        offeringsUpserted += 1;
      }
    }

    return {
      imported: created + updated,
      created,
      updated,
      offeringsUpserted,
      errors,
    };
  }

  async getPricing(): Promise<PricingConfigDto> {
    const { record } = await getActivePricingConfig(this.prisma);
    return toPricingConfigDto(record);
  }

  async updatePricing(dto: UpdatePricingConfigDto): Promise<PricingConfigDto> {
    const { record } = await getActivePricingConfig(this.prisma);

    const saved = record
      ? await this.prisma.pricingConfig.update({
          where: { id: record.id },
          data: {
            ...(dto.baseDeliveryFee !== undefined
              ? { baseDeliveryFee: dto.baseDeliveryFee }
              : {}),
            ...(dto.perKmFee !== undefined ? { perKmFee: dto.perKmFee } : {}),
            ...(dto.freeDeliveryThreshold !== undefined
              ? { freeDeliveryThreshold: dto.freeDeliveryThreshold }
              : {}),
            ...(dto.serviceFeePercent !== undefined
              ? { serviceFeePercent: dto.serviceFeePercent }
              : {}),
            ...(dto.shopperCommissionPercent !== undefined
              ? { shopperCommissionPercent: dto.shopperCommissionPercent }
              : {}),
            ...(dto.maxPriceVariancePercent !== undefined
              ? { maxPriceVariancePercent: dto.maxPriceVariancePercent }
              : {}),
          },
        })
      : await this.prisma.pricingConfig.create({
          data: {
            id: 'default',
            baseDeliveryFee: dto.baseDeliveryFee ?? 12000,
            perKmFee: dto.perKmFee ?? 2500,
            freeDeliveryThreshold: dto.freeDeliveryThreshold ?? null,
            serviceFeePercent: dto.serviceFeePercent ?? 5,
            shopperCommissionPercent: dto.shopperCommissionPercent ?? 15,
            maxPriceVariancePercent: dto.maxPriceVariancePercent ?? 15,
          },
        });

    return toPricingConfigDto(saved);
  }

  async listLedger(
    query: AdminLedgerQueryDto,
  ): Promise<LedgerTransactionDto[]> {
    const transactions = await this.prisma.ledgerTransaction.findMany({
      where: {
        ...(query.shopperId ? { shopperId: query.shopperId } : {}),
        ...(query.type ? { type: query.type } : {}),
      },
      include: {
        order: { select: { orderNumber: true } },
        shopperProfile: { include: { user: { select: { fullName: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return transactions.map(toLedgerTransactionDto);
  }
}
