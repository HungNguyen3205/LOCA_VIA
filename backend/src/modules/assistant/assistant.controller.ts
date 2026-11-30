import { Body, Controller, Post } from '@nestjs/common';
import type { AssistantAskRequest } from '@locavia/shared';
import { AssistantService } from './assistant.service';

@Controller('assistant')
export class AssistantController {
  constructor(private readonly service: AssistantService) {}

  @Post('ask')
  ask(@Body() body: AssistantAskRequest) {
    return this.service.ask(body);
  }
}
