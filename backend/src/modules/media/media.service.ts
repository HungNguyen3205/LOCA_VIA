import { Injectable } from '@nestjs/common';

@Injectable()
export class MediaService {
  // TODO: Upload ảnh/video lên S3, giới hạn kích thước, URL có quyền
  findAll(): unknown[] {
    return [];
  }
}
