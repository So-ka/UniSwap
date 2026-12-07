import {
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import {
  ListingResponse,
  toListingResponse,
} from '../listings/listings.service';
import {
  ListingRequestResponse,
  toListingRequestResponse,
} from '../requests/requests.service';
import { ReservationsService } from './reservations.service';

export interface CancelReservationResponse {
  listing: ListingResponse;
  request: ListingRequestResponse;
}

@Controller('listings/:listingId/reservation')
export class ReservationsController {
  constructor(private readonly reservationsService: ReservationsService) {}

  @Post('cancel')
  @UseGuards(SessionAuthGuard)
  @HttpCode(HttpStatus.OK)
  async cancel(
    @Param('listingId') listingId: string,
    @Req() request: Request,
  ): Promise<CancelReservationResponse> {
    const result = await this.reservationsService.cancel(
      listingId,
      request.session.userId!,
    );

    return {
      listing: toListingResponse(result.listing),
      request: toListingRequestResponse(result.request),
    };
  }
}
