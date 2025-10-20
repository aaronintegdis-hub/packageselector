import { Body, Controller, Get, Param, Patch, UseGuards, Version } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PackagesService } from './packages.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

@ApiTags('packages')
@Controller({ path: 'packages' })
export class PackagesController {
  constructor(private readonly packagesService: PackagesService) {}

  @Get()
  @Version('1')
  @ApiOperation({ summary: 'List available package styles, tiers, components and options' })
  list() {
    return this.packagesService.listPackages();
  }

  @Patch(':style/:tier/components/:componentKey')
  @UseGuards(JwtAuthGuard)
  @Version('1')
  @ApiOperation({ summary: 'Admin: update component price' })
  updateComponentPrice(
    @Param('style') style: string,
    @Param('tier') tier: string,
    @Param('componentKey') componentKey: string,
    @Body('price') price: number,
  ) {
    const parsed = typeof price === 'string' ? parseFloat(price) : price;
    return this.packagesService.updateComponentPrice(style, tier, componentKey, parsed);
  }
}
