import { Body, Controller, Get, HttpCode, Post, UseGuards } from '@nestjs/common';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';
import { credentialsSchema, refreshSchema, type Credentials, type RefreshInput } from './auth.schema.js';
import { CurrentUser } from './current-user.decorator.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('register')
  register(@Body({ schema: credentialsSchema }) body: Credentials) {
    return this.auth.register(body);
  }

  @Post('login')
  @HttpCode(200)
  login(@Body({ schema: credentialsSchema }) body: Credentials) {
    return this.auth.login(body);
  }

  @Post('refresh')
  @HttpCode(200)
  refresh(@Body({ schema: refreshSchema }) body: RefreshInput) {
    return this.auth.refresh(body.refreshToken);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@CurrentUser() userId: number) {
    return this.auth.me(userId);
  }

  @Post('logout')
  @HttpCode(204)
  logout(@Body({ schema: refreshSchema }) body: RefreshInput) {
    return this.auth.logout(body.refreshToken);
  }
}
