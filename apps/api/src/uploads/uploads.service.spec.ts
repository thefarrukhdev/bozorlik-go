import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { UploadsService } from './uploads.service';

describe('UploadsService', () => {
  let tmpDir: string;
  let service: UploadsService;
  let jwtService: { verifyAsync: jest.Mock };

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bozorlik-uploads-test-'));
    const config = {
      get: jest.fn((key: string) => {
        if (key === 'UPLOAD_DIR') return tmpDir;
        if (key === 'JWT_SECRET') return 'test-secret-key';
        return undefined;
      }),
    };
    jwtService = {
      verifyAsync: jest.fn().mockResolvedValue({ sub: 'user-1', role: 'ADMIN' }),
    };
    service = new UploadsService(
      config as unknown as ConfigService,
      jwtService as unknown as JwtService,
    );
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('saves valid PNG to public products bucket without signed token', async () => {
    const pngBuffer = Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      Buffer.alloc(32),
    ]);

    const res = await service.saveImage('products', {
      originalname: 'apple.png',
      mimetype: 'image/png',
      size: pngBuffer.length,
      buffer: pngBuffer,
    } as Express.Multer.File);

    expect(res.url).toMatch(/^\/api\/uploads\/public\/products\/.+\.png$/);
    expect(fs.existsSync(path.join(tmpDir, 'products', res.filename))).toBe(
      true,
    );
  });

  it('saves valid JPEG to private receipts bucket with verifiable HMAC token', async () => {
    const jpgBuffer = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(32),
    ]);

    const res = await service.saveImage('receipts', {
      originalname: 'receipt.jpg',
      mimetype: 'image/jpeg',
      size: jpgBuffer.length,
      buffer: jpgBuffer,
    } as Express.Multer.File);

    expect(res.url).toMatch(
      /^\/api\/uploads\/private\/receipts\/.+\.jpg\?token=/,
    );

    const token = new URL(`http://localhost${res.url}`).searchParams.get(
      'token',
    )!;
    await expect(
      service.authorizePrivateAccess('receipts', res.filename, token),
    ).resolves.toBeUndefined();

    await expect(
      service.authorizePrivateAccess('receipts', res.filename, '0.badtoken'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('authorizes private file via Bearer JWT when HMAC token is omitted', async () => {
    await expect(
      service.authorizePrivateAccess(
        'documents',
        'passport.png',
        undefined,
        'Bearer valid.jwt.token',
      ),
    ).resolves.toBeUndefined();
    expect(jwtService.verifyAsync).toHaveBeenCalledWith('valid.jwt.token');
  });

  it('rejects path traversal attempts and invalid magic bytes', async () => {
    expect(() => service.sanitizeFilename('../secret.png')).toThrow(
      BadRequestException,
    );
    expect(() => service.sanitizeFilename('sub/file.png')).toThrow(
      BadRequestException,
    );

    const fakePng = Buffer.from('not-actually-a-png-file-content');
    await expect(
      service.saveImage('products', {
        originalname: 'evil.png',
        mimetype: 'image/png',
        size: fakePng.length,
        buffer: fakePng,
      } as Express.Multer.File),
    ).rejects.toThrow(BadRequestException);
  });
});
