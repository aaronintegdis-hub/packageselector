import { Module } from '@nestjs/common';
import { CompetitorPricesController } from './competitor-prices.controller';

@Module({
  controllers: [CompetitorPricesController],
})
export class CompetitorPricesModule {}
