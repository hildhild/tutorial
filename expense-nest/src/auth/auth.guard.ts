import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import jwt from 'jsonwebtoken';
import type { Env } from '../config.js';

export type AuthRequest = Request & { userId: number };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Env, true>) {}

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Thiếu access token');
    }

    try {
      const payload = jwt.verify(header.slice(7), this.config.get('JWT_SECRET', { infer: true }), {
        algorithms: ['HS256'],
      }) as jwt.JwtPayload;
      req.userId = Number(payload.sub);
    } catch {
      throw new UnauthorizedException('Access token không hợp lệ hoặc đã hết hạn');
    }
    return true;
  }
}
