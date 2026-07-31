import { Module } from '@nestjs/common';
import { LlmService } from './llm.service';
import { McpClientModule } from '../mcp-client/mcp-client.module';

@Module({
  imports: [McpClientModule],
  providers: [LlmService],
  exports: [LlmService],
})
export class LlmModule {}
