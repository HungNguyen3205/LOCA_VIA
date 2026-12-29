import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { CampaignDto, CampaignToggleDto, QueueCampaignDto, QueueExtractionDto, RecheckDecisionDto, RunQueueDto } from './food-automation.dto';
import { FoodAutomationService } from './food-automation.service';
import { FoodRecheckService } from './food-recheck.service';

@Controller('admin/data-studio/automation')
@Roles(Role.Admin)
export class FoodAutomationController {
  constructor(private readonly automation: FoodAutomationService, private readonly rechecks: FoodRecheckService) {}

  @Get() @Header('Cache-Control','no-store')
  overview() { return this.automation.overview(); }

  @Post('campaigns') @Header('Cache-Control','no-store')
  create(@Body() dto: CampaignDto, @CurrentUser() user: RequestUser) { return this.automation.save(dto,user.id); }

  @Post('campaigns/:id') @Header('Cache-Control','no-store')
  update(@Param('id',ParseUUIDPipe) id: string, @Body() dto: CampaignDto, @CurrentUser() user: RequestUser) {
    return this.automation.save(dto,user.id,id);
  }

  @Post('campaigns/:id/schedule') @Header('Cache-Control','no-store')
  toggle(@Param('id',ParseUUIDPipe) id: string, @Body() dto: CampaignToggleDto, @CurrentUser() user: RequestUser) {
    return this.automation.toggle(id,dto,user.id);
  }

  @Post('campaigns/:id/queue') @Header('Cache-Control','no-store')
  enqueue(@Param('id',ParseUUIDPipe) id: string, @Body() dto: QueueCampaignDto, @CurrentUser() user: RequestUser) {
    return this.automation.enqueueCampaign(id,dto,user.id);
  }

  @Post('extraction') @Header('Cache-Control','no-store')
  extraction(@Body() dto: QueueExtractionDto, @CurrentUser() user: RequestUser) { return this.automation.enqueueExtraction(dto,user.id); }

  @Post('run') @Header('Cache-Control','no-store') @Throttle({ default: { limit: 6, ttl: 60_000 } })
  run(@Body() dto: RunQueueDto, @CurrentUser() user: RequestUser) { return this.automation.run(dto.confirmAi,user.id); }

  @Post('jobs/:id/cancel') @Header('Cache-Control','no-store')
  cancel(@Param('id',ParseUUIDPipe) id: string, @CurrentUser() user: RequestUser) { return this.automation.cancel(id,user.id); }

  @Post('rechecks/scan') @Header('Cache-Control','no-store') @Throttle({ default: { limit: 4, ttl: 60_000 } })
  scan() { return this.rechecks.scan(); }

  @Post('rechecks/:id') @Header('Cache-Control','no-store')
  decide(@Param('id',ParseUUIDPipe) id: string, @Body() dto: RecheckDecisionDto, @CurrentUser() user: RequestUser) {
    return this.rechecks.decide(id,user.id,dto);
  }
}
