import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import {
  AdminDashboardStatsDto,
  AdminProductDto,
  CategoryDto,
  LedgerTransactionDto,
  OrderDetailDto,
  OrderSummaryDto,
  PricingConfigDto,
  ShopperProfileDto,
  StoreBranchDto,
  StoreChainDto,
  UserRole,
} from '@bozorlik/shared';
import { memoryStorage } from 'multer';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { AdminService } from './admin.service';
import {
  AdminLedgerQueryDto,
  AdminOrdersQueryDto,
  AdminOverrideOrderStatusDto,
  AdminProductsQueryDto,
  AdminShoppersQueryDto,
  AssignOrderShopperDto,
  CreateCategoryDto,
  CreateProductDto,
  CreateStoreBranchDto,
  CreateStoreChainDto,
  ImportCatalogCsvDto,
  UpdateCategoryDto,
  UpdatePricingConfigDto,
  UpdateProductDto,
  UpdateStoreBranchDto,
  UpdateStoreChainDto,
  VerifyShopperDto,
} from './dto/admin.dto';

@ApiTags('Admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.OPERATOR)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('dashboard')
  @ApiOperation({ summary: 'Admin & dispetcher KPI statistikasi' })
  getDashboard(): Promise<AdminDashboardStatsDto> {
    return this.adminService.getDashboardStats();
  }

  @Get('orders')
  @ApiOperation({ summary: 'Barcha buyurtmalar ro‘yxati (filtrlar bilan)' })
  listOrders(@Query() query: AdminOrdersQueryDto): Promise<OrderSummaryDto[]> {
    return this.adminService.listOrders(query);
  }

  @Get('orders/:id')
  @ApiOperation({ summary: 'Buyurtma to‘liq tafsiloti' })
  getOrderDetail(@Param('id') id: string): Promise<OrderDetailDto> {
    return this.adminService.getOrderDetail(id);
  }

  @Post('orders/:id/assign')
  @ApiOperation({ summary: 'Buyurtmaga qo‘lda shopper biriktirish' })
  assignOrder(
    @Param('id') id: string,
    @Body() dto: AssignOrderShopperDto,
  ): Promise<OrderDetailDto> {
    return this.adminService.assignOrder(id, dto);
  }

  @Post('orders/:id/status')
  @ApiOperation({ summary: 'Buyurtma holatini boshqarish / nizo yechish' })
  overrideStatus(
    @Param('id') id: string,
    @Body() dto: AdminOverrideOrderStatusDto,
  ): Promise<OrderDetailDto> {
    return this.adminService.overrideOrderStatus(id, dto);
  }

  @Get('shoppers')
  @ApiOperation({ summary: 'Barcha shopperlar ro‘yxati' })
  listShoppers(
    @Query() query: AdminShoppersQueryDto,
  ): Promise<ShopperProfileDto[]> {
    return this.adminService.listShoppers(query);
  }

  @Post('shoppers/:id/verify')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Shopperni tasdiqlash, rad etish yoki bloklash' })
  verifyShopper(
    @Param('id') id: string,
    @Body() dto: VerifyShopperDto,
  ): Promise<ShopperProfileDto> {
    return this.adminService.verifyShopper(id, dto);
  }

  @Get('stores')
  @ApiOperation({ summary: 'Do‘kon tarmoqlari va filiallar ro‘yxati' })
  listStores(): Promise<
    Array<StoreChainDto & { isActive: boolean; branches: StoreBranchDto[] }>
  > {
    return this.adminService.listStores();
  }

  @Post('stores/chains')
  @ApiOperation({ summary: 'Yangi do‘kon tarmog‘i yaratish' })
  createChain(@Body() dto: CreateStoreChainDto) {
    return this.adminService.createChain(dto);
  }

  @Patch('stores/chains/:id')
  @ApiOperation({ summary: 'Do‘kon tarmog‘ini tahrirlash' })
  updateChain(@Param('id') id: string, @Body() dto: UpdateStoreChainDto) {
    return this.adminService.updateChain(id, dto);
  }

  @Post('stores/branches')
  @ApiOperation({ summary: 'Yangi filial yaratish' })
  createBranch(@Body() dto: CreateStoreBranchDto): Promise<StoreBranchDto> {
    return this.adminService.createBranch(dto);
  }

  @Patch('stores/branches/:id')
  @ApiOperation({ summary: 'Filialni tahrirlash' })
  updateBranch(
    @Param('id') id: string,
    @Body() dto: UpdateStoreBranchDto,
  ): Promise<StoreBranchDto> {
    return this.adminService.updateBranch(id, dto);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Kategoriyalar ro‘yxati' })
  listCategories(): Promise<CategoryDto[]> {
    return this.adminService.listCategories();
  }

  @Post('categories')
  @ApiOperation({ summary: 'Yangi kategoriya yaratish' })
  createCategory(@Body() dto: CreateCategoryDto): Promise<CategoryDto> {
    return this.adminService.createCategory(dto);
  }

  @Patch('categories/:id')
  @ApiOperation({ summary: 'Kategoriyani tahrirlash' })
  updateCategory(
    @Param('id') id: string,
    @Body() dto: UpdateCategoryDto,
  ): Promise<CategoryDto> {
    return this.adminService.updateCategory(id, dto);
  }

  @Delete('categories/:id')
  @ApiOperation({ summary: 'Kategoriyani o‘chirish' })
  deleteCategory(@Param('id') id: string): Promise<{ ok: true }> {
    return this.adminService.deleteCategory(id);
  }

  @Get('products')
  @ApiOperation({ summary: 'Katalog mahsulotlari (filial narxlari bilan)' })
  listProducts(
    @Query() query: AdminProductsQueryDto,
  ): Promise<AdminProductDto[]> {
    return this.adminService.listProducts(query);
  }

  @Post('products')
  @ApiOperation({ summary: 'Yangi mahsulot qo‘shish' })
  createProduct(@Body() dto: CreateProductDto): Promise<AdminProductDto> {
    return this.adminService.createProduct(dto);
  }

  @Patch('products/:id')
  @ApiOperation({ summary: 'Mahsulot va filial narxlarini tahrirlash' })
  updateProduct(
    @Param('id') id: string,
    @Body() dto: UpdateProductDto,
  ): Promise<AdminProductDto> {
    return this.adminService.updateProduct(id, dto);
  }

  @Delete('products/:id')
  @ApiOperation({ summary: 'Mahsulotni nofaol qilish' })
  deleteProduct(@Param('id') id: string): Promise<{ ok: true }> {
    return this.adminService.deleteProduct(id);
  }

  @Post('catalog/import-csv')
  @ApiConsumes('multipart/form-data', 'application/json')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 5 * 1024 * 1024 },
    }),
  )
  @ApiOperation({
    summary:
      'CSV orqali mahsulotlarni ommaviy import qilish (nameUz,nameRu,categorySlug,unit,price,sku)',
  })
  importCatalogCsv(
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: ImportCatalogCsvDto,
  ) {
    const csvContent = file
      ? file.buffer.toString('utf-8')
      : dto.csv;

    if (!csvContent?.trim()) {
      throw new BadRequestException(
        'CSV fayl (file) yoki csv matni yuborilishi shart',
      );
    }

    return this.adminService.importCatalogCsv(csvContent, dto);
  }

  @Get('pricing')
  @ApiOperation({ summary: 'Amaldagi tarif va komissiya sozlamalari' })
  getPricing(): Promise<PricingConfigDto> {
    return this.adminService.getPricing();
  }

  @Patch('pricing')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Tarif va komissiya sozlamalarini yangilash' })
  updatePricing(
    @Body() dto: UpdatePricingConfigDto,
  ): Promise<PricingConfigDto> {
    return this.adminService.updatePricing(dto);
  }

  @Get('ledger')
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: 'Moliyaviy tranzaksiyalar jurnali' })
  listLedger(
    @Query() query: AdminLedgerQueryDto,
  ): Promise<LedgerTransactionDto[]> {
    return this.adminService.listLedger(query);
  }
}
