import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateListingRequestDto } from './dto/create-listing-request.dto';
import {
  ListingRequestResponse,
  RequestsService,
} from './requests.service';

@Controller('listings/:listingId/requests')
export class RequestsController {
  constructor(private readonly requestsService: RequestsService) {}

  @Post()
  @UseGuards(SessionAuthGuard)
  async create(
    @Param('listingId') listingId: string,
    @Body() input: CreateListingRequestDto,
    @Req() request: Request,
  ): Promise<{ request: ListingRequestResponse }> {
    const listingRequest = await this.requestsService.create(
      listingId,
      request.session.userId!,
      input,
    );
    return { request: listingRequest };
  }

  @Get()
  @UseGuards(SessionAuthGuard)
  async list(
    @Param('listingId') listingId: string,
    @Req() request: Request,
  ): Promise<{ items: ListingRequestResponse[] }> {
    return {
      items: await this.requestsService.findForOwner(
        listingId,
        request.session.userId!,
      ),
    };
  }
}
