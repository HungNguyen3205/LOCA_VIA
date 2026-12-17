import { Body, Controller, Get, Header, HttpCode, Post } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Role, type AssistantAskRequest } from '@locavia/shared';
import { CurrentUser, type RequestUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { AssistantCatalogService } from './assistant-catalog.service';
import { AssistantChatDto } from './assistant-chat.dto';
import { AssistantChatService } from './assistant-chat.service';
import { AssistantService } from './assistant.service';

/** Trợ lý AI: cần đăng nhập (AuthGuard mặc định), giới hạn tần suất + hạn mức lượt/ngày */
@Controller('assistant')
export class AssistantController {
  constructor(
    private readonly service: AssistantService,
    private readonly chatService: AssistantChatService,
    private readonly catalog: AssistantCatalogService,
  ) {}

  @Post('ask')
  ask(@Body() body: AssistantAskRequest) {
    return this.service.ask(body);
  }

  /** Khung chat Locavia (bản đồ + trang /assistant) → dịch vụ AI ml/inference */
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Post('chat')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  chat(@CurrentUser() user: RequestUser, @Body() body: AssistantChatDto) {
    return this.chatService.chat(user.id, body);
  }

  /** ADMIN xem đúng danh mục quán mà AI đang được phép dùng (để kiểm tra dữ liệu) */
  @Roles(Role.Admin)
  @Get('catalog')
  @Header('Cache-Control', 'no-store')
  catalogForAdmin() {
    return this.catalog.build();
  }
}
