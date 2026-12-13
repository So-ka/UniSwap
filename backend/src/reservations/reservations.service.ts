import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThanOrEqual, Repository } from 'typeorm';
import {
  ListingRequest,
  ListingRequestStatus,
} from '../database/entities/listing-request.entity';
import { Listing, ListingStatus } from '../database/entities/listing.entity';
import { NotificationType } from '../database/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import {
  DEFAULT_RESERVATION_PERIOD_DAYS,
  MS_PER_DAY,
  RESERVATION_SWEEP_INTERVAL_MS,
} from './reservation.constants';

@Injectable()
export class ReservationsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(ReservationsService.name);
  private readonly periodDays: number;
  private readonly isTest: boolean;
  private sweepTimer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(ListingRequest)
    private readonly requests: Repository<ListingRequest>,
    private readonly notifications: NotificationsService,
    config: ConfigService,
  ) {
    const configuredDays = Number(
      config.get<string>('RESERVATION_PERIOD_DAYS') ??
        DEFAULT_RESERVATION_PERIOD_DAYS,
    );

    this.periodDays =
      Number.isFinite(configuredDays) && configuredDays > 0
        ? configuredDays
        : DEFAULT_RESERVATION_PERIOD_DAYS;
    this.isTest = config.get<string>('NODE_ENV') === 'test';
  }

  onModuleInit(): void {
    if (this.isTest) {
      return;
    }

    this.sweepTimer = setInterval(() => {
      void this.expireOverdue().catch((error: unknown) => {
        this.logger.error(
          'Could not expire overdue reservations.',
          error instanceof Error ? error.stack : undefined,
        );
      });
    }, RESERVATION_SWEEP_INTERVAL_MS);
    this.sweepTimer.unref();
  }

  onModuleDestroy(): void {
    if (this.sweepTimer) {
      clearInterval(this.sweepTimer);
    }
  }

  getExpiryDate(from: Date = new Date()): Date {
    return new Date(from.getTime() + this.periodDays * MS_PER_DAY);
  }

  async findActiveExpiresAt(listingId: string): Promise<Date | null> {
    const accepted = await this.requests.findOne({
      where: { listingId, status: ListingRequestStatus.ACCEPTED },
    });

    return accepted?.expiresAt ?? null;
  }

  async expireOverdue(now: Date = new Date()): Promise<number> {
    const candidates = await this.requests.find({
      where: {
        status: ListingRequestStatus.ACCEPTED,
        expiresAt: LessThanOrEqual(now),
      },
      select: { id: true },
    });

    if (candidates.length === 0) {
      return 0;
    }

    return this.requests.manager.transaction(async (manager) => {
      let expired = 0;

      for (const candidate of candidates) {
        const request = await manager.findOne(ListingRequest, {
          where: {
            id: candidate.id,
            status: ListingRequestStatus.ACCEPTED,
          },
        });

        if (!request || !request.expiresAt || request.expiresAt > now) {
          continue;
        }

        const listing = await manager.findOne(Listing, {
          where: { id: request.listingId },
        });

        // A completed exchange keeps its accepted request forever.
        if (!listing || listing.status !== ListingStatus.RESERVED) {
          continue;
        }

        request.status = ListingRequestStatus.EXPIRED;
        request.expiresAt = null;
        await manager.save(request);

        listing.status = ListingStatus.AVAILABLE;
        await manager.save(listing);

        expired += 1;
      }

      return expired;
    });
  }

  async cancel(
    listingId: string,
    userId: string,
  ): Promise<{ listing: Listing; request: ListingRequest }> {
    await this.expireOverdue();

    return this.requests.manager.transaction(async (manager) => {
      const listing = await manager.findOne(Listing, {
        where: { id: listingId },
      });

      if (!listing) {
        throw new NotFoundException('Listing not found.');
      }

      const accepted = await manager.findOne(ListingRequest, {
        where: {
          listingId,
          status: ListingRequestStatus.ACCEPTED,
        },
        relations: { requester: true },
      });

      if (listing.status !== ListingStatus.RESERVED || !accepted) {
        throw new ConflictException('This listing has no active reservation.');
      }

      if (listing.ownerId !== userId && accepted.requesterId !== userId) {
        throw new ForbiddenException(
          'Only the owner or the accepted student can cancel this reservation.',
        );
      }

      accepted.status = ListingRequestStatus.CANCELLED;
      accepted.expiresAt = null;
      const savedRequest = await manager.save(accepted);

      listing.status = ListingStatus.AVAILABLE;
      const savedListing = await manager.save(listing);

      const cancelledByOwner = listing.ownerId === userId;
      await this.notifications.create(
        {
          userId: cancelledByOwner ? accepted.requesterId : listing.ownerId,
          type: NotificationType.RESERVATION_CANCELLED,
          title: 'Reservation cancelled',
          message: cancelledByOwner
            ? `The owner cancelled the reservation for "${listing.title}". The item is available again.`
            : `${accepted.requester.name} cancelled the reservation for "${listing.title}". The item is available again.`,
          listingId,
          requestId: accepted.id,
        },
        manager,
      );

      return { listing: savedListing, request: savedRequest };
    });
  }
}
