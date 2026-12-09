import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Req, Res, UseGuards } from '@nestjs/common';
import { AuthGuard as PassportAuthGuard } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import type { Response } from 'express';
import { Throttle, ThrottlerGuard } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { CreateAuthDto } from './dto/create-auth.dto.js';
import {
  ChangePasswordDto,
  ForgotPasswordDto,
  LoginDto,
  LogoutDto,
  RefreshTokenDto,
  ResetPasswordDto,
  UpdateProfileDto,
} from './dto/auth-actions.dto.js';
import { AuthGuard } from './auth.guard.js';
import { CreateCustomerAddressDto, CreateSavedItemDto, CustomerSupportDto, UpdateCustomerAddressDto, UpdateSupportTicketDto } from './dto/customer-account.dto.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';
import { AssignAdminRoleDto } from './dto/admin-user.dto.js';

@Controller('auth')
@UseGuards(ThrottlerGuard)
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Post('register')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  register(@Body() dto: CreateAuthDto) {
    return this.authService.register(dto);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60_000 } })
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto.email, dto.password);
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.authService.refresh(dto.refreshToken);
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  logout(@Body() dto: LogoutDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto.email);
  }

  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto.token, dto.newPassword);
  }

  @Get('me')
  @UseGuards(AuthGuard)
  me(@Req() request: { userId: string }) {
    return this.authService.getProfile(request.userId);
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  updateMe(@Req() request: { userId: string }, @Body() dto: UpdateProfileDto) {
    return this.authService.updateProfile(request.userId, dto);
  }

  @Get('orders')
  @UseGuards(AuthGuard)
  orders(@Req() request: { userId: string }) {
    return this.authService.getOrders(request.userId);
  }

  @Get('orders/:id')
  @UseGuards(AuthGuard)
  order(@Req() request: { userId: string }, @Param('id') id: string) {
    return this.authService.getOrder(request.userId, id);
  }

  @Get('support')
  @UseGuards(AuthGuard)
  supportHistory(@Req() request: { userId: string }) {
    return this.authService.getSupportTickets(request.userId);
  }

  @Get('admin/support')
  @UseGuards(AdminGuard)
  allSupportTickets() {
    return this.authService.getAllSupportTickets();
  }

  @Patch('admin/support/:id')
  @UseGuards(AdminGuard)
  updateSupportTicket(@Param('id') id: string, @Body() dto: UpdateSupportTicketDto) {
    return this.authService.updateSupportTicket(id, dto);
  }

  @Post('admin/users')
  @UseGuards(AdminGuard)
  assignAdminRole(@Body() dto: AssignAdminRoleDto) {
    return this.authService.assignAdminRole(dto as { email: string; role: 'ADMIN' | 'STORE_MANAGER' | 'SUPER_ADMIN' });
  }

  @Get('admin/users')
  @UseGuards(AdminGuard)
  listAdminUsers() {
    return this.authService.listAdminUsers();
  }

  @Get('addresses')
  @UseGuards(AuthGuard)
  addresses(@Req() request: { userId: string }) {
    return this.authService.getAddresses(request.userId);
  }

  @Post('addresses')
  @UseGuards(AuthGuard)
  createAddress(@Req() request: { userId: string }, @Body() dto: CreateCustomerAddressDto) {
    return this.authService.createAddress(request.userId, dto);
  }

  @Patch('addresses/:id')
  @UseGuards(AuthGuard)
  updateAddress(@Req() request: { userId: string }, @Param('id') id: string, @Body() dto: UpdateCustomerAddressDto) {
    return this.authService.updateAddress(request.userId, id, dto);
  }

  @Delete('addresses/:id')
  @UseGuards(AuthGuard)
  removeAddress(@Req() request: { userId: string }, @Param('id') id: string) {
    return this.authService.removeAddress(request.userId, id);
  }

  @Get('saved-items')
  @UseGuards(AuthGuard)
  savedItems(@Req() request: { userId: string }) {
    return this.authService.getSavedItems(request.userId);
  }

  @Post('saved-items')
  @UseGuards(AuthGuard)
  addSavedItem(@Req() request: { userId: string }, @Body() dto: CreateSavedItemDto) {
    return this.authService.addSavedItem(request.userId, dto.productId);
  }

  @Delete('saved-items/:id')
  @UseGuards(AuthGuard)
  removeSavedItem(@Req() request: { userId: string }, @Param('id') id: string) {
    return this.authService.removeSavedItem(request.userId, id);
  }

  @Get('payments')
  @UseGuards(AuthGuard)
  payments(@Req() request: { userId: string }) {
    return this.authService.getPayments(request.userId);
  }

  @Post('support')
  @UseGuards(AuthGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  support(@Req() request: { userId: string }, @Body() dto: CustomerSupportDto) {
    return this.authService.createSupportRequest(request.userId, dto);
  }

  @Patch('password')
  @UseGuards(AuthGuard)
  changePassword(
    @Req() request: { userId: string },
    @Body() dto: ChangePasswordDto,
  ) {
    return this.authService.changePassword(request.userId, dto.currentPassword, dto.newPassword);
  }

  @Get('google')
  @UseGuards(PassportAuthGuard('google'))
  googleLogin() {
    // Passport handles the redirect to Google
  }

  @Get('google/callback')
  @UseGuards(PassportAuthGuard('google'))
  async googleCallback(
    @Req() request: {
      user?: { googleId: string; email: string; firstName: string | null; lastName: string | null };
      query?: { state?: string };
    },
    @Res() response: Response,
  ) {
    const frontendUrl = (this.config.get<string>('FRONTEND_URL') ?? 'http://localhost:3000').replace(/\/$/, '');

    const profile = request.user;
    if (!profile?.email) {
      return response.redirect(`${frontendUrl}/login?error=google_failed`);
    }

    // Decode the `next` path carried through OAuth state (Passport wraps our value in its own state object)
    let nextPath = '/account';
    try {
      const rawState = request.query?.state;
      if (rawState) {
        const decoded = JSON.parse(Buffer.from(decodeURIComponent(String(rawState)), 'base64').toString('utf8')) as { next?: string };
        if (typeof decoded.next === 'string' && decoded.next.startsWith('/')) {
          nextPath = decoded.next;
        }
      }
    } catch { /* ignore malformed state — fall back to /account */ }

    let tokens: { accessToken: string; refreshToken: string };
    try {
      tokens = await this.authService.googleAuth(profile);
    } catch {
      return response.redirect(`${frontendUrl}/login?error=google_failed`);
    }

    // Set tokens in a short-lived HttpOnly cookie — never exposed in the URL or browser history.
    // The Next.js /api/auth/google/session route reads and immediately clears this cookie.
    const handoff = Buffer.from(JSON.stringify({ accessToken: tokens.accessToken, refreshToken: tokens.refreshToken, next: nextPath })).toString('base64');
    const isProduction = process.env.NODE_ENV === 'production';
    response.cookie('wildwood_oauth_handoff', handoff, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 60 * 1000, // 60 seconds — just enough to complete the redirect
      path: '/',
    });

    return response.redirect(`${frontendUrl}/api/auth/google/session`);
  }
}