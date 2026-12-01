import { ConflictException, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcryptjs';
import type { AuthUser } from '@locavia/shared';
import { UsersService } from '../users/users.service';
import type { LoginDto, RegisterDto } from './auth.dto';

// Hash giả để so sánh khi email không tồn tại → thời gian phản hồi tương đương (khó dò email nào đã đăng ký)
const DUMMY_HASH = bcrypt.hashSync('locavia-dummy-password', 10);

/** Đăng ký / đăng nhập email + mật khẩu, phát JWT (FR-01). Mật khẩu băm bcrypt, không bao giờ trả ra ngoài. */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto): Promise<{ user: AuthUser; token: string }> {
    if (await this.users.findByEmail(dto.email)) throw new ConflictException('EMAIL_TAKEN');
    const hash = await bcrypt.hash(dto.password, 10);
    const user = await this.users.create(dto.email, hash, dto.displayName?.trim() || null);
    return { user, token: await this.sign(user) };
  }

  async login(dto: LoginDto): Promise<{ user: AuthUser; token: string }> {
    const row = await this.users.findByEmail(dto.email);
    const ok = await bcrypt.compare(dto.password, row?.password_hash ?? DUMMY_HASH);
    if (!row || !ok) throw new UnauthorizedException('INVALID_CREDENTIALS');
    if (row.status === 'LOCKED') throw new ForbiddenException('ACCOUNT_LOCKED');
    const user = this.users.toAuthUser(row);
    return { user, token: await this.sign(user) };
  }

  private sign(user: AuthUser) {
    return this.jwt.signAsync({ sub: user.id, role: user.role });
  }
}
