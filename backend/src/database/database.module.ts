import { Global, Module } from '@nestjs/common';
import { Db } from './db.service';

/**
 * Kết nối PostgreSQL + PostGIS (một database duy nhất: locavia) bằng driver `pg` + SQL thuần.
 * Mọi module (kể cả Collector) dùng chung một pool qua `Db`.
 * Schema: backend/db/migrations (chạy `npm run db:migrate`).
 */
@Global()
@Module({ providers: [Db], exports: [Db] })
export class DatabaseModule {}
