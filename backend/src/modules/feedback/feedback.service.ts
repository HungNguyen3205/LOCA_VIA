import { Injectable } from '@nestjs/common';

@Injectable()
export class FeedbackService {
  // TODO: Feedback sau check-in hợp lệ: text, 1-5 sao, ảnh/video (FR-10..12)
  findAll(): unknown[] {
    return [];
  }
}
