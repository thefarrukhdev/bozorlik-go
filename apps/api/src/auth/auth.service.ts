import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import {
  AuthResponseDto,
  RequestOtpResponseDto,
  UserDto,
  UserRole,
} from '@bozorlik/shared';
import { User } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { normalizeUzPhone } from '../common/utils/phone';
import { toUserDto } from '../common/utils/mappers';
import {
  RefreshTokenDto,
  RequestOtpDto,
  UpdateMeDto,
  VerifyOtpDto,
} from './dto/auth.dto';

const OTP_TTL_SECONDS = 300;
const OTP_MAX_ATTEMPTS = 5;
const OTP_RATE_WINDOW_SEC = 600;
const OTP_MAX_REQUESTS_PER_WINDOW = 10;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private hashOtp(phone: string, code: string): string {
    return crypto.createHash('sha256').update(`${phone}:${code}`).digest('hex');
  }

  private hashRefreshToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  private getRefreshTtlMs(): number {
    const raw =
      this.configService.get<string>('JWT_REFRESH_EXPIRES_IN') ?? '14d';
    const match = /^(\d+)([smhd])$/.exec(raw.trim());
    if (!match) {
      return 14 * 24 * 60 * 60 * 1000;
    }
    const amount = Number(match[1]);
    const unit = match[2];
    const mult: Record<string, number> = {
      s: 1000,
      m: 60 * 1000,
      h: 60 * 60 * 1000,
      d: 24 * 60 * 60 * 1000,
    };
    return amount * mult[unit];
  }

  private async issueAuthTokens(user: User): Promise<AuthResponseDto> {
    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      phone: user.phone,
      role: user.role,
    });

    const refreshToken = crypto.randomBytes(48).toString('hex');
    const tokenHash = this.hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + this.getRefreshTtlMs());

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    return {
      accessToken,
      refreshToken,
      user: toUserDto(user),
    };
  }

  async requestOtp(dto: RequestOtpDto): Promise<RequestOtpResponseDto> {
    const phone = normalizeUzPhone(dto.phone);
    const nodeEnv = this.configService.get<string>('NODE_ENV') ?? 'development';

    const rateKey = `otp:rate:${phone}`;
    const redisCount = await this.redis.incrWithTtl(rateKey, OTP_RATE_WINDOW_SEC);
    if (redisCount !== null && redisCount > OTP_MAX_REQUESTS_PER_WINDOW) {
      throw new HttpException(
        'Juda ko‘p OTP so‘rovi yuborildi. Birozdan so‘ng qayta urinib ko‘ring.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (redisCount === null) {
      const windowStart = new Date(Date.now() - OTP_RATE_WINDOW_SEC * 1000);
      const dbCount = await this.prisma.otpCode.count({
        where: { phone, createdAt: { gte: windowStart } },
      });
      if (dbCount >= OTP_MAX_REQUESTS_PER_WINDOW) {
        throw new HttpException(
          'Juda ko‘p OTP so‘rovi yuborildi. Birozdan so‘ng qayta urinib ko‘ring.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const codeHash = this.hashOtp(phone, code);
    const expiresAt = new Date(Date.now() + OTP_TTL_SECONDS * 1000);

    await this.prisma.otpCode.create({
      data: {
        phone,
        codeHash,
        expiresAt,
      },
    });

    return {
      ok: true,
      phone,
      expiresInSec: OTP_TTL_SECONDS,
      ...(nodeEnv !== 'production' ? { devOtp: code } : {}),
    };
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<AuthResponseDto> {
    const phone = normalizeUzPhone(dto.phone);

    const otpRecord = await this.prisma.otpCode.findFirst({
      where: {
        phone,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new UnauthorizedException(
        'Tasdiqlash kodi muddati tugagan yoki topilmadi',
      );
    }

    if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
      throw new UnauthorizedException(
        'Kod kiritish urinishlari soni tugadi. Yangi kod so‘rang.',
      );
    }

    const expectedBuf = Buffer.from(otpRecord.codeHash, 'hex');
    const actualBuf = Buffer.from(this.hashOtp(phone, dto.code), 'hex');
    const isMatch =
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf);

    if (!isMatch) {
      await this.prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new UnauthorizedException('Tasdiqlash kodi noto‘g‘ri');
    }

    await this.prisma.otpCode.update({
      where: { id: otpRecord.id },
      data: { consumedAt: new Date() },
    });

    let user = await this.prisma.user.findUnique({ where: { phone } });

    if (!user) {
      if (
        dto.role &&
        dto.role !== UserRole.CUSTOMER &&
        dto.role !== UserRole.SHOPPER
      ) {
        throw new ForbiddenException(
          'Ushbu rol bilan mustaqil ro‘yxatdan o‘tish mumkin emas',
        );
      }

      const assignedRole =
        dto.role === UserRole.SHOPPER ? UserRole.SHOPPER : UserRole.CUSTOMER;

      user = await this.prisma.$transaction(async (tx) => {
        const created = await tx.user.create({
          data: {
            phone,
            fullName: dto.fullName?.trim() || null,
            role: assignedRole,
            preferredLocale: dto.preferredLocale ?? 'uz',
            isActive: true,
          },
        });

        if (assignedRole === UserRole.SHOPPER) {
          await tx.shopperProfile.create({
            data: {
              userId: created.id,
              status: 'PENDING',
              isOnline: false,
            },
          });
        }

        return created;
      });
    } else {
      if (!user.isActive) {
        throw new ForbiddenException('Hisobingiz vaqtincha bloklangan');
      }

      const updates: { fullName?: string; preferredLocale?: 'uz' | 'ru' } = {};
      if (dto.fullName?.trim() && !user.fullName) {
        updates.fullName = dto.fullName.trim();
      }
      if (dto.preferredLocale) {
        updates.preferredLocale = dto.preferredLocale;
      }

      if (Object.keys(updates).length > 0) {
        user = await this.prisma.user.update({
          where: { id: user.id },
          data: updates,
        });
      }
    }

    return this.issueAuthTokens(user);
  }

  async refresh(dto: RefreshTokenDto): Promise<AuthResponseDto> {
    const tokenHash = this.hashRefreshToken(dto.refreshToken);

    const existing = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !existing ||
      existing.revokedAt !== null ||
      existing.expiresAt <= new Date()
    ) {
      throw new UnauthorizedException('Refresh token yaroqsiz yoki muddati tugagan');
    }

    if (!existing.user.isActive) {
      throw new ForbiddenException('Hisobingiz faol emas');
    }

    const newRefreshToken = crypto.randomBytes(48).toString('hex');
    const newTokenHash = this.hashRefreshToken(newRefreshToken);
    const expiresAt = new Date(Date.now() + this.getRefreshTtlMs());

    await this.prisma.$transaction(async (tx) => {
      const revoked = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      if (revoked.count !== 1) {
        throw new UnauthorizedException('Refresh token allaqachon ishlatilgan');
      }

      await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          tokenHash: newTokenHash,
          expiresAt,
        },
      });
    });

    const accessToken = await this.jwtService.signAsync({
      sub: existing.user.id,
      phone: existing.user.phone,
      role: existing.user.role,
    });

    return {
      accessToken,
      refreshToken: newRefreshToken,
      user: toUserDto(existing.user),
    };
  }

  async getMe(user: User): Promise<UserDto> {
    return toUserDto(user);
  }

  async updateMe(userId: string, dto: UpdateMeDto): Promise<UserDto> {
    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined
          ? { fullName: dto.fullName.trim() || null }
          : {}),
        ...(dto.preferredLocale !== undefined
          ? { preferredLocale: dto.preferredLocale }
          : {}),
      },
    });
    return toUserDto(updated);
  }
}
