import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { UsersModule } from '../users/users.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JWT_TTL_SECONDS, jwtSecret } from './jwt-config';

/** Đăng ký/đăng nhập email-mật khẩu, JWT, đăng xuất (FR-01). JwtModule global để AuthGuard (APP_GUARD) dùng. */
@Module({
  imports: [
    UsersModule,
    JwtModule.registerAsync({ global: true, useFactory: () => ({ secret: jwtSecret(), signOptions: { expiresIn: JWT_TTL_SECONDS } }) }),
  ],
  controllers: [AuthController],
  providers: [AuthService],
  exports: [AuthService],
})
export class AuthModule {}
