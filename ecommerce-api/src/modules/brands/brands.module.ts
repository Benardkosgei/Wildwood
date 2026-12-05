import { Module } from '@nestjs/common';
import { BrandsService } from './brands.service.js';
import { BrandsController } from './brands.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Module({
  imports: [AuthModule],
  controllers: [BrandsController],
  providers: [BrandsService, AdminGuard],
})
export class BrandsModule {}
