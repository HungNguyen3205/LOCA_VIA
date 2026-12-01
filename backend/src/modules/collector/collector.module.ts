import { Injectable, MiddlewareConsumer, Module, type NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { timingSafeEqual } from 'node:crypto';
import { Role } from '@locavia/shared';
import { CollectorController } from './collector.controller';
import { CollectorService } from './collector.service';
import { CollectorStore } from './collector.store';
import { WebsiteProvider } from './website-provider';

@Injectable()
class CollectorLocalAdmin implements NestMiddleware {
  constructor(private readonly config: ConfigService) {}

  use(request: Request & { user?: { role?: Role } }, response: Response, next: NextFunction) {
    response.setHeader('Cache-Control', 'no-store');
    const token = this.config.get<string>('COLLECTOR_DEV_ADMIN_TOKEN');
    const authorization = request.get('authorization');
    if (!request.user && this.config.get('NODE_ENV') === 'development' &&
        token && /^[A-Za-z0-9_-]{32,128}$/.test(token) && authorization?.startsWith('Bearer ')) {
      const input = Buffer.from(authorization.slice(7));
      const expected = Buffer.from(token);
      if (input.length === expected.length && timingSafeEqual(input, expected)) request.user = { role: Role.Admin };
    }
    next();
  }
}

@Module({
  controllers: [CollectorController],
  providers: [CollectorService, CollectorStore, WebsiteProvider],
})
export class CollectorModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(CollectorLocalAdmin).forRoutes(CollectorController);
  }
}
