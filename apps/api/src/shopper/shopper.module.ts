import { Module } from '@nestjs/common';
import { ShopperController } from './shopper.controller';
import { ShopperService } from './shopper.service';

@Module({
  controllers: [ShopperController],
  providers: [ShopperService],
  exports: [ShopperService],
})
export class ShopperModule {}
