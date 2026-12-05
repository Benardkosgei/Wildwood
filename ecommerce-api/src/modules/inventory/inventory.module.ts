import { Module } from '@nestjs/common';
import { InventoryService } from './inventory.service.js';
import { InventoryController } from './inventory.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Module({
  imports: [AuthModule],
  controllers: [InventoryController],
  providers: [InventoryService, AdminGuard],
})
export class InventoryModule {}
