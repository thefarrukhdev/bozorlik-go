import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  OrderItemStatus,
  OrderStatus,
  VehicleType,
} from '@bozorlik/shared';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class ShopperOnboardingDto {
  @ApiPropertyOptional({ example: 'Jasur Kuryer' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @ApiProperty({ enum: VehicleType })
  @IsEnum(VehicleType)
  vehicleType!: VehicleType;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  idDocumentUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  selfieUrl?: string;
}

export class UpdateAvailabilityDto {
  @ApiProperty({ example: true })
  @IsBoolean()
  isOnline!: boolean;
}

export class UpdateShopperOrderStatusDto {
  @ApiProperty({
    enum: [
      OrderStatus.AT_STORE,
      OrderStatus.PICKING,
      OrderStatus.ON_THE_WAY,
    ],
  })
  @IsIn([OrderStatus.AT_STORE, OrderStatus.PICKING, OrderStatus.ON_THE_WAY])
  status!: OrderStatus;
}

export class PickOrderItemDto {
  @ApiProperty({
    enum: [
      OrderItemStatus.FOUND,
      OrderItemStatus.SUBSTITUTION_PROPOSED,
      OrderItemStatus.NOT_FOUND,
    ],
  })
  @IsIn([
    OrderItemStatus.FOUND,
    OrderItemStatus.SUBSTITUTION_PROPOSED,
    OrderItemStatus.NOT_FOUND,
  ])
  status!: 'FOUND' | 'SUBSTITUTION_PROPOSED' | 'NOT_FOUND';

  @ApiPropertyOptional({ example: 1.5 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  actualQty?: number;

  @ApiPropertyOptional({ example: 16500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  actualUnitPrice?: number;

  @ApiPropertyOptional({ example: 'Guruch Alanga' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  replacementName?: string;

  @ApiPropertyOptional({ example: 26500 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  replacementPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  replacementImageUrl?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class CheckoutOrderDto {
  @ApiProperty({ example: 145000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  actualItemsTotal!: number;

  @ApiProperty({ example: '/api/uploads/private/receipts/check.jpg?token=...' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  receiptImageUrl!: string;
}

export class DeliverOrderDto {
  @ApiProperty({ example: '4821' })
  @IsString()
  @Length(4, 4)
  @Matches(/^\d{4}$/, { message: 'PIN kod 4 ta raqamdan iborat bo‘lishi kerak' })
  deliveryPin!: string;
}
