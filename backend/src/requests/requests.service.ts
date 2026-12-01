import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import {
  ListingRequest,
  ListingRequestStatus,
} from '../database/entities/listing-request.entity';
import { Listing } from '../database/entities/listing.entity';
import { CreateListingRequestDto } from './dto/create-listing-request.dto';

export interface ListingRequestResponse {
  id: string;
  listingId: string;
  requesterId: string;
  requesterName: string;
  message: string;
  status: ListingRequestStatus;
  createdAt: Date;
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
  ) {}

  async create(
    listingId: string,
    requesterId: string,
    input: CreateListingRequestDto,
  ): Promise<ListingRequestResponse> {
    const listing = await this.findListing(listingId);

    if (listing.ownerId === requesterId) {
      throw new ForbiddenException('You cannot request your own listing.');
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

  async findForOwner(
    listingId: string,
    ownerId: string,
  ): Promise<ListingRequestResponse[]> {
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

function toListingRequestResponse(
  request: ListingRequest,
): ListingRequestResponse {
  return {
    id: request.id,
    listingId: request.listingId,
    requesterId: request.requesterId,
    requesterName: request.requester.name,
    message: request.message,
    status: request.status,
    createdAt: request.createdAt,
  };
}
