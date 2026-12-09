import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma/prisma.service.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      userId?: string;
      userEmail?: string;
    }>();
    const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('Bearer access token required');
    }

    let subject: string;
    let tokenIssuedAt: number | undefined;
    try {
      const payload = await this.jwt.verifyAsync<{ sub?: string; iat?: number; pwdv?: number }>(token);
      if (!payload.sub) throw new UnauthorizedException('Invalid access token');
      subject = payload.sub;
      // pwdv is the password-change epoch embedded at sign time; fall back to iat
      tokenIssuedAt = payload.pwdv ?? payload.iat;
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const user = await this.prisma.user.findFirst({
      where: { id: subject, status: 'ACTIVE', deletedAt: null },
      select: { id: true, email: true, passwordChangedAt: true },
    });
    if (!user) {
      throw new UnauthorizedException('Account is inactive or unavailable');
    }

    // Reject tokens that were issued before the most recent password change.
    if (user.passwordChangedAt && tokenIssuedAt !== undefined) {
      const changedAtEpoch = Math.floor(user.passwordChangedAt.getTime() / 1000);
      if (tokenIssuedAt < changedAtEpoch) {
        throw new UnauthorizedException('Your session has expired. Please sign in again.');
      }
    }

    request.userId = user.id;
    request.userEmail = user.email;
    return true;
  }
}
