import {
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Response } from 'express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { MAX_UPLOAD_SIZE_BYTES, UploadsService } from './uploads.service';

@ApiTags('Uploads')
@Controller('uploads')
export class UploadsController {
  constructor(private readonly uploadsService: UploadsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiConsumes('multipart/form-data')
  @ApiQuery({
    name: 'bucket',
    enum: ['products', 'receipts', 'documents', 'chat'],
    required: true,
  })
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_UPLOAD_SIZE_BYTES },
    }),
  )
  @ApiOperation({
    summary: 'Rasm yuklash (max 5MB: png, jpg, jpeg, webp)',
  })
  uploadFile(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Query('bucket') queryBucket?: string,
  ) {
    return this.uploadsService.saveImage(queryBucket ?? '', file);
  }

  @Get('public/products/:filename')
  @ApiOperation({ summary: 'Ochiq mahsulot rasmini olish' })
  async getPublicProductImage(
    @Param('filename') filename: string,
    @Res() res: Response,
  ): Promise<void> {
    const { buffer, contentType } = await this.uploadsService.readFileForServing(
      'products',
      filename,
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  }

  @Get('private/:bucket/:filename')
  @ApiOperation({
    summary: 'Himoyalangan faylni olish (HMAC ?token= yoki Bearer JWT orqali)',
  })
  async getPrivateFile(
    @Param('bucket') bucketParam: string,
    @Param('filename') filename: string,
    @Query('token') token: string | undefined,
    @Headers('authorization') authHeader: string | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const bucket = this.uploadsService.validatePrivateBucket(bucketParam);
    const safeFilename = this.uploadsService.sanitizeFilename(filename);

    await this.uploadsService.authorizePrivateAccess(
      bucket,
      safeFilename,
      token,
      authHeader,
    );

    const { buffer, contentType } = await this.uploadsService.readFileForServing(
      bucket,
      safeFilename,
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(buffer);
  }
}
