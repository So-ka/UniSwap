import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ListingReport } from '../database/entities/listing-report.entity';
import { ModerationAction } from '../database/entities/moderation-action.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [TypeOrmModule.forFeature([ListingReport, ModerationAction]), AuthModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
