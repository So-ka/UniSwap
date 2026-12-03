import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateReportDto } from './dto/create-report.dto';
import { ReportResponse, ReportsService } from './reports.service';

@Controller('listings/:listingId/reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Post()
  @UseGuards(SessionAuthGuard)
  async create(
    @Param('listingId') listingId: string,
    @Body() input: CreateReportDto,
    @Req() request: Request,
  ): Promise<{ report: ReportResponse }> {
    const report = await this.reportsService.create(
      listingId,
      request.session.userId!,
      input,
    );
    return { report };
  }
}
