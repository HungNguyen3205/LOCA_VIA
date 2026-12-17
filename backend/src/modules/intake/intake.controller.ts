import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { CandidateActionDto, DiscoverySettingsDto, IntakeEditDto, IntakeRetryDto, RunActionDto, TikTokBatchDto, TikTokUploadDto } from './intake.dto';
import { IntakeService } from './intake.service';
import { checkedVideo, maxVideoBytes, type VideoUpload } from './tiktok-provider';

@Controller('admin/data-studio/intake')
@Roles(Role.Admin)
export class IntakeController {
  constructor(private readonly intake: IntakeService) {}

  @Get('tiktok') @Header('Cache-Control', 'no-store')
  tiktok() { return this.intake.overview('tiktok'); }

  @Get('discovery') @Header('Cache-Control', 'no-store')
  discovery() { return this.intake.overview('discovery'); }

  @Get('discovery/health') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 6, ttl: 60000 } })
  health() { return this.intake.health(); }

  @Post('tiktok') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 6, ttl: 60000 } })
  batch(@Body() dto: TikTokBatchDto, @CurrentUser() user: RequestUser) { return this.intake.createTikTok(dto, user.id); }

  @Patch('discovery/settings') @Header('Cache-Control', 'no-store')
  settings(@Body() dto: DiscoverySettingsDto, @CurrentUser() user: RequestUser) { return this.intake.saveSettings(dto, user.id); }

  @Post('discovery') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 6, ttl: 60000 } })
  start(@CurrentUser() user: RequestUser) { return this.intake.startDiscovery(user.id); }

  @Get('runs/:id') @Header('Cache-Control', 'no-store')
  run(@Param('id', ParseUUIDPipe) id: string) { return this.intake.runDetail(id); }

  @Post('runs/:id/action') @Header('Cache-Control', 'no-store')
  action(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RunActionDto, @CurrentUser() user: RequestUser) {
    return this.intake.action(id, dto.action, user.id);
  }

  @Get('jobs/:id/candidates') @Header('Cache-Control', 'no-store')
  candidates(@Param('id', ParseUUIDPipe) id: string) { return this.intake.candidates(id); }

  @Patch('jobs/:id/candidates/:candidate') @Header('Cache-Control', 'no-store')
  edit(@Param('id', ParseUUIDPipe) id: string, @Param('candidate', ParseUUIDPipe) candidate: string, @Body() dto: IntakeEditDto,
    @CurrentUser() user: RequestUser) { return this.intake.editCandidate(id, candidate, dto, user.id); }

  @Post('jobs/:id/candidates/:candidate') @Header('Cache-Control', 'no-store')
  decide(@Param('id', ParseUUIDPipe) id: string, @Param('candidate', ParseUUIDPipe) candidate: string, @Body() dto: CandidateActionDto,
    @CurrentUser() user: RequestUser) { return this.intake.decide(id, candidate, dto.action, user.id); }

  @Post('jobs/:id/dismiss') @Header('Cache-Control', 'no-store')
  dismiss(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: RequestUser) { return this.intake.dismissVideo(id, user.id); }

  @Post('jobs/:id/retry') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 8, ttl: 60000 } })
  retry(@Param('id', ParseUUIDPipe) id: string, @Body() dto: IntakeRetryDto, @CurrentUser() user: RequestUser) {
    return this.intake.retry(id, user.id, dto?.tiktokText, dto?.verifyTikTok);
  }

  @Post('jobs/:id/video') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 2, ttl: 60000 } })
  @UseInterceptors(FileInterceptor('video', { limits: { fileSize: maxVideoBytes, files: 1, fields: 1, parts: 2, fieldSize: 100 } }))
  upload(@Param('id', ParseUUIDPipe) id: string, @Body() _dto: TikTokUploadDto, @UploadedFile() file: VideoUpload | undefined,
    @CurrentUser() user: RequestUser) { return this.intake.upload(id, checkedVideo(file), user.id); }
}
