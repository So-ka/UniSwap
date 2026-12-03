import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { QueryFailedError, Repository } from 'typeorm';
import {
  ListingReport,
  ListingReportStatus,
} from '../database/entities/listing-report.entity';
import { Listing } from '../database/entities/listing.entity';
import { CreateReportDto } from './dto/create-report.dto';

export interface ReportResponse {
  id: string;
  listingId: string;
  status: ListingReportStatus;
  createdAt: Date;
}

const ALREADY_REPORTED = 'You have already reported this listing.';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    /unique constraint/i.test(error.message)
  );
}

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(ListingReport)
    private readonly reports: Repository<ListingReport>,
    @InjectRepository(Listing)
    private readonly listings: Repository<Listing>,
  ) {}

  async create(
    listingId: string,
    reporterId: string,
    input: CreateReportDto,
  ): Promise<ReportResponse> {
    const listing = await this.listings.findOne({ where: { id: listingId } });

    if (!listing) {
      throw new NotFoundException('Listing not found.');
    }
    if (listing.ownerId === reporterId) {
      throw new ForbiddenException('You cannot report your own listing.');
    }

    const existing = await this.reports.findOne({
      where: { listingId, reporterId },
    });

    if (existing) {
      throw new ConflictException(ALREADY_REPORTED);
    }

    try {
      const saved = await this.reports.save(
        this.reports.create({
          listingId,
          reporterId,
          reason: input.reason,
          status: ListingReportStatus.PENDING,
        }),
      );

      return {
        id: saved.id,
        listingId: saved.listingId,
        status: saved.status,
        createdAt: saved.createdAt,
      };
    } catch (error: unknown) {
      // The unique index catches two simultaneous reports from one student.
      if (isUniqueViolation(error)) {
        throw new ConflictException(ALREADY_REPORTED);
      }
      throw error;
    }
  }
}
