import { Module } from '@nestjs/common';
import { PlacesModule } from '../places/places.module';
import { AssistantCatalogService } from './assistant-catalog.service';
import { AssistantChatService } from './assistant-chat.service';
import { AssistantController } from './assistant.controller';
import { AssistantService } from './assistant.service';
import { ModelProvider } from './model.provider';

/** Trợ lý AI miễn phí có giới hạn lượt, chỉ dùng dữ liệu quán đã duyệt (FR-17) */
@Module({
  imports: [PlacesModule],
  controllers: [AssistantController],
  providers: [AssistantService, ModelProvider, AssistantChatService, AssistantCatalogService],
})
export class AssistantModule {}
