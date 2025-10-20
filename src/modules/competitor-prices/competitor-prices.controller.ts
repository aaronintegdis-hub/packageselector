import { Controller, Get, Post, Version } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('competitor-prices')
@Controller({ path: 'competitor-prices' })
export class CompetitorPricesController {
  @Get('status')
  @Version('1')
  @ApiOperation({ summary: 'Placeholder: current status of competitor prices sync' })
  status() {
    return { lastSync: null, queuedJobs: 0 };
  }

  @Post('fetch')
  @Version('1')
  @ApiOperation({ summary: 'Placeholder: enqueue competitor fetch job' })
  fetch() {
    return { enqueued: true };
  }
}
