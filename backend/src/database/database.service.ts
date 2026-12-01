import { Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

@Injectable()
export class DatabaseService implements OnApplicationShutdown {
  readonly pool: Pool;

  constructor(config: ConfigService) {
    this.pool = new Pool({
      host: config.get('POSTGRES_HOST') || 'localhost',
      port: Number(config.get('POSTGRES_PORT') || 5432),
      user: config.get('POSTGRES_USER') || 'locavia',
      password: config.get('POSTGRES_PASSWORD') ?? 'locavia',
      database: config.get('POSTGRES_DB') || 'locavia',
      connectionString: config.get('DATABASE_URL') || undefined,
      max: 5,
      connectionTimeoutMillis: 3000,
      statement_timeout: 6000,
    });
    this.pool.on('error', () => new Logger(DatabaseService.name).warn('PostgreSQL idle connection closed'));
  }

  async onApplicationShutdown() {
    await this.pool.end();
  }
}
