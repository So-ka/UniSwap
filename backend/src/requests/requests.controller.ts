import {
  Body,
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
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateListingRequestDto } from './dto/create-listing-request.dto';
import {
  AcceptListingRequestResponse,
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

  @Post(':requestId/accept')
  @UseGuards(SessionAuthGuard)
  @HttpCode(HttpStatus.OK)
  async accept(
    @Param('listingId') listingId: string,
    @Param('requestId') requestId: string,
    @Req() request: Request,
  ): Promise<AcceptListingRequestResponse> {
    return this.requestsService.accept(
      listingId,
      requestId,
      request.session.userId!,
    );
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
