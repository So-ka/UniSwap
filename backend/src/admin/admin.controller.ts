import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { AdminGuard } from '../auth/admin.guard';
import {
  AdminReportResponse,
  AdminService,
  ModerationActionResponse,
} from './admin.service';

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @Get('reports')
  async listReports(): Promise<{ items: AdminReportResponse[] }> {
    return { items: await this.adminService.findPendingReports() };
  }

  @Get('actions')
  async listActions(): Promise<{ items: ModerationActionResponse[] }> {
    return { items: await this.adminService.findActions() };
  }

  @Post('reports/:id/remove-listing')
  @HttpCode(HttpStatus.OK)
  async removeListing(
    @Param('id') id: string,
    @Req() request: Request,
  ): Promise<{ action: ModerationActionResponse }> {
    return {
      action: await this.adminService.removeListing(id, request.session.userId!),
    };
  }

  @Post('reports/:id/suspend-owner')
  @HttpCode(HttpStatus.OK)
  async suspendOwner(
    @Param('id') id: string,
    @Req() request: Request,
  ): Promise<{ action: ModerationActionResponse }> {
    return {
      action: await this.adminService.suspendOwner(id, request.session.userId!),
    };
  }

  @Post('reports/:id/dismiss')
  @HttpCode(HttpStatus.OK)
  async dismiss(
    @Param('id') id: string,
    @Req() request: Request,
  ): Promise<{ action: ModerationActionResponse }> {
    return {
      action: await this.adminService.dismissReport(
        id,
        request.session.userId!,
      ),
    };
  }
}
