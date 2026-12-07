import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, QueryFailedError, Repository } from 'typeorm';
import {
  ListingRequest,
  ListingRequestStatus,
} from '../database/entities/listing-request.entity';
import { Listing, ListingStatus } from '../database/entities/listing.entity';
import { ReservationsService } from '../reservations/reservations.service';
import { CreateListingRequestDto } from './dto/create-listing-request.dto';

export interface ListingRequestResponse {
  id: string;
  listingId: string;
  requesterId: string;
  requesterName: string;
  contactEmail: string | null;
  message: string;
  status: ListingRequestStatus;
  expiresAt: Date | null;
  createdAt: Date;
}

export interface ContactDetails {
  name: string;
  email: string;
}

export interface AcceptListingRequestResponse {
  request: ListingRequestResponse;
  contact: ContactDetails;
}

const ACTIVE_REQUEST_EXISTS =
  'You already have an active request for this listing.';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    /unique constraint/i.test(error.message)
  );
}

@Injectable()
export class RequestsService {
  constructor(
    @InjectRepository(ListingRequest)
    private readonly requests: Repository<ListingRequest>,
    @InjectRepository(Listing)
    private readonly listings: Repository<Listing>,
    private readonly reservations: ReservationsService,
  ) {}

  async create(
    listingId: string,
    requesterId: string,
    input: CreateListingRequestDto,
  ): Promise<ListingRequestResponse> {
    await this.reservations.expireOverdue();
    const listing = await this.findListing(listingId);

    if (listing.ownerId === requesterId) {
      throw new ForbiddenException('You cannot request your own listing.');
    }

    if (listing.status !== ListingStatus.AVAILABLE) {
      throw new ConflictException(
        listing.status === ListingStatus.RESERVED
          ? 'This item is already reserved.'
          : 'This listing is no longer accepting requests.',
      );
    }

    const activeRequest = await this.requests.findOne({
      where: {
        listingId,
        requesterId,
        status: ListingRequestStatus.PENDING,
      },
    });

    if (activeRequest) {
      throw new ConflictException(ACTIVE_REQUEST_EXISTS);
    }

    const request = this.requests.create({
      listingId,
      requesterId,
      message: input.message,
      status: ListingRequestStatus.PENDING,
    });

    try {
      const saved = await this.requests.save(request);
      const withRequester = await this.requests.findOneOrFail({
        where: { id: saved.id },
        relations: { requester: true },
      });
      return toListingRequestResponse(withRequester);
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(ACTIVE_REQUEST_EXISTS);
      }
      throw error;
    }
  }

  async accept(
    listingId: string,
    requestId: string,
    ownerId: string,
  ): Promise<AcceptListingRequestResponse> {
    await this.reservations.expireOverdue();

    try {
      return await this.requests.manager.transaction(async (manager) => {
        const listing = await manager.findOne(Listing, {
          where: { id: listingId },
          relations: { owner: true },
        });

        if (!listing) {
          throw new NotFoundException('Listing not found.');
        }
        if (listing.ownerId !== ownerId) {
          throw new ForbiddenException(
            'Only the owner can accept requests for this listing.',
          );
        }

        const request = await manager.findOne(ListingRequest, {
          where: { id: requestId, listingId },
        });

        if (!request) {
          throw new NotFoundException('Request not found.');
        }
        if (listing.status !== ListingStatus.AVAILABLE) {
          throw new ConflictException(
            listing.status === ListingStatus.RESERVED
              ? 'This item is already reserved.'
              : 'This listing is no longer available.',
          );
        }
        if (request.status !== ListingRequestStatus.PENDING) {
          throw new ConflictException('This request has already been handled.');
        }

        await manager.update(
          ListingRequest,
          {
            listingId,
            status: ListingRequestStatus.PENDING,
            id: Not(request.id),
          },
          { status: ListingRequestStatus.DECLINED },
        );

        request.status = ListingRequestStatus.ACCEPTED;
        request.expiresAt = this.reservations.getExpiryDate();
        const accepted = await manager.save(request);

        listing.status = ListingStatus.RESERVED;
        await manager.save(listing);

        const acceptedWithRequester = await manager.findOneOrFail(
          ListingRequest,
          {
            where: { id: accepted.id },
            relations: { requester: true },
          },
        );

        return {
          request: toListingRequestResponse(acceptedWithRequester),
          contact: {
            name: acceptedWithRequester.requester.name,
            email: acceptedWithRequester.requester.email,
          },
        };
      });
    } catch (error: unknown) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('This item is already reserved.');
      }
      throw error;
    }
  }

  async findContact(
    listingId: string,
    viewerId: string,
  ): Promise<{ contact: ContactDetails }> {
    await this.reservations.expireOverdue();
    const listing = await this.listings.findOne({
      where: { id: listingId },
      relations: { owner: true },
    });

    if (!listing) {
      throw new NotFoundException('Listing not found.');
    }

    const accepted = await this.requests.findOne({
      where: {
        listingId,
        status: ListingRequestStatus.ACCEPTED,
      },
      relations: { requester: true },
    });

    if (listing.ownerId === viewerId) {
      if (!accepted) {
        throw new NotFoundException('No request has been accepted yet.');
      }

      return {
        contact: {
          name: accepted.requester.name,
          email: accepted.requester.email,
        },
      };
    }

    if (!accepted || accepted.requesterId !== viewerId) {
      throw new ForbiddenException(
        'Contact details are shared only after a request is accepted.',
      );
    }

    return {
      contact: {
        name: listing.owner.name,
        email: listing.owner.email,
      },
    };
  }

  async findForOwner(
    listingId: string,
    ownerId: string,
  ): Promise<ListingRequestResponse[]> {
    await this.reservations.expireOverdue();
    const listing = await this.findListing(listingId);

    if (listing.ownerId !== ownerId) {
      throw new ForbiddenException(
        'Only the owner can view requests for this listing.',
      );
    }

    const items = await this.requests.find({
      where: { listingId },
      relations: { requester: true },
      order: { createdAt: 'DESC', id: 'DESC' },
    });

    return items.map(toListingRequestResponse);
  }

  private async findListing(id: string): Promise<Listing> {
    const listing = await this.listings.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException('Listing not found.');
    }

    return listing;
  }
}

export function toListingRequestResponse(
  request: ListingRequest,
): ListingRequestResponse {
  return {
    id: request.id,
    listingId: request.listingId,
    requesterId: request.requesterId,
    requesterName: request.requester.name,
    contactEmail:
      request.status === ListingRequestStatus.ACCEPTED
        ? request.requester.email
        : null,
    message: request.message,
    status: request.status,
    expiresAt: request.expiresAt,
    createdAt: request.createdAt,
  };
}
