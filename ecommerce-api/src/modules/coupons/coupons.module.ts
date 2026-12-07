import { Module } from '@nestjs/common';
import { CouponsService } from './coupons.service.js';
import { CouponsController } from './coupons.controller.js';
import { PrismaModule } from '../../prisma/prisma.module.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';
import { AuthModule } from '../auth/auth.module.js';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [CouponsController],
  providers: [CouponsService, AdminGuard],
  exports: [CouponsService],
})
export class CouponsModule {}
