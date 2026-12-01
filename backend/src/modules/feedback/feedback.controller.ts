import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Public } from '../../common/public.decorator';
import { CreateFeedbackDto, UpdateFeedbackDto } from './feedback.dto';
import { FeedbackService } from './feedback.service';

@Controller('feedback')
export class FeedbackController {
  constructor(private readonly service: FeedbackService) {}

  /** Công khai: feedback đã duyệt của 1 quán – GET /api/feedback?placeId=… */
  @Public()
  @Get()
  listPublic(@Query('placeId') placeId: string) {
    return this.service.listPublic(placeId ?? '');
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post()
  create(@CurrentUser() user: RequestUser, @Body() dto: CreateFeedbackDto) {
    return this.service.create(user.id, dto);
  }

  @Get('me')
  listMine(@CurrentUser() user: RequestUser) {
    return this.service.listMine(user.id);
  }

  /** Chỉ sửa feedback của mình, khi còn chờ duyệt */
  @Patch(':id')
  update(@CurrentUser() user: RequestUser, @Param('id') id: string, @Body() dto: UpdateFeedbackDto) {
    return this.service.updateOwn(user.id, id, dto);
  }
}
