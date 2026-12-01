import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ContentStatus, Role } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { FeedbackService } from '../feedback/feedback.service';
import { ModerationDecisionDto } from '../feedback/feedback.dto';
import { PlaceStatusDto } from '../places/places.dto';
import { PlacesService } from '../places/places.service';

const STATUSES = Object.values(ContentStatus) as string[];

/** Kiểm duyệt (FR-11, FR-20): chỉ ADMIN. Mọi thao tác ghi vào moderation_logs. */
@Roles(Role.Admin)
@Controller('moderation')
export class ModerationController {
  constructor(
    private readonly feedback: FeedbackService,
    private readonly places: PlacesService,
  ) {}

  @Get('feedback')
  listFeedback(@Query('status') status?: string) {
    return this.feedback.adminList((STATUSES.includes(status ?? '') ? status : ContentStatus.Pending) as ContentStatus);
  }

  @Post('feedback/:id')
  decide(@CurrentUser() admin: RequestUser, @Param('id') id: string, @Body() dto: ModerationDecisionDto) {
    return this.feedback.moderate(admin.id, id, dto.action, dto.note);
  }

  @Get('places')
  listPlaces(@Query('status') status?: string) {
    return this.places.adminList(STATUSES.includes(status ?? '') ? status : undefined);
  }

  @Patch('places/:id')
  setPlaceStatus(@CurrentUser() admin: RequestUser, @Param('id') id: string, @Body() dto: PlaceStatusDto) {
    return this.places.adminSetStatus(id, dto.status as ContentStatus, admin.id);
  }
}
