import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { Role } from '@locavia/shared';
import { Roles } from '../../common/roles.decorator';
import { ImportDryRunDto } from './imports.dto';
import { ImportsService } from './imports.service';

/** Nhập dữ liệu quán – chỉ ADMIN (dùng chung AuthGuard + RolesGuard của backend). */
@Controller('imports')
@Roles(Role.Admin)
export class ImportsController {
  constructor(private readonly service: ImportsService) {}

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get('template')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="locavia-places-template.csv"')
  getTemplate() {
    return this.service.getTemplateCsv();
  }

  @Post('dry-run')
  @HttpCode(200)
  dryRun(@Body() dto: ImportDryRunDto) {
    return this.service.dryRun(dto);
  }

  @Post('confirm')
  confirm() {
    return {
      ok: false,
      message: 'Chưa hỗ trợ ghi vào food_places (bước tiếp theo của Data Studio).',
    };
  }
}
