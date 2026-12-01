import {
  BadRequestException, Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query,
  UsePipes, ValidationPipe,
} from '@nestjs/common';
import { collectionStatuses, Role, sourcePermissions, sourcePlatforms } from '@locavia/shared';
import { Roles } from '../../common/roles.decorator';
import { CollectorService } from './collector.service';
import { ConfirmDto, EvidenceDto, KeywordDto, ManualSourceDto, PreviewDto, RightsDto } from './collector.dto';

function pageOffset(value?: string) {
  if (value === undefined) return 0;
  if (typeof value !== 'string' || !/^\d{1,6}$/.test(value) || Number(value) > 30000) {
    throw new BadRequestException('INVALID_FILTER');
  }
  return Number(value);
}

function optionalChoice(value: string | undefined, choices: readonly string[]) {
  if (value !== undefined && !choices.includes(value)) throw new BadRequestException('INVALID_FILTER');
  return value;
}

@Controller('admin/data-studio/collector')
@Roles(Role.Admin)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
export class CollectorController {
  constructor(private readonly collector: CollectorService) {}

  @Get('providers') providers() { return this.collector.providers(); }
  @Post('preview') preview(@Body() body: PreviewDto) { return this.collector.preview(body); }
  @Post('confirm') confirm(@Body() body: ConfirmDto) { return this.collector.confirm(body); }
  @Post('manual') manual(@Body() body: ManualSourceDto) { return this.collector.manual(body); }
  @Get('jobs') jobs(@Query('offset') offset?: string) { return this.collector.jobs(pageOffset(offset)); }
  @Post('jobs/:id/run') run(@Param('id', ParseUUIDPipe) id: string) { return this.collector.run(id); }
  @Post('jobs/:id/cancel') cancel(@Param('id', ParseUUIDPipe) id: string) { return this.collector.cancel(id); }

  @Get('sources')
  @Header('Cache-Control', 'no-store')
  sources(@Query() query: Record<string, string | undefined>) {
    const ai = optionalChoice(query.aiReady, ['true', 'false']);
    if ((query.q !== undefined && (typeof query.q !== 'string' || query.q.length > 160)) ||
        (query.keyword !== undefined && (typeof query.keyword !== 'string' ||
          !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(query.keyword)))) {
      throw new BadRequestException('INVALID_FILTER');
    }
    return this.collector.sources(pageOffset(query.offset), {
      q: query.q, platform: optionalChoice(query.platform, sourcePlatforms),
      status: optionalChoice(query.status, collectionStatuses),
      relevance: optionalChoice(query.relevance, ['unknown', 'low', 'medium', 'high']),
      rights: optionalChoice(query.rights, ['unknown', 'allowed', 'restricted']),
      permission: optionalChoice(query.permission, sourcePermissions),
      aiReady: ai === undefined ? undefined : ai === 'true', keyword: query.keyword,
    });
  }

  @Get('sources/:id')
  @Header('Cache-Control', 'no-store')
  source(@Param('id', ParseUUIDPipe) id: string) { return this.collector.source(id); }

  @Patch('sources/:id/rights')
  updateRights(@Param('id', ParseUUIDPipe) id: string, @Body() body: RightsDto) {
    return this.collector.updateRights(id, body);
  }

  @Patch('sources/:id/relevance')
  updateRelevance(@Param('id', ParseUUIDPipe) id: string, @Body() body: EvidenceDto) {
    return this.collector.updateRelevance(id, body);
  }

  @Get('sources/:id/ai-input')
  @Header('Cache-Control', 'no-store')
  aiInput(@Param('id', ParseUUIDPipe) id: string) { return this.collector.handoff(id); }

  @Get('keywords') keywords() { return this.collector.keywords(); }
  @Post('keywords') createKeyword(@Body() body: KeywordDto) { return this.collector.saveKeyword(body); }
  @Patch('keywords/:id')
  editKeyword(@Param('id', ParseUUIDPipe) id: string, @Body() body: KeywordDto) {
    return this.collector.saveKeyword(body, id);
  }
}
