import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  CategoryDto,
  PricingConfigDto,
  StoreBranchDto,
  StoreProductDto,
} from '@bozorlik/shared';
import { BranchCatalogQueryDto, ListBranchesQueryDto } from './dto/stores.dto';
import { StoresService } from './stores.service';

@ApiTags('Stores')
@Controller('stores')
export class StoresController {
  constructor(private readonly storesService: StoresService) {}

  @Get('branches')
  @ApiOperation({
    summary: 'Faol do‘kon filiallari (koordinata bo‘yicha masofa va yetkazish narxi bilan)',
  })
  listBranches(
    @Query() query: ListBranchesQueryDto,
  ): Promise<StoreBranchDto[]> {
    return this.storesService.listBranches(query);
  }

  @Get('branches/:branchId')
  @ApiOperation({ summary: 'Bitta filial ma’lumotlari' })
  getBranch(
    @Param('branchId') branchId: string,
    @Query('lat') lat?: string,
    @Query('lng') lng?: string,
  ): Promise<StoreBranchDto> {
    const parsedLat = lat !== undefined ? Number(lat) : undefined;
    const parsedLng = lng !== undefined ? Number(lng) : undefined;
    return this.storesService.getBranch(branchId, parsedLat, parsedLng);
  }

  @Get('categories')
  @ApiOperation({ summary: 'Mahsulot kategoriyalari ro‘yxati' })
  listCategories(): Promise<CategoryDto[]> {
    return this.storesService.listCategories();
  }

  @Get('branches/:branchId/catalog')
  @ApiOperation({ summary: 'Filial katalogi (kategoriya va qidiruv filtri bilan)' })
  getBranchCatalog(
    @Param('branchId') branchId: string,
    @Query() query: BranchCatalogQueryDto,
  ): Promise<StoreProductDto[]> {
    return this.storesService.getBranchCatalog(branchId, query);
  }

  @Get('pricing')
  @ApiOperation({ summary: 'Amaldagi yetkazib berish va xizmat haqi tariflari' })
  getPricing(): Promise<PricingConfigDto> {
    return this.storesService.getPricing();
  }
}
