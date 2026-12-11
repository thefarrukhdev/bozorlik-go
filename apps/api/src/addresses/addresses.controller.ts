import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AddressDto } from '@bozorlik/shared';
import { User } from '@prisma/client';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { AddressesService } from './addresses.service';
import { CreateAddressDto, UpdateAddressDto } from './dto/address.dto';

@ApiTags('Addresses')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('addresses')
export class AddressesController {
  constructor(private readonly addressesService: AddressesService) {}

  @Get()
  @ApiOperation({ summary: 'Mijozning saqlangan manzillari ro‘yxati' })
  list(@CurrentUser() user: User): Promise<AddressDto[]> {
    return this.addressesService.list(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Yangi yetkazish manzilini qo‘shish' })
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateAddressDto,
  ): Promise<AddressDto> {
    return this.addressesService.create(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Manzilni tahrirlash' })
  update(
    @CurrentUser() user: User,
    @Param('id') id: string,
    @Body() dto: UpdateAddressDto,
  ): Promise<AddressDto> {
    return this.addressesService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Manzilni o‘chirish' })
  remove(
    @CurrentUser() user: User,
    @Param('id') id: string,
  ): Promise<{ ok: true }> {
    return this.addressesService.remove(user.id, id);
  }
}
