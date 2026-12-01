import { Controller, Get } from '@nestjs/common';
import { Role } from '@locavia/shared';
import { Roles } from '../../common/roles.decorator';
import { SubmissionsService } from './submissions.service';

@Controller('submissions')
export class SubmissionsController {
  constructor(private readonly service: SubmissionsService) {}

  @Roles(Role.Admin)
  @Get()
  findAll() {
    return this.service.findAll();
  }
}
