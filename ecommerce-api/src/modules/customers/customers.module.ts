import { Module } from '@nestjs/common';
import { CustomersService } from './customers.service.js';
import { CustomersController } from './customers.controller.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Module({
  imports: [AuthModule],
  controllers: [CustomersController],
  providers: [CustomersService, AdminGuard],
})
export class CustomersModule {}
