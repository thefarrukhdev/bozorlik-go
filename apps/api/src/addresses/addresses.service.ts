import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { AddressDto } from '@bozorlik/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toAddressDto } from '../common/utils/mappers';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';

@Injectable()
export class AddressesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<AddressDto[]> {
    const addresses = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
    return addresses.map(toAddressDto);
  }

  async create(userId: string, dto: CreateAddressDto): Promise<AddressDto> {
    const existingCount = await this.prisma.address.count({
      where: { userId },
    });
    const shouldBeDefault = dto.isDefault === true || existingCount === 0;

    const created = await this.prisma.$transaction(async (tx) => {
      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          userId,
          label: dto.label.trim(),
          addressText: dto.addressText.trim(),
          lat: dto.lat,
          lng: dto.lng,
          entrance: dto.entrance?.trim() || null,
          floor: dto.floor?.trim() || null,
          apartment: dto.apartment?.trim() || null,
          comment: dto.comment?.trim() || null,
          isDefault: shouldBeDefault,
        },
      });
    });

    return toAddressDto(created);
  }

  async update(
    userId: string,
    addressId: string,
    dto: UpdateAddressDto,
  ): Promise<AddressDto> {
    const existing = await this.prisma.address.findUnique({
      where: { id: addressId },
    });
    if (!existing) {
      throw new NotFoundException('Manzil topilmadi');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('Ushbu manzilga ruxsat yo‘q');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (dto.isDefault === true) {
        await tx.address.updateMany({
          where: { userId, isDefault: true, id: { not: addressId } },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data: {
          ...(dto.label !== undefined ? { label: dto.label.trim() } : {}),
          ...(dto.addressText !== undefined
            ? { addressText: dto.addressText.trim() }
            : {}),
          ...(dto.lat !== undefined ? { lat: dto.lat } : {}),
          ...(dto.lng !== undefined ? { lng: dto.lng } : {}),
          ...(dto.entrance !== undefined
            ? { entrance: dto.entrance?.trim() || null }
            : {}),
          ...(dto.floor !== undefined
            ? { floor: dto.floor?.trim() || null }
            : {}),
          ...(dto.apartment !== undefined
            ? { apartment: dto.apartment?.trim() || null }
            : {}),
          ...(dto.comment !== undefined
            ? { comment: dto.comment?.trim() || null }
            : {}),
          ...(dto.isDefault !== undefined ? { isDefault: dto.isDefault } : {}),
        },
      });
    });

    return toAddressDto(updated);
  }

  async remove(userId: string, addressId: string): Promise<{ ok: true }> {
    const existing = await this.prisma.address.findUnique({
      where: { id: addressId },
    });
    if (!existing) {
      throw new NotFoundException('Manzil topilmadi');
    }
    if (existing.userId !== userId) {
      throw new ForbiddenException('Ushbu manzilga ruxsat yo‘q');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.address.delete({ where: { id: addressId } });

      if (existing.isDefault) {
        const nextDefault = await tx.address.findFirst({
          where: { userId },
          orderBy: { createdAt: 'desc' },
        });
        if (nextDefault) {
          await tx.address.update({
            where: { id: nextDefault.id },
            data: { isDefault: true },
          });
        }
      }
    });

    return { ok: true };
  }
}
