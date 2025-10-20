import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { AuthModule } from './modules/auth/auth.module';
import { PackagesModule } from './modules/packages/packages.module';
import { QuotingModule } from './modules/quoting/quoting.module';
import { QuotesModule } from './modules/quotes/quotes.module';
import { CompetitorPricesModule } from './modules/competitor-prices/competitor-prices.module';
import { UploadsModule } from './modules/uploads/uploads.module';
import { PrismaModule } from './prisma/prisma.module';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { TasksQueueService } from './queues/tasks-queue.service';

@Module({
  imports: [AuthModule, PackagesModule, QuotingModule, QuotesModule, CompetitorPricesModule, UploadsModule, PrismaModule],
  controllers: [],
  providers: [
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    TasksQueueService,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(LoggerMiddleware).forRoutes('*');
  }
}
