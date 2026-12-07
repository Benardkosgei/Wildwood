import { Module } from '@nestjs/common';
import { QuoteRequestsController } from './quote-requests.controller.js';
import { QuoteRequestsService } from './quote-requests.service.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [QuoteRequestsController],
  providers: [QuoteRequestsService, AdminGuard],
})
export class QuoteRequestsModule {}
