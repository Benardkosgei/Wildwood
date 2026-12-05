import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../../prisma/prisma.service.js';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      adminUserId?: string;
    }>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Bearer access token required');
    }

    let subject: string;
    try {
      const payload = await this.jwt.verifyAsync<{ sub?: string }>(token);
      if (!payload.sub) throw new UnauthorizedException('Invalid access token');
      subject = payload.sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const adminRole = await this.prisma.userRole.findFirst({
      where: {
        userId: subject,
        role: { name: { in: ['SUPER_ADMIN', 'ADMIN', 'STORE_MANAGER'] } },
        user: { status: 'ACTIVE', deletedAt: null },
      },
      select: { userId: true },
    });
    if (!adminRole) throw new ForbiddenException('Administrator access required');
    request.adminUserId = subject;
    return true;
  }
}
