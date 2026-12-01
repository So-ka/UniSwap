import { Controller, Get, Param, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { ContactDetails, RequestsService } from './requests.service';

@Controller('listings/:listingId/contact')
export class ListingContactController {
  constructor(private readonly requestsService: RequestsService) {}

  @Get()
  @UseGuards(SessionAuthGuard)
  async findOne(
    @Param('listingId') listingId: string,
    @Req() request: Request,
  ): Promise<{ contact: ContactDetails }> {
    return this.requestsService.findContact(
      listingId,
      request.session.userId!,
    );
  }
}
