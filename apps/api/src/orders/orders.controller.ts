import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  OrderDetailDto,
  OrderMessageDto,
  OrderSummaryDto,
  UserRole,
} from '@bozorlik/shared';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import {
  CancelOrderDto,
  CreateOrderDto,
  CreateOrderMessageDto,
  MyOrdersQueryDto,
  RateOrderDto,
  SubstitutionDecisionDto,
} from './dto/orders.dto';
import { OrdersService } from './orders.service';

@ApiTags('Orders')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Yangi bozorlik buyurtmasi yaratish' })
  createOrder(
    @CurrentUser() user: User,
    @Body() dto: CreateOrderDto,
  ): Promise<OrderDetailDto> {
    return this.ordersService.createOrder(user, dto);
  }

  @Get('my')
  @ApiOperation({ summary: 'Mijozning barcha buyurtmalari' })
  listMyOrders(
    @CurrentUser() user: User,
    @Query() query: MyOrdersQueryDto,
  ): Promise<OrderSummaryDto[]> {
    return this.ordersService.listMyOrders(user.id, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Buyurtma tafsilotlari' })
  getOrderDetail(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<OrderDetailDto> {
    return this.ordersService.getOrderDetail(user, id);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: 'Buyurtmani bekor qilish' })
  cancelOrder(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: CancelOrderDto,
  ): Promise<OrderDetailDto> {
    return this.ordersService.cancelOrder(user, id, dto);
  }

  @Post(':id/items/:itemId/substitution-decision')
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Almashtirish taklifini tasdiqlash yoki rad etish' })
  decideSubstitution(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Body() dto: SubstitutionDecisionDto,
  ): Promise<OrderDetailDto> {
    return this.ordersService.decideSubstitution(user, id, itemId, dto);
  }

  @Post(':id/rate')
  @Roles(UserRole.CUSTOMER)
  @ApiOperation({ summary: 'Topshirilgan buyurtmani va shopperni baholash' })
  rateOrder(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: RateOrderDto,
  ): Promise<OrderDetailDto> {
    return this.ordersService.rateOrder(user, id, dto);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: 'Buyurtma chat xabarlari' })
  listMessages(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<OrderMessageDto[]> {
    return this.ordersService.listMessages(user, id);
  }

  @Post(':id/messages')
  @ApiOperation({ summary: 'Buyurtma chatiga xabar yuborish' })
  sendMessage(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: CreateOrderMessageDto,
  ): Promise<OrderMessageDto> {
    return this.ordersService.sendMessage(user, id, dto);
  }
}
