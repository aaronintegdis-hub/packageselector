import { Body, Controller, Post, Version } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { QuotingService } from '../quoting/quoting.service';
import { sharedPackageData } from '../../domain/data/shared-package-data';
import { QuoteInput } from '../../domain/types';

@ApiTags('quotes')
@Controller({ path: 'quotes' })
export class QuotesController {
  constructor(private readonly quoting: QuotingService) {}

  @Post()
  @Version('1')
  @ApiOperation({ summary: 'Create a quote (calculate + return). Persistence TBD.' })
  create(@Body() body: QuoteInput) {
    const result = this.quoting.calculateQuote(sharedPackageData, {
      ...body,
      includeInstallation: !!body.includeInstallation,
      wasteFactorPct: body.wasteFactorPct ?? 10,
      salesTaxPct: body.salesTaxPct ?? 9.75,
    });
    return { id: Date.now(), input: body, result };
  }
}
