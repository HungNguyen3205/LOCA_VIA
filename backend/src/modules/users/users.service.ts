import { Injectable } from '@nestjs/common';
import type { AuthUser, Role } from '@locavia/shared';
import { Db } from '../../database/db.service';

export interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  role: Role;
  status: 'ACTIVE' | 'LOCKED';
  display_name: string | null;
}

const SELECT = `SELECT u.id, u.email, u.password_hash, u.role, u.status, p.display_name
                FROM users u LEFT JOIN profiles p ON p.user_id = u.id`;

@Injectable()
export class UsersService {
  constructor(private readonly db: Db) {}

  findByEmail(email: string) {
    return this.db.one<UserRow>(`${SELECT} WHERE lower(u.email) = lower($1)`, [email]);
  }

  findById(id: string) {
    return this.db.one<UserRow>(`${SELECT} WHERE u.id = $1`, [id]);
  }

  async create(email: string, passwordHash: string, displayName: string | null): Promise<AuthUser> {
    return this.db.tx(async (c) => {
      const row = await this.db.one<{ id: string; email: string; role: Role }>(
        `INSERT INTO users (email, password_hash) VALUES (lower($1), $2) RETURNING id, email, role`,
        [email, passwordHash],
        c,
      );
      await this.db.query(`INSERT INTO profiles (user_id, display_name) VALUES ($1, $2)`, [row!.id, displayName], c);
      return { id: row!.id, email: row!.email, role: row!.role, displayName };
    });
  }

  toAuthUser(r: UserRow): AuthUser {
    return { id: r.id, email: r.email, role: r.role, displayName: r.display_name };
  }
}
