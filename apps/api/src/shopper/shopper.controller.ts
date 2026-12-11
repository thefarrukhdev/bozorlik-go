import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  OrderDetailDto,
  OrderSummaryDto,
  ShopperEarningsDto,
  ShopperProfileDto,
  UserRole,
} from '@bozorlik/shared';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  CheckoutOrderDto,
  DeliverOrderDto,
  PickOrderItemDto,
  ShopperOnboardingDto,
  UpdateAvailabilityDto,
  UpdateShopperOrderStatusDto,
} from './dto/shopper.dto';
import { ShopperService } from './shopper.service';

@ApiTags('Shopper')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SHOPPER)
@Controller('shopper')
export class ShopperController {
  constructor(private readonly shopperService: ShopperService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Shopper profili va tasdiqlash holati' })
  getProfile(@CurrentUser() user: User): Promise<ShopperProfileDto> {
    return this.shopperService.getProfile(user);
  }

  @Post('onboarding')
  @ApiOperation({ summary: 'Shopper hujjatlari va transport ma’lumotlarini yuborish' })
  onboarding(
    @CurrentUser() user: User,
    @Body() dto: ShopperOnboardingDto,
  ): Promise<ShopperProfileDto> {
    return this.shopperService.onboarding(user, dto);
  }

  @Patch('availability')
  @ApiOperation({ summary: 'Online / Offline smena holatini o‘zgartirish' })
  setAvailability(
    @CurrentUser() user: User,
    @Body() dto: UpdateAvailabilityDto,
  ): Promise<ShopperProfileDto> {
    return this.shopperService.setAvailability(user, dto);
  }

  @Get('orders/available')
  @ApiOperation({ summary: 'Qabul qilish uchun ochiq buyurtmalar lentasi' })
  listAvailableOrders(@CurrentUser() user: User): Promise<OrderSummaryDto[]> {
    return this.shopperService.listAvailableOrders(user);
  }

  @Get('orders/active')
  @ApiOperation({ summary: 'Shopperning faol buyurtmalari' })
  listActiveOrders(@CurrentUser() user: User): Promise<OrderDetailDto[]> {
    return this.shopperService.listActiveOrders(user);
  }

  @Get('orders/history')
  @ApiOperation({ summary: 'Shopper bajargan buyurtmalar tarixi' })
  listHistoryOrders(@CurrentUser() user: User): Promise<OrderSummaryDto[]> {
    return this.shopperService.listHistoryOrders(user);
  }

  @Post('orders/:id/claim')
  @ApiOperation({ summary: 'Buyurtmani atomik qabul qilish (first-claim wins)' })
  claimOrder(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<OrderDetailDto> {
    return this.shopperService.claimOrder(user, id);
  }

  @Post('orders/:id/status')
  @ApiOperation({ summary: 'Buyurtma holatini yangilash (AT_STORE, PICKING, ON_THE_WAY)' })
  updateOrderStatus(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateShopperOrderStatusDto,
  ): Promise<OrderDetailDto> {
    return this.shopperService.updateOrderStatus(user, id, dto);
  }

  @Post('orders/:id/items/:itemId/pick')
  @ApiOperation({ summary: 'Mahsulotni yig‘ilgan/almashtirish/topilmadi deb belgilash' })
  pickOrderItem(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: PickOrderItemDto,
  ): Promise<OrderDetailDto> {
    return this.shopperService.pickOrderItem(user, id, itemId, dto);
  }

  @Post('orders/:id/checkout')
  @ApiOperation({ summary: 'Kassa chekini yuklash va yakuniy summani hisoblash' })
  checkoutOrder(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: CheckoutOrderDto,
  ): Promise<OrderDetailDto> {
    return this.shopperService.checkoutOrder(user, id, dto);
  }

  @Post('orders/:id/deliver')
  @ApiOperation({ summary: '4 xonali PIN-kod bilan buyurtmani topshirish' })
  deliverOrder(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: DeliverOrderDto,
  ): Promise<OrderDetailDto> {
    return this.shopperService.deliverOrder(user, id, dto);
  }

  @Get('earnings')
  @ApiOperation({ summary: 'Shopper daromadlari va moliya jurnali' })
  getEarnings(@CurrentUser() user: User): Promise<ShopperEarningsDto> {
    return this.shopperService.getEarnings(user);
  }
}
