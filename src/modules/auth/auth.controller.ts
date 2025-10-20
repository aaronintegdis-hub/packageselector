import { Controller, Get, Query, Version } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ApiOperation, ApiTags } from '@nestjs/swagger';

@ApiTags('auth')
@Controller({ path: 'auth' })
export class AuthController {
  constructor(private readonly jwt: JwtService) {}

  @Get('test-token')
  @Version('1')
  @ApiOperation({ summary: 'Issue a dev JWT for testing (replace with NextAuth in production)' })
  issueToken(@Query('email') email = 'admin@example.com') {
    const token = this.jwt.sign({ sub: 'dev', email, roles: ['admin'] });
    return { token };
  }
}
