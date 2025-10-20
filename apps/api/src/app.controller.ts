import { Controller, Get } from '@nestjs/common';
import { constants } from '@acme/shared';

@Controller()
export class AppController {
  @Get()
  getRoot(): { message: string } {
    return { message: `Welcome to ${constants.appName} API` };
  }
}
