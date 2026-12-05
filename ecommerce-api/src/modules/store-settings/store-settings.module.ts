import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { StoreSettingsController } from './store-settings.controller.js';
import { AdminGuard } from './admin/admin.guard.js';

@Module({
  imports: [AuthModule],
  controllers: [StoreSettingsController],
  providers: [AdminGuard],
})
export class StoreSettingsModule {}
