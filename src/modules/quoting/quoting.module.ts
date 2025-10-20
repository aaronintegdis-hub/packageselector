import { Module } from '@nestjs/common';
import { QuotingService } from './quoting.service';
import { QuotingController } from './quoting.controller';

@Module({
  providers: [QuotingService],
  controllers: [QuotingController],
  exports: [QuotingService],
})
export class QuotingModule {}
