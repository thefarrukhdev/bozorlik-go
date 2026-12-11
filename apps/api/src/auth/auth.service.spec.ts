import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { UserRole } from '@bozorlik/shared';
import * as crypto from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  function createMocks(nodeEnv = 'development') {
    const prisma = {
      otpCode: {
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      user: {
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      shopperProfile: {
        create: jest.fn(),
      },
      refreshToken: {
        create: jest.fn(),
        findUnique: jest.fn(),
        updateMany: jest.fn(),
      },
      $transaction: jest.fn(),
    };

    const redis = {
      incrWithTtl: jest.fn().mockResolvedValue(1),
    };

    const jwtService = {
      signAsync: jest.fn().mockResolvedValue('mock.access.jwt'),
    };

    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'NODE_ENV') return nodeEnv;
        if (key === 'JWT_REFRESH_EXPIRES_IN') return '14d';
        return undefined;
      }),
    };

    const service = new AuthService(
      prisma as unknown as PrismaService,
      redis as unknown as RedisService,
      jwtService as unknown as JwtService,
      configService as unknown as ConfigService,
    );

    return { service, prisma, redis, jwtService };
  }

  it('normalizes phone, stores SHA-256 hashed OTP, and returns devOtp only outside production', async () => {
    const dev = createMocks('development');
    const devRes = await dev.service.requestOtp({ phone: '901112233' });

    expect(devRes.phone).toBe('+998901112233');
    expect(devRes.devOtp).toMatch(/^\d{6}$/);
    expect(dev.prisma.otpCode.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        phone: '+998901112233',
        codeHash: expect.not.stringContaining(devRes.devOtp!),
      }),
    });

    const prod = createMocks('production');
    const prodRes = await prod.service.requestOtp({ phone: '+998901112233' });
    expect(prodRes.devOtp).toBeUndefined();
  });

  it('verifies valid OTP, creates CUSTOMER user, and rotates refresh tokens', async () => {
    const { service, prisma } = createMocks('development');
    const phone = '+998903330099';
    const code = '654321';
    const codeHash = crypto
      .createHash('sha256')
      .update(`${phone}:${code}`)
      .digest('hex');

    prisma.otpCode.findFirst.mockResolvedValue({
      id: 'otp-1',
      phone,
      codeHash,
      attempts: 0,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60000),
    });

    prisma.user.findUnique.mockResolvedValue(null);
    const createdUser = {
      id: 'user-new',
      phone,
      fullName: 'Yangi Mijoz',
      role: UserRole.CUSTOMER,
      preferredLocale: 'uz',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        user: { create: jest.fn().mockResolvedValue(createdUser) },
        shopperProfile: { create: jest.fn() },
      };
      return cb(tx);
    });

    const auth = await service.verifyOtp({
      phone,
      code,
      fullName: 'Yangi Mijoz',
    });

    expect(auth.accessToken).toBe('mock.access.jwt');
    expect(auth.refreshToken).toBeTruthy();
    expect(auth.user.phone).toBe(phone);
    expect(auth.user.role).toBe(UserRole.CUSTOMER);

    // Block self-registration as ADMIN
    prisma.otpCode.findFirst.mockResolvedValue({
      id: 'otp-2',
      phone,
      codeHash,
      attempts: 0,
      consumedAt: null,
      expiresAt: new Date(Date.now() + 60000),
    });
    await expect(
      service.verifyOtp({ phone, code, role: UserRole.ADMIN }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('rotates refresh token and rejects revoked/reused refresh tokens', async () => {
    const { service, prisma } = createMocks();
    const oldToken = 'raw-refresh-token';
    const oldHash = crypto
      .createHash('sha256')
      .update(oldToken)
      .digest('hex');

    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      userId: 'user-1',
      tokenHash: oldHash,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60000),
      user: {
        id: 'user-1',
        phone: '+998903330001',
        fullName: 'Malika',
        role: UserRole.CUSTOMER,
        preferredLocale: 'uz',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });

    prisma.$transaction.mockImplementation(async (cb) => {
      const tx = {
        refreshToken: {
          updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          create: jest.fn().mockResolvedValue({}),
        },
      };
      return cb(tx);
    });

    const refreshed = await service.refresh({ refreshToken: oldToken });
    expect(refreshed.accessToken).toBe('mock.access.jwt');
    expect(refreshed.refreshToken).not.toBe(oldToken);

    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'rt-1',
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60000),
      user: { isActive: true },
    });

    await expect(
      service.refresh({ refreshToken: oldToken }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
