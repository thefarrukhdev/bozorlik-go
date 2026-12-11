import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  OrderStatus,
  PaymentMethod,
  ProductUnit,
  SubstitutionPolicy,
} from '@bozorlik/shared';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export class CreateOrderAddressDto {
  @ApiProperty({ example: 'Uy' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  label!: string;

  @ApiProperty({ example: 'Toshkent, Yunusobod tumani, 11-kvartal, 24-uy' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(300)
  addressText!: string;

  @ApiProperty({ example: 41.3621 })
  @Type(() => Number)
  @IsNumber()
  @Min(-90)
  @Max(90)
  lat!: number;

  @ApiProperty({ example: 69.2912 })
  @Type(() => Number)
  @IsNumber()
  @Min(-180)
  @Max(180)
  lng!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  entrance?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  floor?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(30)
  apartment?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  comment?: string;
}

export class CreateOrderItemDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  storeProductId?: string;

  @ApiPropertyOptional({ example: 'Yangi ko‘katlar to‘plami' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  customName?: string;

  @ApiPropertyOptional({ enum: ProductUnit })
  @IsOptional()
  @IsEnum(ProductUnit)
  unit?: ProductUnit;

  @ApiProperty({ example: 2 })
  @Type(() => Number)
  @IsNumber()
  @Min(0.05)
  @Max(1000)
  requestedQty!: number;

  @ApiPropertyOptional({ example: 15000 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  estimatedUnitPrice?: number;

  @ApiPropertyOptional({ enum: SubstitutionPolicy })
  @IsOptional()
  @IsEnum(SubstitutionPolicy)
  substitutionPolicy?: SubstitutionPolicy;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(300)
  note?: string;
}

export class CreateOrderDto {
  @ApiProperty()
  @IsUUID()
  storeBranchId!: string;

  @ApiProperty({ type: CreateOrderAddressDto })
  @ValidateNested()
  @Type(() => CreateOrderAddressDto)
  address!: CreateOrderAddressDto;

  @ApiProperty({ enum: SubstitutionPolicy })
  @IsEnum(SubstitutionPolicy)
  substitutionPolicy!: SubstitutionPolicy;

  @ApiProperty({ enum: PaymentMethod })
  @IsEnum(PaymentMethod)
  paymentMethod!: PaymentMethod;

  @ApiPropertyOptional({ example: '18:00 - 19:00' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  scheduledSlot?: string;

  @ApiProperty({ type: [CreateOrderItemDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => CreateOrderItemDto)
  items!: CreateOrderItemDto[];
}

export class MyOrdersQueryDto {
  @ApiPropertyOptional({ enum: OrderStatus })
  @IsOptional()
  @IsEnum(OrderStatus)
  status?: OrderStatus;
}

export class CancelOrderDto {
  @ApiPropertyOptional({ example: 'Fikrim o‘zgardi' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

export class SubstitutionDecisionDto {
  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  approve?: boolean;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  approved?: boolean;

  @ApiPropertyOptional({ enum: ['APPROVE', 'REJECT'] })
  @IsOptional()
  @IsIn(['APPROVE', 'REJECT'])
  decision?: 'APPROVE' | 'REJECT';
}

export class RateOrderDto {
  @ApiProperty({ minimum: 1, maximum: 5, example: 5 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @ApiPropertyOptional({ example: 'Juda tez yetkazishdi!' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  review?: string;
}

export class CreateOrderMessageDto {
  @ApiPropertyOptional({ example: 'Salom, olma yaxshisidan tanlang iltimos' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  message?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string;
}
