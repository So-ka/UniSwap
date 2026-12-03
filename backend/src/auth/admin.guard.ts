import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Request } from 'express';
import { UserRole } from '../database/entities/user.entity';
import { AuthService } from './auth.service';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    if (!request.session.userId) {
      throw new UnauthorizedException('Log in to continue.');
    }

    const user = await this.authService.getById(request.session.userId);

    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Administrator access is required.');
    }

    return true;
  }
}
