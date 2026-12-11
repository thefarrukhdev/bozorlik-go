import {
  BadRequestException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { JwtPayload } from '../auth/strategies/jwt.strategy';

export const PUBLIC_BUCKETS = ['products'] as const;
export const PRIVATE_BUCKETS = ['receipts', 'documents', 'chat'] as const;
export const ALL_UPLOAD_BUCKETS = [...PUBLIC_BUCKETS, ...PRIVATE_BUCKETS] as const;

export type UploadBucket = (typeof ALL_UPLOAD_BUCKETS)[number];
export type PrivateBucket = (typeof PRIVATE_BUCKETS)[number];

const ALLOWED_MIME_TO_EXT: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/webp': 'webp',
};

const EXT_TO_CONTENT_TYPE: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024;
const DEFAULT_SIGNED_URL_TTL_SEC = 7 * 24 * 60 * 60;

@Injectable()
export class UploadsService {
  private readonly uploadRoot: string;
  private readonly signingSecret: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    const rawDir = this.configService.get<string>('UPLOAD_DIR') ?? './uploads';
    this.uploadRoot = path.resolve(process.cwd(), rawDir);
    this.signingSecret =
      this.configService.get<string>('JWT_SECRET') ??
      'bozorlik_dev_jwt_secret_change_in_prod_94a71c3b';
  }

  validateBucket(bucket: string): UploadBucket {
    if (!(ALL_UPLOAD_BUCKETS as readonly string[]).includes(bucket)) {
      throw new BadRequestException(
        `Noto‘g‘ri bucket: "${bucket}". Ruxsat etilgan: ${ALL_UPLOAD_BUCKETS.join(', ')}`,
      );
    }
    return bucket as UploadBucket;
  }

  validatePrivateBucket(bucket: string): PrivateBucket {
    if (!(PRIVATE_BUCKETS as readonly string[]).includes(bucket)) {
      throw new BadRequestException(
        `Noto‘g‘ri private bucket: "${bucket}". Ruxsat etilgan: ${PRIVATE_BUCKETS.join(', ')}`,
      );
    }
    return bucket as PrivateBucket;
  }

  sanitizeFilename(filename: string): string {
    if (
      !filename ||
      filename.includes('/') ||
      filename.includes('\\') ||
      filename.includes('..') ||
      path.basename(filename) !== filename
    ) {
      throw new BadRequestException('Noto‘g‘ri fayl nomi');
    }

    if (!/^[a-zA-Z0-9._-]+$/.test(filename)) {
      throw new BadRequestException('Fayl nomida ruxsat etilmagan belgilar bor');
    }

    return filename;
  }

  resolveSafeFilePath(bucket: UploadBucket, filename: string): string {
    const safeName = this.sanitizeFilename(filename);
    const bucketDir = path.resolve(this.uploadRoot, bucket);
    const fullPath = path.resolve(bucketDir, safeName);

    if (!fullPath.startsWith(`${bucketDir}${path.sep}`)) {
      throw new BadRequestException('Fayl yo‘li xavfsizlik tekshiruvidan o‘tmadi');
    }

    return fullPath;
  }

  hasValidImageMagicBytes(buffer: Buffer, mimeType: string): boolean {
    if (buffer.length < 12) return false;

    if (mimeType === 'image/png') {
      return (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47
      );
    }

    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
      return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }

    if (mimeType === 'image/webp') {
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }

    return false;
  }

  generateSignedToken(
    bucket: PrivateBucket,
    filename: string,
    ttlSec = DEFAULT_SIGNED_URL_TTL_SEC,
  ): string {
    const exp = Math.floor(Date.now() / 1000) + ttlSec;
    const payload = `${bucket}:${filename}:${exp}`;
    const sig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(payload)
      .digest('hex');
    return `${exp}.${sig}`;
  }

  verifySignedToken(
    bucket: PrivateBucket,
    filename: string,
    token: string,
  ): boolean {
    const parts = token.split('.');
    if (parts.length !== 2) return false;

    const [expStr, sigHex] = parts;
    const exp = Number(expStr);
    if (!Number.isFinite(exp) || exp < Math.floor(Date.now() / 1000)) {
      return false;
    }

    const expectedSigHex = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${bucket}:${filename}:${exp}`)
      .digest('hex');

    try {
      const expectedBuf = Buffer.from(expectedSigHex, 'hex');
      const actualBuf = Buffer.from(sigHex, 'hex');
      return (
        expectedBuf.length === actualBuf.length &&
        crypto.timingSafeEqual(expectedBuf, actualBuf)
      );
    } catch {
      return false;
    }
  }

  async saveImage(
    bucketInput: string,
    file: Express.Multer.File | undefined,
  ): Promise<{
    url: string;
    filename: string;
    bucket: UploadBucket;
    size: number;
    mimeType: string;
  }> {
    if (!file) {
      throw new BadRequestException('Fayl yuborilmadi');
    }

    const bucket = this.validateBucket(bucketInput);

    if (file.size > MAX_UPLOAD_SIZE_BYTES) {
      throw new BadRequestException('Fayl hajmi 5MB dan oshmasligi kerak');
    }

    const ext = ALLOWED_MIME_TO_EXT[file.mimetype];
    if (!ext) {
      throw new BadRequestException(
        'Faqat PNG, JPG, JPEG yoki WEBP rasm fayllari qabul qilinadi',
      );
    }

    if (!this.hasValidImageMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException(
        'Fayl tarkibi ko‘rsatilgan rasm formatiga mos emas',
      );
    }

    const filename = `${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const targetPath = this.resolveSafeFilePath(bucket, filename);

    await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.promises.writeFile(targetPath, file.buffer);

    if ((PUBLIC_BUCKETS as readonly string[]).includes(bucket)) {
      return {
        url: `/api/uploads/public/${bucket}/${filename}`,
        filename,
        bucket,
        size: file.size,
        mimeType: file.mimetype,
      };
    }

    const privateBucket = bucket as PrivateBucket;
    const token = this.generateSignedToken(privateBucket, filename);
    return {
      url: `/api/uploads/private/${privateBucket}/${filename}?token=${token}`,
      filename,
      bucket,
      size: file.size,
      mimeType: file.mimetype,
    };
  }

  async authorizePrivateAccess(
    bucket: PrivateBucket,
    filename: string,
    token?: string,
    authHeader?: string,
  ): Promise<void> {
    if (token && this.verifySignedToken(bucket, filename, token)) {
      return;
    }

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const jwt = authHeader.slice(7).trim();
      try {
        await this.jwtService.verifyAsync<JwtPayload>(jwt);
        return;
      } catch {
        // fall through to unauthorized
      }
    }

    throw new UnauthorizedException(
      'Faylga kirish uchun yaroqli token yoki Bearer autentifikatsiya talab qilinadi',
    );
  }

  async readFileForServing(
    bucket: UploadBucket,
    filename: string,
  ): Promise<{ buffer: Buffer; contentType: string }> {
    const filePath = this.resolveSafeFilePath(bucket, filename);

    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Fayl topilmadi');
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType = EXT_TO_CONTENT_TYPE[ext] ?? 'application/octet-stream';
    const buffer = await fs.promises.readFile(filePath);

    return { buffer, contentType };
  }
}
