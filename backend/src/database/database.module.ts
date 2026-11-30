import { Global, Module } from '@nestjs/common';

/**
 * Kết nối PostgreSQL + PostGIS (một database duy nhất: locavia).
 * TODO: chọn ORM/driver (Prisma, TypeORM, Drizzle hoặc pg) và cung cấp provider ở đây.
 * Schema nháp: backend/db/schema.sql
 */
@Global()
@Module({})
export class DatabaseModule {}
