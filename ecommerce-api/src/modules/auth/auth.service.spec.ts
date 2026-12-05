import { BadRequestException, ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService', () => {
  const userId = 'customer-user';
  const currentPassword = 'Current-password-1!';
  let currentPasswordHash: string;
  let prisma: {
    user: {
      findUnique: ReturnType<typeof vi.fn>;
      findFirst: ReturnType<typeof vi.fn>;
      create: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
    };
    refreshToken: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      update: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    passwordResetToken: {
      create: ReturnType<typeof vi.fn>;
      findUnique: ReturnType<typeof vi.fn>;
      updateMany: ReturnType<typeof vi.fn>;
    };
    $transaction: ReturnType<typeof vi.fn>;
  };
  let jwt: { signAsync: ReturnType<typeof vi.fn> };
  let service: AuthService;

  beforeEach(async () => {
    currentPasswordHash = await argon2.hash(currentPassword);
    prisma = {
      user: {
        findUnique: vi.fn().mockResolvedValue({
          id: userId,
          email: 'customer@example.com',
          phone: null,
          status: 'ACTIVE',
          deletedAt: null,
          passwordHash: currentPasswordHash,
          profile: { firstName: 'Jane', lastName: 'Doe' },
        }),
        findFirst: vi.fn(),
        create: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
      },
      refreshToken: {
        create: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn(),
        update: vi.fn().mockResolvedValue({}),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      passwordResetToken: {
        create: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn(),
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      $transaction: vi.fn(async (operations: Promise<unknown>[]) => Promise.all(operations)),
    };
    jwt = {
      signAsync: vi.fn().mockResolvedValue('signed-access-jwt'),
    };
    service = new AuthService(prisma as unknown as PrismaService, jwt as unknown as JwtService);
  });

  it('registers a customer, stores a hashed refresh token, and returns session tokens', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    prisma.user.create.mockResolvedValueOnce({
      id: 'new-user',
      email: 'new@example.com',
      phone: '+254700000000',
      status: 'ACTIVE',
      profile: { firstName: 'Amina', lastName: 'Kariuki' },
    });

    const result = await service.register({
      email: 'New@Example.com',
      password: currentPassword,
      firstName: 'Amina',
      lastName: 'Kariuki',
      phone: '+254700000000',
    });

    expect(result.accessToken).toBe('signed-access-jwt');
    expect(result.refreshToken).toMatch(/^[a-f0-9]{96}$/);
    expect(result.user.email).toBe('new@example.com');
    expect(result.user.firstName).toBe('Amina');
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(1);
    const createdRefresh = prisma.refreshToken.create.mock.calls[0][0].data;
    expect(createdRefresh.tokenHash).toBe(
      createHash('sha256').update(result.refreshToken).digest('hex'),
    );
  });

  it('rejects duplicate email registration', async () => {
    await expect(
      service.register({ email: 'customer@example.com', password: currentPassword }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in active users with valid credentials and rotates refresh tokens', async () => {
    const loginResult = await service.login('Customer@Example.com', currentPassword);
    expect(loginResult.accessToken).toBe('signed-access-jwt');
    expect(loginResult.refreshToken).toMatch(/^[a-f0-9]{96}$/);

    const rawRefresh = 'a'.repeat(96);
    prisma.refreshToken.findUnique.mockResolvedValueOnce({
      id: 'rt-1',
      userId,
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: userId,
        email: 'customer@example.com',
        phone: null,
        status: 'ACTIVE',
        deletedAt: null,
        profile: { firstName: 'Jane', lastName: 'Doe' },
      },
    });

    const refreshed = await service.refresh(rawRefresh);
    expect(refreshed.accessToken).toBe('signed-access-jwt');
    expect(refreshed.refreshToken).not.toBe(rawRefresh);
    expect(prisma.refreshToken.update).toHaveBeenCalledTimes(1);
    expect(prisma.refreshToken.create).toHaveBeenCalledTimes(2);
  });

  it('revokes all user refresh tokens if a revoked token is reused', async () => {
    prisma.refreshToken.findUnique.mockResolvedValueOnce({
      id: 'rt-revoked',
      userId,
      revokedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: userId,
        email: 'customer@example.com',
        phone: null,
        status: 'ACTIVE',
        deletedAt: null,
        profile: null,
      },
    });

    await expect(service.refresh('b'.repeat(96))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledWith({
      where: { userId, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it('returns a generic response for forgotPassword even when the email does not exist', async () => {
    prisma.user.findUnique.mockResolvedValueOnce(null);
    const result = await service.forgotPassword('missing@example.com');
    expect(result.message).toContain('If an account exists');
    expect(prisma.passwordResetToken.create).not.toHaveBeenCalled();
  });

  it('resets password with a valid token and revokes active refresh tokens', async () => {
    const rawToken = 'c'.repeat(64);
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      id: 'prt-1',
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: userId,
        passwordHash: currentPasswordHash,
        status: 'ACTIVE',
        deletedAt: null,
      },
    });

    const result = await service.resetPassword(rawToken, 'Brand-new-password-2!');
    expect(result.message).toContain('password has been reset');
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
    expect(prisma.passwordResetToken.updateMany).toHaveBeenCalledTimes(1);
    expect(prisma.refreshToken.updateMany).toHaveBeenCalledTimes(1);
  });

  it('rejects expired or used password reset tokens', async () => {
    prisma.passwordResetToken.findUnique.mockResolvedValueOnce({
      id: 'prt-expired',
      usedAt: null,
      expiresAt: new Date(Date.now() - 1_000),
      user: {
        id: userId,
        passwordHash: currentPasswordHash,
        status: 'ACTIVE',
        deletedAt: null,
      },
    });

    await expect(
      service.resetPassword('d'.repeat(64), 'Brand-new-password-2!'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('updates the password only after verifying the current password', async () => {
    await expect(
      service.changePassword(userId, currentPassword, 'Different-password-2!'),
    ).resolves.toEqual({ message: 'Password updated' });
    expect(prisma.user.update).toHaveBeenCalledTimes(1);
  });

  it('rejects an incorrect current password without updating the account', async () => {
    await expect(
      service.changePassword(userId, 'incorrect-password', 'Different-password-2!'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('rejects reusing the current password', async () => {
    await expect(
      service.changePassword(userId, currentPassword, currentPassword),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
