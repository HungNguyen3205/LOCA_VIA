import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Request đi qua proxy /api của Next.js (cùng máy) → tin X-Forwarded-For từ loopback để biết IP thật
  app.set('trust proxy', 'loopback');
  app.use(cookieParser());
  // Mọi API nằm dưới /api; frontend proxy /api → backend (giống Vite proxy ở DatVeXeONL)
  app.setGlobalPrefix('api');
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.enableShutdownHooks();
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`[backend] http://localhost:${port}/api`);
}
bootstrap();
