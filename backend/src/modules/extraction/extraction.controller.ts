import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Throttle } from '@nestjs/throttler';
import { ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsIn, IsISO8601, IsObject, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { Role } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { FoodExtractionService } from './extraction.service';

import { checkedMenuImage, MAX_MENU_IMAGE_BYTES, type MenuUpload } from './extraction-image';

const MenuUploadInterceptor = FileInterceptor('image', { limits:{ fileSize:MAX_MENU_IMAGE_BYTES, files:1, fields:3, parts:4, fieldSize:2048 } });
class StartDto {
  @IsUUID('4') sourceId!: string;
  @IsOptional() @IsString() @MaxLength(120) area?: string;
}
class ImageStartDto extends StartDto {
  @IsIn(['true']) confirmed!: string;
}
class ImageRetryDto {
  @IsIn(['true']) confirmed!: string;
}
class EditDto {
  @IsObject() draft!: Record<string, unknown>;
  @IsOptional() @IsISO8601() @MaxLength(40) expectedEditedAt?: string | null;
}
class SubmitDto {
  @IsArray() @ArrayMinSize(1) @ArrayMaxSize(12) @ArrayUnique() @IsUUID('4', { each: true }) ids!: string[];
}

@Controller('admin/data-studio/extraction')
@Roles(Role.Admin)
export class ExtractionController {
  constructor(private readonly extraction: FoodExtractionService) {}

  @Get('capabilities') @Header('Cache-Control', 'no-store')
  capabilities() { return this.extraction.capabilities(); }

  @Get('jobs') @Header('Cache-Control', 'no-store')
  history(@Query('sourceId', ParseUUIDPipe) sourceId: string) { return this.extraction.history(sourceId); }

  @Post('jobs') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 6, ttl: 60000 } })
  start(@Body() body: StartDto, @CurrentUser() user: RequestUser) {
    return this.extraction.start(body.sourceId, user.id, body.area);
  }

  @Post('jobs/image') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit:3, ttl:60000 } })
  @UseInterceptors(MenuUploadInterceptor)
  startImage(@Body() body: ImageStartDto, @UploadedFile() upload: MenuUpload | undefined, @CurrentUser() user: RequestUser) {
    return this.extraction.startImage(body.sourceId,user.id,checkedMenuImage(upload),body.area);
  }

  @Post('jobs/:id/retry-image') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit:3, ttl:60000 } })
  @UseInterceptors(MenuUploadInterceptor)
  retryImage(@Param('id',ParseUUIDPipe) id: string, @Body() _body: ImageRetryDto, @UploadedFile() upload: MenuUpload | undefined,
    @CurrentUser() user: RequestUser) {
    return this.extraction.retry(id,user.id,checkedMenuImage(upload),true);
  }

  @Get('jobs/:id') @Header('Cache-Control', 'no-store')
  detail(@Param('id', ParseUUIDPipe) id: string) { return this.extraction.detail(id); }

  @Post('jobs/:id/retry') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 4, ttl: 60000 } })
  retry(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: RequestUser) {
    return this.extraction.retry(id, user.id, undefined, true);
  }

  @Post('jobs/:id/reanalyze') @Header('Cache-Control', 'no-store') @Throttle({ default: { limit: 4, ttl: 60000 } })
  reanalyze(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: RequestUser) {
    return this.extraction.reanalyze(id, user.id);
  }

  @Patch('candidates/:id') @Header('Cache-Control', 'no-store')
  edit(@Param('id', ParseUUIDPipe) id: string, @Body() body: EditDto, @CurrentUser() user: RequestUser) {
    return this.extraction.edit(id, user.id, body.draft, body.expectedEditedAt ?? null);
  }

  @Post('jobs/:id/submit-review') @Header('Cache-Control', 'no-store')
  submit(@Param('id', ParseUUIDPipe) id: string, @Body() body: SubmitDto, @CurrentUser() user: RequestUser) {
    return this.extraction.submit(id, body.ids, user.id);
  }
}
