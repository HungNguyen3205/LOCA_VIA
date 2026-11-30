import { Injectable } from '@nestjs/common';

@Injectable()
export class ReportsService {
  // TODO: Báo cáo vi phạm, spam, fake review (FR-14)
  findAll(): unknown[] {
    return [];
  }
}
