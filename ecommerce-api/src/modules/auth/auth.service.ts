import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import nodemailer from 'nodemailer';
import { PrismaService } from '../../prisma/prisma.service.js';
import { CreateAuthDto } from './dto/create-auth.dto.js';
import { UpdateProfileDto } from './dto/auth-actions.dto.js';
import {
  CreateCustomerAddressDto,
  CustomerSupportDto,
  UpdateCustomerAddressDto,
} from './dto/customer-account.dto.js';

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const PASSWORD_RESET_TTL_MS = 30 * 60 * 1000;

type UserWithProfile = {
  id: string;
  email: string;
  phone: string | null;
  status: string;
  passwordChangedAt?: Date | null;
  profile?: {
    firstName: string | null;
    lastName: string | null;
  } | null;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: CreateAuthDto) {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone?.trim() || undefined;
    const firstName = dto.firstName?.trim() || null;
    const lastName = dto.lastName?.trim() || null;

    const passwordHash = await argon2.hash(dto.password);
    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          phone,
          passwordHash,
          profile: {
            create: { firstName, lastName },
          },
        },
        select: {
          id: true,
          email: true,
          phone: true,
          status: true,
          passwordChangedAt: true,
          profile: { select: { firstName: true, lastName: true } },
        },
      });
      return this.issueSessionTokens(user);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Email or phone number is already registered');
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        phone: true,
        status: true,
        deletedAt: true,
        passwordHash: true,
        passwordChangedAt: true,
        profile: { select: { firstName: true, lastName: true } },
      },
    });

    // Check account state before the expensive argon2 verify (Gap 6)
    if (!user || user.deletedAt || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid credentials');
    }
    if (!user.passwordHash || !(await argon2.verify(user.passwordHash, password))) {
      throw new UnauthorizedException('Invalid credentials');
    }

    return this.issueSessionTokens(user);
  }

  async refresh(rawRefreshToken: string) {
    const tokenHash = this.hashToken(rawRefreshToken.trim());
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            phone: true,
            status: true,
            deletedAt: true,
            passwordChangedAt: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        },
      },
    });

    if (!stored) {
      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    if (stored.revokedAt) {
      // Reuse of a rotated/revoked refresh token: revoke all active sessions for safety.
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    if (
      stored.expiresAt <= new Date() ||
      stored.user.deletedAt ||
      stored.user.status !== 'ACTIVE'
    ) {
      await this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      });
      throw new UnauthorizedException('Session expired. Please sign in again.');
    }

    const nextRefreshToken = randomBytes(48).toString('hex');
    const nextTokenHash = this.hashToken(nextRefreshToken);
    const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId: stored.user.id,
          tokenHash: nextTokenHash,
          expiresAt,
        },
      }),
    ]);

    return {
      user: this.formatUser(stored.user),
      accessToken: await this.accessToken(stored.user.id, stored.user.email, stored.user.passwordChangedAt),
      refreshToken: nextRefreshToken,
    };
  }

  async logout(rawRefreshToken?: string) {
    const token = rawRefreshToken?.trim();
    if (token) {
      await this.prisma.refreshToken.updateMany({
        where: { tokenHash: this.hashToken(token), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    return { message: 'Signed out' };
  }

  async forgotPassword(email: string) {
    const normalizedEmail = email.trim().toLowerCase();
    const genericResponse = {
      message: 'If an account exists for that email address, we have sent password reset instructions.',
    };

    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        status: true,
        deletedAt: true,
        profile: { select: { firstName: true } },
      },
    });
    if (!user || user.deletedAt || user.status !== 'ACTIVE') {
      return genericResponse;
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);

    await this.prisma.$transaction([
      this.prisma.passwordResetToken.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      this.prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      }),
    ]);

    const resetUrl = `${this.frontendBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
    await this.deliverPasswordResetEmail(
      user.email,
      user.profile?.firstName ?? null,
      resetUrl,
    );

    return genericResponse;
  }

  async resetPassword(rawToken: string, newPassword: string) {
    const tokenHash = this.hashToken(rawToken.trim());
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: {
            id: true,
            passwordHash: true,
            status: true,
            deletedAt: true,
          },
        },
      },
    });

    if (
      !record ||
      record.usedAt !== null ||
      record.expiresAt <= new Date() ||
      record.user.deletedAt ||
      record.user.status !== 'ACTIVE'
    ) {
      throw new BadRequestException('Reset link is invalid or has expired. Please request a new one.');
    }

    if (record.user.passwordHash && await argon2.verify(record.user.passwordHash, newPassword)) {
      throw new BadRequestException('New password must be different from your current password');
    }

    const passwordHash = await argon2.hash(newPassword);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.user.id },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.updateMany({
        where: { userId: record.user.id, usedAt: null },
        data: { usedAt: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: record.user.id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    return { message: 'Your password has been reset. You can now sign in.' };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, status: 'ACTIVE', deletedAt: null },
      select: {
        id: true,
        email: true,
        phone: true,
        status: true,
        createdAt: true,
        passwordHash: true,
        googleId: true,
        profile: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            _count: { select: { orders: true } },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('Account not found');

    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      status: user.status,
      createdAt: user.createdAt,
      firstName: user.profile?.firstName ?? null,
      lastName: user.profile?.lastName ?? null,
      ordersCount: user.profile?._count.orders ?? 0,
      hasPassword: user.passwordHash !== null,
      hasGoogleAccount: user.googleId !== null,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const firstName = dto.firstName !== undefined ? dto.firstName.trim() || null : undefined;
    const lastName = dto.lastName !== undefined ? dto.lastName.trim() || null : undefined;
    const phone = dto.phone !== undefined ? dto.phone.trim() || null : undefined;

    if (firstName === undefined && lastName === undefined && phone === undefined) {
      throw new BadRequestException('Provide at least one profile field to update');
    }

    try {
      await this.prisma.$transaction(async (transaction) => {
        if (phone !== undefined) {
          await transaction.user.update({
            where: { id: userId },
            data: { phone },
          });
        }
        if (firstName !== undefined || lastName !== undefined) {
          await transaction.customerProfile.upsert({
            where: { userId },
            update: {
              ...(firstName !== undefined ? { firstName } : {}),
              ...(lastName !== undefined ? { lastName } : {}),
            },
            create: {
              userId,
              firstName: firstName ?? null,
              lastName: lastName ?? null,
            },
          });
        }
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('That phone number is already assigned to another account');
      }
      throw error;
    }

    return this.getProfile(userId);
  }

  async getOrders(userId: string) {
    return this.prisma.order.findMany({
      where: {
        customer: { is: { userId } },
      },
      select: {
        id: true,
        orderNumber: true,
        status: true,
        currency: true,
        payableTotal: true,
        createdAt: true,
        _count: { select: { items: true } },
        items: {
          take: 3,
          select: {
            id: true,
            name: true,
            quantity: true,
            product: {
              select: {
                images: {
                  take: 1,
                  orderBy: { sortOrder: 'asc' },
                  select: { url: true, altText: true },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async getOrder(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: { id: orderId, customer: { is: { userId } } },
      include: {
        items: { select: { id: true, name: true, quantity: true, unitPrice: true, total: true, product: { select: { slug: true, images: { take: 1, orderBy: { sortOrder: 'asc' }, select: { url: true } } } } } },
        addresses: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
        payments: { select: { id: true, reference: true, channel: true, amount: true, currency: true, status: true, createdAt: true }, orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    return order;
  }

  async getSupportTickets(userId: string) {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) return [];
    return this.prisma.customerSupportTicket.findMany({ where: { customerId: profile.id }, orderBy: { createdAt: 'desc' } });
  }

  getAllSupportTickets() {
    return this.prisma.customerSupportTicket.findMany({
      include: { customer: { select: { firstName: true, lastName: true, user: { select: { email: true } } } } },
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
    });
  }

  async updateSupportTicket(ticketId: string, dto: { response?: string; status?: string }) {
    const allowedStatuses = ['OPEN', 'IN_PROGRESS', 'CLOSED'];
    if (dto.status && !allowedStatuses.includes(dto.status)) throw new BadRequestException('Invalid support ticket status');
    const current = await this.prisma.customerSupportTicket.findUnique({ where: { id: ticketId }, select: { id: true } });
    if (!current) throw new NotFoundException('Support request not found');
    return this.prisma.customerSupportTicket.update({
      where: { id: ticketId },
      data: { ...(dto.response !== undefined ? { response: dto.response.trim() || null } : {}), ...(dto.status ? { status: dto.status } : {}) },
    });
  }

  async getAddresses(userId: string) {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });
    return this.prisma.address.findMany({
      where: { customerId: profile.id },
      orderBy: [{ isDefault: 'desc' }, { type: 'asc' }, { recipient: 'asc' }],
    });
  }

  async createAddress(userId: string, dto: CreateCustomerAddressDto) {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
      select: { id: true },
    });
    return this.prisma.$transaction(async (transaction) => {
      if (dto.isDefault) {
        await transaction.address.updateMany({ where: { customerId: profile.id, type: dto.type }, data: { isDefault: false } });
      }
      return transaction.address.create({
        data: {
          ...dto,
          customerId: profile.id,
          recipient: dto.recipient.trim(),
          phone: dto.phone.trim(),
          line1: dto.line1.trim(),
          line2: dto.line2?.trim() || null,
          county: dto.county.trim(),
          town: dto.town.trim(),
          estate: dto.estate?.trim() || null,
          postalCode: dto.postalCode?.trim() || null,
        },
      });
    });
  }

  async updateAddress(userId: string, addressId: string, dto: UpdateCustomerAddressDto) {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new NotFoundException('Address not found');
    const address = await this.prisma.address.findFirst({ where: { id: addressId, customerId: profile.id }, select: { id: true, type: true } });
    if (!address) throw new NotFoundException('Address not found');
    return this.prisma.$transaction(async (transaction) => {
      if (dto.isDefault) {
        await transaction.address.updateMany({ where: { customerId: profile.id, type: dto.type ?? address.type }, data: { isDefault: false } });
      }
      return transaction.address.update({
        where: { id: addressId },
        data: {
          ...dto,
          ...(dto.recipient !== undefined ? { recipient: dto.recipient.trim() } : {}),
          ...(dto.phone !== undefined ? { phone: dto.phone.trim() } : {}),
          ...(dto.line1 !== undefined ? { line1: dto.line1.trim() } : {}),
          ...(dto.line2 !== undefined ? { line2: dto.line2?.trim() || null } : {}),
          ...(dto.county !== undefined ? { county: dto.county.trim() } : {}),
          ...(dto.town !== undefined ? { town: dto.town.trim() } : {}),
          ...(dto.estate !== undefined ? { estate: dto.estate?.trim() || null } : {}),
          ...(dto.postalCode !== undefined ? { postalCode: dto.postalCode?.trim() || null } : {}),
        },
      });
    });
  }

  async removeAddress(userId: string, addressId: string) {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new NotFoundException('Address not found');
    const result = await this.prisma.address.deleteMany({ where: { id: addressId, customerId: profile.id } });
    if (!result.count) throw new NotFoundException('Address not found');
    return { id: addressId };
  }

  async getSavedItems(userId: string) {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) return [];
    const wishlist = await this.prisma.wishlist.findUnique({
      where: { customerId: profile.id },
      include: {
        items: {
          where: { product: { status: 'ACTIVE', deletedAt: null } },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                regularPrice: true,
                salePrice: true,
                images: { orderBy: { sortOrder: 'asc' }, take: 1, select: { url: true, altText: true } },
                category: { select: { name: true, slug: true } },
              },
            },
          },
          orderBy: { id: 'desc' },
        },
      },
    });
    return wishlist?.items ?? [];
  }

  async addSavedItem(userId: string, productId: string) {
    const product = await this.prisma.product.findFirst({
      where: { id: productId, status: 'ACTIVE', deletedAt: null },
      select: { id: true },
    });
    if (!product) throw new NotFoundException('Product is not available');
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId }, create: { userId }, update: {}, select: { id: true },
    });
    const wishlist = await this.prisma.wishlist.upsert({
      where: { customerId: profile.id },
      create: { customerId: profile.id },
      update: {},
      select: { id: true },
    });
    return this.prisma.wishlistItem.upsert({
      where: { wishlistId_productId: { wishlistId: wishlist.id, productId } },
      create: { wishlistId: wishlist.id, productId },
      update: {},
      include: { product: { select: { id: true, name: true, slug: true } } },
    });
  }

  async removeSavedItem(userId: string, itemId: string) {
    const profile = await this.prisma.customerProfile.findUnique({ where: { userId }, select: { id: true } });
    if (!profile) throw new NotFoundException('Saved item not found');
    const wishlist = await this.prisma.wishlist.findUnique({ where: { customerId: profile.id }, select: { id: true } });
    if (!wishlist) throw new NotFoundException('Saved item not found');
    const result = await this.prisma.wishlistItem.deleteMany({ where: { id: itemId, wishlistId: wishlist.id } });
    if (!result.count) throw new NotFoundException('Saved item not found');
    return { id: itemId };
  }

  async getPayments(userId: string) {
    return this.prisma.payment.findMany({
      where: { order: { customer: { is: { userId } } } },
      select: {
        id: true,
        reference: true,
        channel: true,
        amount: true,
        currency: true,
        status: true,
        createdAt: true,
        order: { select: { id: true, orderNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSupportRequest(userId: string, dto: CustomerSupportDto) {
    const profile = await this.prisma.customerProfile.upsert({
      where: { userId }, create: { userId }, update: {}, select: { id: true },
    });
    const ticket = await this.prisma.customerSupportTicket.create({
      data: { customerId: profile.id, subject: dto.subject.trim(), message: dto.message.trim() },
    });
    return { id: ticket.id, message: 'Your support request has been received and saved to your account.' };
  }
  async changePassword(userId: string, currentPassword: string, newPassword: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, passwordHash: true },
    });
    if (!user) throw new NotFoundException('Account not found');
    if (!user.passwordHash || !(await argon2.verify(user.passwordHash, currentPassword))) {
      throw new UnauthorizedException('Current password is incorrect');
    }
    if (user.passwordHash && await argon2.verify(user.passwordHash, newPassword)) {
      throw new BadRequestException('New password must be different from the current password');
    }

    const now = new Date();
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: await argon2.hash(newPassword), passwordChangedAt: now },
    });
    await this.prisma.refreshToken.updateMany({
      where: { userId: user.id, revokedAt: null },
      data: { revokedAt: now },
    });
    return { message: 'Password updated' };
  }

  async assignAdminRole(dto: { email: string; role: 'ADMIN' | 'STORE_MANAGER' | 'SUPER_ADMIN' }) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true, email: true },
    });
    if (!user) throw new NotFoundException('User not found');

    // Upsert the Role record
    const role = await this.prisma.role.upsert({
      where: { name: dto.role },
      create: { name: dto.role },
      update: {},
      select: { id: true, name: true },
    });

    // Upsert the UserRole record
    await this.prisma.userRole.upsert({
      where: { userId_roleId: { userId: user.id, roleId: role.id } },
      create: { userId: user.id, roleId: role.id },
      update: {},
    });

    return this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        id: true,
        email: true,
        status: true,
        roles: {
          include: { role: { select: { id: true, name: true } } },
        },
      },
    });
  }

  listAdminUsers() {
    return this.prisma.user.findMany({
      where: {
        roles: {
          some: {
            role: { name: { in: ['SUPER_ADMIN', 'ADMIN', 'STORE_MANAGER'] } },
          },
        },
        deletedAt: null,
      },
      select: {
        id: true,
        email: true,
        status: true,
        createdAt: true,
        profile: { select: { firstName: true, lastName: true } },
        roles: {
          include: { role: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  private async issueSessionTokens(user: UserWithProfile) {
    const refreshToken = randomBytes(48).toString('hex');
    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
      },
    });

    return {
      user: this.formatUser(user),
      accessToken: await this.accessToken(user.id, user.email, user.passwordChangedAt),
      refreshToken,
    };
  }

  /**
   * Find or create a user via Google OAuth, then issue session tokens.
   * No password is required — the Google ID is the credential.
   */
  async googleAuth(profile: { googleId: string; email: string; firstName: string | null; lastName: string | null }) {
    const email = profile.email.trim().toLowerCase();

    let user = await this.prisma.user.findFirst({
      where: { OR: [{ googleId: profile.googleId }, { email }] },
      select: {
        id: true, email: true, phone: true, status: true, deletedAt: true,
        googleId: true, passwordChangedAt: true,
        profile: { select: { firstName: true, lastName: true } },
      },
    });

    if (user) {
      if (user.deletedAt || user.status !== 'ACTIVE') {
        throw new UnauthorizedException('This account is not active.');
      }
      if (!user.googleId) {
        await this.prisma.user.update({ where: { id: user.id }, data: { googleId: profile.googleId } });
      }
    } else {
      try {
        user = await this.prisma.user.create({
          data: {
            email,
            googleId: profile.googleId,
            passwordHash: null,
            profile: {
              create: {
                firstName: profile.firstName,
                lastName: profile.lastName,
              },
            },
          },
          select: {
            id: true, email: true, phone: true, status: true, deletedAt: true,
            googleId: true, passwordChangedAt: true,
            profile: { select: { firstName: true, lastName: true } },
          },
        });
      } catch (error) {
        // Concurrent sign-in race: another request created this user between our findFirst and create
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
          const existing = await this.prisma.user.findFirst({
            where: { OR: [{ googleId: profile.googleId }, { email }] },
            select: {
              id: true, email: true, phone: true, status: true, deletedAt: true,
              googleId: true, passwordChangedAt: true,
              profile: { select: { firstName: true, lastName: true } },
            },
          });
          if (!existing) throw new ConflictException('Account creation conflict. Please try again.');
          if (existing.deletedAt || existing.status !== 'ACTIVE') {
            throw new UnauthorizedException('This account is not active.');
          }
          user = existing;
        } else {
          throw error;
        }
      }
    }

    return this.issueSessionTokens(user);
  }

  private formatUser(user: UserWithProfile) {
    return {
      id: user.id,
      email: user.email,
      phone: user.phone,
      status: user.status,
      firstName: user.profile?.firstName ?? null,
      lastName: user.profile?.lastName ?? null,
    };
  }

  private accessToken(id: string, email: string, passwordChangedAt?: Date | null) {
    return this.jwt.signAsync({
      sub: id,
      email,
      // Embed password-change epoch so guards can reject tokens issued before a password change.
      ...(passwordChangedAt ? { pwdv: Math.floor(passwordChangedAt.getTime() / 1000) } : {}),
    });
  }

  private hashToken(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private frontendBaseUrl() {
    const configured = process.env.FRONTEND_URL?.trim();
    if (configured) return configured.replace(/\/$/, '');
    const firstOrigin = process.env.CORS_ORIGINS?.split(',')[0]?.trim();
    return (firstOrigin || 'http://localhost:3000').replace(/\/$/, '');
  }

  private async deliverPasswordResetEmail(
    email: string,
    firstName: string | null,
    resetUrl: string,
  ) {
    const host = process.env.SMTP_HOST?.trim();
    const port = Number(process.env.SMTP_PORT);
    const secureValue = process.env.SMTP_SECURE?.trim().toLowerCase();
    const user = process.env.SMTP_USER?.trim();
    const password = process.env.SMTP_PASSWORD;
    const from = process.env.SMTP_FROM?.trim();

    if (
      !host ||
      !Number.isInteger(port) ||
      port < 1 ||
      port > 65535 ||
      !['true', 'false'].includes(secureValue ?? '') ||
      !user ||
      !password ||
      !from
    ) {
      if (process.env.NODE_ENV === 'production') {
        this.logger.error('Password reset email requested, but SMTP configuration is incomplete.');
      } else {
        this.logger.warn(`SMTP not configured. Password reset link for ${email}: ${resetUrl}`);
      }
      return;
    }

    const transport = nodemailer.createTransport({
      host,
      port,
      secure: secureValue === 'true',
      auth: { user, pass: password },
    });

    const greeting = firstName ? `Hi ${firstName},` : 'Hello,';
    try {
      await transport.sendMail({
        from,
        to: email,
        subject: 'Reset your Wildwood password',
        text: [
          greeting,
          '',
          'We received a request to reset the password for your Wildwood account.',
          'Open the link below within 30 minutes to choose a new password:',
          resetUrl,
          '',
          'If you did not request a password reset, you can safely ignore this email.',
        ].join('\n'),
      });
    } catch (error) {
      this.logger.error(
        `Could not deliver password reset email to ${email}.`,
        error instanceof Error ? error.stack : undefined,
      );
    } finally {
      transport.close();
    }
  }
}
