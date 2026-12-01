import { Injectable, Logger, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { Pool, type PoolClient, type QueryResultRow } from 'pg';

export function dbConfig() {
  if (process.env.DATABASE_URL) return { connectionString: process.env.DATABASE_URL };
  return {
    host: process.env.POSTGRES_HOST ?? 'localhost',
    port: Number(process.env.POSTGRES_PORT ?? 5432),
    user: process.env.POSTGRES_USER ?? 'locavia',
    password: process.env.POSTGRES_PASSWORD ?? 'locavia',
    database: process.env.POSTGRES_DB ?? 'locavia',
  };
}

type Queryable = Pick<PoolClient, 'query'>;

/** Truy vấn SQL có tham số ($1, $2…). Không bao giờ ghép chuỗi giá trị người dùng vào SQL. */
@Injectable()
export class Db implements OnModuleDestroy {
  private readonly logger = new Logger('Db');
  private readonly pool = new Pool({ ...dbConfig(), max: 10, connectionTimeoutMillis: 5000 });

  constructor() {
    // Lỗi kết nối nền (vd PostgreSQL tắt) – không làm sập tiến trình
    this.pool.on('error', (e) => this.logger.warn(`pool error: ${e.message}`));
  }

  async query<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = [], client: Queryable = this.pool): Promise<T[]> {
    try {
      const res = await client.query<T>(sql, params);
      return res.rows;
    } catch (e) {
      throw mapError(e);
    }
  }

  async one<T extends QueryResultRow = QueryResultRow>(sql: string, params: unknown[] = [], client?: Queryable): Promise<T | null> {
    return (await this.query<T>(sql, params, client))[0] ?? null;
  }

  /** Chạy nhiều câu trong 1 transaction */
  async tx<R>(fn: (client: PoolClient) => Promise<R>): Promise<R> {
    let client: PoolClient;
    try {
      client = await this.pool.connect();
    } catch (e) {
      throw mapError(e);
    }
    try {
      await client.query('BEGIN');
      const r = await fn(client);
      await client.query('COMMIT');
      return r;
    } catch (e) {
      await client.query('ROLLBACK').catch(() => {});
      throw mapError(e);
    } finally {
      client.release();
    }
  }

  /** Lấy 1 kết nối riêng cho module cần tự quản transaction/khoá (vd Collector). Nhớ `release()`. */
  async connect(): Promise<PoolClient> {
    try {
      return await this.pool.connect();
    } catch (e) {
      throw mapError(e);
    }
  }

  async ping(): Promise<boolean> {
    try {
      await this.pool.query('SELECT 1');
      return true;
    } catch {
      return false;
    }
  }

  async onModuleDestroy() {
    await this.pool.end();
  }
}

/** Mất kết nối database → 503 (frontend hiện "lỗi máy chủ", KHÔNG coi là "không có quán") */
function mapError(e: unknown): unknown {
  const code = (e as { code?: string })?.code;
  if (code && ['ECONNREFUSED', 'ENOTFOUND', 'ETIMEDOUT', '57P01', '3D000', '28P01'].includes(code)) {
    return new ServiceUnavailableException('DATABASE_UNAVAILABLE');
  }
  if (e instanceof Error && /timeout exceeded when trying to connect|Connection terminated/i.test(e.message)) {
    return new ServiceUnavailableException('DATABASE_UNAVAILABLE');
  }
  return e;
}
