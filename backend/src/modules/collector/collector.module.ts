import { Injectable, MiddlewareConsumer, Module, type NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { CollectorController } from './collector.controller';
import { CollectorService } from './collector.service';
import { CollectorStore } from './collector.store';
import { WebsiteProvider } from './website-provider';

/** Nội dung Collector là dữ liệu nội bộ của admin – không cho trình duyệt/proxy lưu đệm. */
@Injectable()
class NoStore implements NestMiddleware {
  use(_request: Request, response: Response, next: NextFunction) {
    response.setHeader('Cache-Control', 'no-store');
    next();
  }
}

/**
 * Quyền truy cập dùng chung hệ đăng nhập của backend: AuthGuard (JWT cookie/Bearer) → RolesGuard (@Roles(Admin)
 * trên controller). Không còn token admin riêng cho Collector.
 */
@Module({
  controllers: [CollectorController],
  providers: [CollectorService, CollectorStore, WebsiteProvider],
  exports: [CollectorService, WebsiteProvider],
})
export class CollectorModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(NoStore).forRoutes(CollectorController);
  }
}
