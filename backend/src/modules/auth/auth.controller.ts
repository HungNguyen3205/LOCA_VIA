import { Body, Controller, Get, HttpCode, Post, Res, UnauthorizedException } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import type { AuthUser } from '@locavia/shared';
import { AUTH_COOKIE } from '../../common/auth.guard';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Public } from '../../common/public.decorator';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.dto';
import { AuthService } from './auth.service';
import { JWT_TTL_SECONDS } from './jwt-config';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
  ) {}

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('register')
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response): Promise<{ user: AuthUser; token: string }> {
    const r = await this.auth.register(dto);
    setCookie(res, r.token);
    return r;
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response): Promise<{ user: AuthUser; token: string }> {
    const r = await this.auth.login(dto);
    setCookie(res, r.token);
    return r;
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(AUTH_COOKIE, { path: '/' });
  }

  /** Người đang đăng nhập; 401 nếu chưa đăng nhập hoặc tài khoản bị khoá */
  @Get('me')
  async me(@CurrentUser() u: RequestUser): Promise<AuthUser> {
    const row = await this.users.findById(u.id);
    if (!row || row.status === 'LOCKED') throw new UnauthorizedException('LOGIN_REQUIRED');
    return this.users.toAuthUser(row);
  }
}

function setCookie(res: Response, token: string) {
  res.cookie(AUTH_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax', // không gửi cookie kèm POST từ trang khác (giảm CSRF)
    secure: process.env.NODE_ENV === 'production',
    maxAge: JWT_TTL_SECONDS * 1000,
    path: '/',
  });
}
