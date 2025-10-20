import { Module } from '@nestjs/common';
import { QuotesController } from './quotes.controller';
import { QuotingModule } from '../quoting/quoting.module';

@Module({
  imports: [QuotingModule],
  controllers: [QuotesController],
})
export class QuotesModule {}
