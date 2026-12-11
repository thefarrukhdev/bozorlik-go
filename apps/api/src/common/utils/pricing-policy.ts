import { DEFAULT_PRICING_POLICY, PricingConfigDto, PricingPolicy } from '@bozorlik/shared';
import { PricingConfig } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export async function getActivePricingConfig(
  prisma: PrismaService,
): Promise<{ record: PricingConfig | null; policy: PricingPolicy }> {
  const record = await prisma.pricingConfig.findFirst({
    orderBy: { updatedAt: 'desc' },
  });

  if (!record) {
    return {
      record: null,
      policy: { ...DEFAULT_PRICING_POLICY },
    };
  }

  return {
    record,
    policy: {
      baseDeliveryFee: record.baseDeliveryFee,
      perKmFee: record.perKmFee,
      freeDeliveryThreshold: record.freeDeliveryThreshold,
      serviceFeePercent: record.serviceFeePercent,
      shopperCommissionPercent: record.shopperCommissionPercent,
      maxPriceVariancePercent: record.maxPriceVariancePercent,
    },
  };
}

export function toPricingConfigDto(record: PricingConfig | null): PricingConfigDto {
  if (!record) {
    return {
      id: 'default',
      ...DEFAULT_PRICING_POLICY,
      updatedAt: new Date(0).toISOString(),
    };
  }

  return {
    id: record.id,
    baseDeliveryFee: record.baseDeliveryFee,
    perKmFee: record.perKmFee,
    freeDeliveryThreshold: record.freeDeliveryThreshold,
    serviceFeePercent: record.serviceFeePercent,
    shopperCommissionPercent: record.shopperCommissionPercent,
    maxPriceVariancePercent: record.maxPriceVariancePercent,
    updatedAt: record.updatedAt.toISOString(),
  };
}
