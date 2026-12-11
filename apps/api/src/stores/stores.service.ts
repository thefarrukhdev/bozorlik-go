import { Injectable, NotFoundException } from '@nestjs/common';
import {
  calculateDeliveryFee,
  calculateDistanceKm,
  CategoryDto,
  PricingConfigDto,
  StoreBranchDto,
  StoreProductDto,
} from '@bozorlik/shared';
import { PrismaService } from '../prisma/prisma.service';
import {
  toCategoryDto,
  toStoreBranchDto,
  toStoreProductDto,
} from '../common/utils/mappers';
import {
  getActivePricingConfig,
  toPricingConfigDto,
} from '../common/utils/pricing-policy';
import { BranchCatalogQueryDto, ListBranchesQueryDto } from './dto/stores.dto';

@Injectable()
export class StoresService {
  constructor(private readonly prisma: PrismaService) {}

  async listBranches(query: ListBranchesQueryDto): Promise<StoreBranchDto[]> {
    const [{ policy }, branches] = await Promise.all([
      getActivePricingConfig(this.prisma),
      this.prisma.storeBranch.findMany({
        where: {
          isActive: true,
          chain: {
            isActive: true,
            ...(query.chainSlug ? { slug: query.chainSlug } : {}),
          },
        },
        include: {
          chain: true,
          _count: {
            select: {
              storeProducts: { where: { inStock: true } },
            },
          },
        },
        orderBy: [{ chain: { name: 'asc' } }, { name: 'asc' }],
      }),
    ]);

    const hasCoords =
      typeof query.lat === 'number' &&
      !Number.isNaN(query.lat) &&
      typeof query.lng === 'number' &&
      !Number.isNaN(query.lng);

    const mapped = branches.map((branch) => {
      if (!hasCoords) {
        return toStoreBranchDto(branch);
      }
      const distanceKm = calculateDistanceKm(
        query.lat!,
        query.lng!,
        branch.lat,
        branch.lng,
      );
      const estimatedDeliveryFee = calculateDeliveryFee(distanceKm, policy);
      return toStoreBranchDto(branch, { distanceKm, estimatedDeliveryFee });
    });

    if (hasCoords) {
      mapped.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
    }

    return mapped;
  }

  async getBranch(
    branchId: string,
    lat?: number,
    lng?: number,
  ): Promise<StoreBranchDto> {
    const branch = await this.prisma.storeBranch.findUnique({
      where: { id: branchId },
      include: {
        chain: true,
        _count: { select: { storeProducts: { where: { inStock: true } } } },
      },
    });
    if (!branch || !branch.isActive) {
      throw new NotFoundException('Do‘kon filiali topilmadi');
    }

    if (
      typeof lat === 'number' &&
      !Number.isNaN(lat) &&
      typeof lng === 'number' &&
      !Number.isNaN(lng)
    ) {
      const { policy } = await getActivePricingConfig(this.prisma);
      const distanceKm = calculateDistanceKm(lat, lng, branch.lat, branch.lng);
      const estimatedDeliveryFee = calculateDeliveryFee(distanceKm, policy);
      return toStoreBranchDto(branch, { distanceKm, estimatedDeliveryFee });
    }

    return toStoreBranchDto(branch);
  }

  async listCategories(): Promise<CategoryDto[]> {
    const categories = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { nameUz: 'asc' }],
    });
    return categories.map(toCategoryDto);
  }

  async getBranchCatalog(
    branchId: string,
    query: BranchCatalogQueryDto,
  ): Promise<StoreProductDto[]> {
    const branch = await this.prisma.storeBranch.findUnique({
      where: { id: branchId },
      select: { id: true, isActive: true },
    });
    if (!branch || !branch.isActive) {
      throw new NotFoundException('Do‘kon filiali topilmadi');
    }

    const search = query.search?.trim();

    const offerings = await this.prisma.storeProduct.findMany({
      where: {
        branchId,
        ...(query.inStockOnly ? { inStock: true } : {}),
        product: {
          isActive: true,
          ...(query.categoryId ? { categoryId: query.categoryId } : {}),
          ...(query.categorySlug
            ? { category: { slug: query.categorySlug } }
            : {}),
          ...(search
            ? {
                OR: [
                  { nameUz: { contains: search, mode: 'insensitive' } },
                  { nameRu: { contains: search, mode: 'insensitive' } },
                  { descriptionUz: { contains: search, mode: 'insensitive' } },
                  { descriptionRu: { contains: search, mode: 'insensitive' } },
                ],
              }
            : {}),
        },
      },
      include: {
        product: {
          include: {
            category: true,
          },
        },
      },
      orderBy: [
        { inStock: 'desc' },
        { product: { category: { sortOrder: 'asc' } } },
        { product: { nameUz: 'asc' } },
      ],
    });

    return offerings.map(toStoreProductDto);
  }

  async getPricing(): Promise<PricingConfigDto> {
    const { record } = await getActivePricingConfig(this.prisma);
    return toPricingConfigDto(record);
  }
}
