import { Body, Controller, Post, Version } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { sharedPackageData } from '../../domain/data/shared-package-data';
import { QuoteInput } from '../../domain/types';
import { QuotingService } from './quoting.service';

@ApiTags('quoting')
@Controller({ path: 'quotes' })
export class QuotingController {
  constructor(private readonly quotingService: QuotingService) {}

  @Post('calculate')
  @Version('1')
  @ApiOperation({ summary: 'Calculate a quote based on inputs and current package pricing' })
  calculate(@Body() body: QuoteInput) {
    // Validation defaults (would usually use DTOs + class-validator)
    const input: QuoteInput = {
      style: body.style,
      tier: body.tier,
      interiorDoors: body.interiorDoors ?? 0,
      exteriorDoors: body.exteriorDoors ?? 0,
      sqFt: body.sqFt ?? 0,
      windows: body.windows ?? 0,
      mainLivingSqFt: body.mainLivingSqFt,
      includeInstallation: !!body.includeInstallation,
      wasteFactorPct: body.wasteFactorPct ?? 10,
      salesTaxPct: body.salesTaxPct ?? 9.75,
    };
    const result = this.quotingService.calculateQuote(sharedPackageData, input);
    return { input, result };
  }
}
