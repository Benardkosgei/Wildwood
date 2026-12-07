import { Module } from '@nestjs/common';
import { PaymentsService } from './payments.service.js';
import { PaymentsController } from './payments.controller.js';
import { CheckoutController } from './checkout.controller.js';
import { PaymentsWebhookController } from './payments-webhook.controller.js';
import { CheckoutService } from './checkout.service.js';
import { PaymentProvidersService } from './payment-providers.service.js';
import { AuthModule } from '../auth/auth.module.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';
import { CouponsModule } from '../coupons/coupons.module.js';

@Module({
  imports: [AuthModule, CouponsModule],
  controllers: [PaymentsController, CheckoutController, PaymentsWebhookController],
  providers: [PaymentsService, CheckoutService, PaymentProvidersService, AdminGuard],
})
export class PaymentsModule {}
