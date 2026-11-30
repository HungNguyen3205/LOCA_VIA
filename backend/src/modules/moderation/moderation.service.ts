import { Injectable } from '@nestjs/common';

@Injectable()
export class ModerationService {
  // TODO: Hàng chờ kiểm duyệt feedback/media, nhật ký thao tác admin (FR-11, FR-20)
  findAll(): unknown[] {
    return [];
  }
}
