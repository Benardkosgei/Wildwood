import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule } from '@nestjs/throttler';
import { ScheduleModule } from '@nestjs/schedule';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { EmailModule } from './common/email.module.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { BrandsModule } from './modules/brands/brands.module.js';
import { InventoryModule } from './modules/inventory/inventory.module.js';
import { WishlistModule } from './modules/wishlist/wishlist.module.js';
import { CouponsModule } from './modules/coupons/coupons.module.js';
import { ReviewsModule } from './modules/reviews/reviews.module.js';
import { ShippingModule } from './modules/shipping/shipping.module.js';
import { CustomersModule } from './modules/customers/customers.module.js';
import { ProductsModule } from './modules/products/products.module.js';
import { CategoriesModule } from './modules/categories/categories.module.js';
import { CartModule } from './modules/cart/cart.module.js';
import { QuoteRequestsModule } from './modules/quote-requests/quote-requests.module.js';
import { OrdersModule } from './modules/orders/orders.module.js';
import { PaymentsModule } from './modules/payments/payments.module.js';
import { StoreSettingsModule } from './modules/store-settings/store-settings.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    ScheduleModule.forRoot(),
    PrismaModule,
    EmailModule,
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com,
    // then run `npx @nestjs/observe link` to write your key pair into .env.
    ObserveModule.forRoot({
      appKey: process.env.OBSERVE_APP_KEY ?? 'YOUR_APP_KEY',
      appSecret: process.env.OBSERVE_APP_SECRET ?? 'YOUR_APP_SECRET',
      serviceId: 'ecommerce-api',
    }),
    AuthModule,
    BrandsModule,
    InventoryModule,
    WishlistModule,
    CouponsModule,
    ReviewsModule,
    ShippingModule,
    CustomersModule,
    ProductsModule,
    CategoriesModule,
    CartModule,
    QuoteRequestsModule,
    OrdersModule,
    PaymentsModule,
    StoreSettingsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
