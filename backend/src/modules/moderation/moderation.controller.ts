import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ContentStatus, Role, type ModerationQueueRecord } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { FeedbackService } from '../feedback/feedback.service';
import { ModerationDecisionDto } from '../feedback/feedback.dto';
import { ConfirmImportPlacesDto, CreateAdminPlaceDto, CreateDishIconDto, PlaceStatusDto } from '../places/places.dto';
import { PlacesService } from '../places/places.service';

const DishIconUploadInterceptor = FileInterceptor('image', {
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});
const ImportFileInterceptor = FileInterceptor('file', {
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

const STATUSES = Object.values(ContentStatus) as string[];

/** Kiểm duyệt (FR-11, FR-20): chỉ ADMIN. Mọi thao tác ghi vào moderation_logs. */
@Roles(Role.Admin)
@Controller('moderation')
export class ModerationController {
  constructor(
    private readonly feedback: FeedbackService,
    private readonly places: PlacesService,
  ) {}

  /** Hàng chờ gộp cho Data Studio: quán + cảm nhận đang chờ duyệt (cũ nhất trước). */
  @Get()
  async queue(): Promise<ModerationQueueRecord[]> {
    const [places, feedback] = await Promise.all([
      this.places.adminList(ContentStatus.Pending) as Promise<{ id: string; name: string; updatedAt: Date }[]>,
      this.feedback.adminList(ContentStatus.Pending),
    ]);
    return [
      ...places.map((p) => ({ id: `place:${p.id}`, targetType: 'place' as const, targetId: p.id, title: p.name, status: ContentStatus.Pending, createdAt: new Date(p.updatedAt).toISOString() })),
      ...feedback.map((f) => ({ id: `feedback:${f.id}`, targetType: 'feedback' as const, targetId: f.id, title: f.placeName, status: ContentStatus.Pending, createdAt: f.createdAt })),
    ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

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

  @Post('places')
  createPlace(@CurrentUser() admin: RequestUser, @Body() dto: CreateAdminPlaceDto) {
    return this.places.adminCreate(dto, admin.id);
  }

  @Post('places/import-preview')
  @UseInterceptors(ImportFileInterceptor)
  previewImportFile(@UploadedFile() file: { originalname?: string; buffer?: Buffer } | undefined) {
    return this.places.adminPreviewImportFile(file);
  }

  @Post('places/import-confirm')
  confirmImportFile(@CurrentUser() admin: RequestUser, @Body() dto: ConfirmImportPlacesDto) {
    return this.places.adminConfirmImportFile(dto, admin.id);
  }

  @Patch('places/:id')
  setPlaceStatus(@CurrentUser() admin: RequestUser, @Param('id') id: string, @Body() dto: PlaceStatusDto) {
    return this.places.adminSetStatus(id, dto.status as ContentStatus, admin.id);
  }

  @Put('places/:id')
  updatePlace(@CurrentUser() admin: RequestUser, @Param('id') id: string, @Body() dto: CreateAdminPlaceDto) {
    return this.places.adminUpdate(id, dto, admin.id);
  }

  @Delete('places/:id')
  deletePlace(@CurrentUser() admin: RequestUser, @Param('id') id: string) {
    return this.places.adminDelete(id, admin.id);
  }

  @Get('dish-icons')
  listDishIcons() {
    return this.places.listDishIcons();
  }

  @Post('dish-icons')
  @UseInterceptors(DishIconUploadInterceptor)
  createDishIcon(
    @CurrentUser() admin: RequestUser,
    @Body() dto: CreateDishIconDto,
    @UploadedFile() file: { mimetype?: string; buffer?: Buffer; size?: number } | undefined,
  ) {
    return this.places.adminUpsertDishIcon(dto, file, admin.id);
  }

  @Delete('dish-icons/:key')
  deleteDishIcon(@Param('key') key: string) {
    return this.places.adminDeleteDishIcon(key);
  }
}
