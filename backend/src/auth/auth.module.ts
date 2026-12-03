import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../database/entities/user.entity';
import { AdminGuard } from './admin.guard';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { SessionAuthGuard } from './session-auth.guard';
import { UniversityEmailService } from './university-email.service';

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [AuthController],
  providers: [
    AuthService,
    UniversityEmailService,
    SessionAuthGuard,
    AdminGuard,
  ],
  exports: [AuthService, SessionAuthGuard, AdminGuard],
})
export class AuthModule {}
