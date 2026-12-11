import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Locale, UserRole } from '@bozorlik/shared';
import {
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Matches,
  MaxLength,
} from 'class-validator';

export class RequestOtpDto {
  @ApiProperty({ example: '+998903330001' })
  @IsString()
  @IsNotEmpty()
  phone!: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: '+998903330001' })
  @IsString()
  @IsNotEmpty()
  phone!: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/, { message: 'OTP kod 6 ta raqamdan iborat bo‘lishi kerak' })
  code!: string;

  @ApiPropertyOptional({ example: 'Malika Karimova' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional({ enum: ['CUSTOMER', 'SHOPPER'] })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ enum: ['uz', 'ru'] })
  @IsOptional()
  @IsEnum(['uz', 'ru'])
  preferredLocale?: Locale;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  refreshToken!: string;
}

export class UpdateMeDto {
  @ApiPropertyOptional({ example: 'Malika Karimova' })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional({ enum: ['uz', 'ru'] })
  @IsOptional()
  @IsEnum(['uz', 'ru'])
  preferredLocale?: Locale;
}
