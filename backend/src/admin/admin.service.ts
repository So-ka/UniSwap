import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import {
  ListingReport,
  ListingReportStatus,
} from '../database/entities/listing-report.entity';
import { Listing } from '../database/entities/listing.entity';
import {
  ModerationAction,
  ModerationActionType,
} from '../database/entities/moderation-action.entity';
import { User, UserRole } from '../database/entities/user.entity';
import { deletePhoto } from '../listings/listings.service';

export interface AdminReportResponse {
  id: string;
  reason: string;
  createdAt: Date;
  reporter: { id: string; name: string };
  listing: { id: string; title: string; status: string };
  owner: { id: string; name: string; email: string; isSuspended: boolean };
}

export interface ModerationActionResponse {
  id: string;
  action: ModerationActionType;
  adminName: string;
  targetUserName: string;
  listingTitle: string | null;
  reportReason: string;
  createdAt: Date;
}

const ACTION_LOG_LIMIT = 50;

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(ListingReport)
    private readonly reports: Repository<ListingReport>,
    @InjectRepository(ModerationAction)
    private readonly actions: Repository<ModerationAction>,
  ) {}

  async findPendingReports(): Promise<AdminReportResponse[]> {
    const items = await this.reports.find({
      where: { status: ListingReportStatus.PENDING },
      relations: { listing: { owner: true }, reporter: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });

    return items.map((report) => ({
      id: report.id,
      reason: report.reason,
      createdAt: report.createdAt,
      reporter: { id: report.reporter.id, name: report.reporter.name },
      listing: {
        id: report.listing.id,
        title: report.listing.title,
        status: report.listing.status,
      },
      owner: {
        id: report.listing.owner.id,
        name: report.listing.owner.name,
        email: report.listing.owner.email,
        isSuspended: report.listing.owner.suspendedAt !== null,
      },
    }));
  }

  async findActions(): Promise<ModerationActionResponse[]> {
    const items = await this.actions.find({
      order: { createdAt: 'DESC', id: 'DESC' },
      take: ACTION_LOG_LIMIT,
    });

    return items.map(toActionResponse);
  }

  async removeListing(
    reportId: string,
    adminId: string,
  ): Promise<ModerationActionResponse> {
    const { action, photoUrl } = await this.reports.manager.transaction(
      async (manager) => {
        const report = await this.loadPendingReport(manager, reportId);
        const recorded = await this.record(
          manager,
          adminId,
          ModerationActionType.REMOVE_LISTING,
          report,
        );

        // The reports for this listing are deleted with it.
        await manager.delete(Listing, { id: report.listingId });

        return { action: recorded, photoUrl: report.listing.photoUrl };
      },
    );

    if (photoUrl) {
      await deletePhoto(photoUrl);
    }

    return toActionResponse(action);
  }

  async suspendOwner(
    reportId: string,
    adminId: string,
  ): Promise<ModerationActionResponse> {
    return this.reports.manager.transaction(async (manager) => {
      const report = await this.loadPendingReport(manager, reportId);
      const owner = report.listing.owner;

      if (owner.role === UserRole.ADMIN) {
        throw new BadRequestException(
          'Administrator accounts cannot be suspended.',
        );
      }

      if (!owner.suspendedAt) {
        await manager.update(User, { id: owner.id }, { suspendedAt: new Date() });
      }
      await manager.update(
        ListingReport,
        { id: report.id },
        { status: ListingReportStatus.RESOLVED },
      );

      return toActionResponse(
        await this.record(
          manager,
          adminId,
          ModerationActionType.SUSPEND_ACCOUNT,
          report,
        ),
      );
    });
  }

  async dismissReport(
    reportId: string,
    adminId: string,
  ): Promise<ModerationActionResponse> {
    return this.reports.manager.transaction(async (manager) => {
      const report = await this.loadPendingReport(manager, reportId);

      await manager.update(
        ListingReport,
        { id: report.id },
        { status: ListingReportStatus.DISMISSED },
      );

      return toActionResponse(
        await this.record(
          manager,
          adminId,
          ModerationActionType.DISMISS_REPORT,
          report,
        ),
      );
    });
  }

  private async loadPendingReport(
    manager: EntityManager,
    reportId: string,
  ): Promise<ListingReport> {
    const report = await manager.findOne(ListingReport, {
      where: { id: reportId },
      relations: { listing: { owner: true } },
    });

    if (!report) {
      throw new NotFoundException('Report not found.');
    }
    if (report.status !== ListingReportStatus.PENDING) {
      throw new ConflictException('This report has already been handled.');
    }

    return report;
  }

  private async record(
    manager: EntityManager,
    adminId: string,
    action: ModerationActionType,
    report: ListingReport,
  ): Promise<ModerationAction> {
    const admin = await manager.findOneOrFail(User, { where: { id: adminId } });

    return manager.save(
      manager.create(ModerationAction, {
        action,
        adminId: admin.id,
        adminName: admin.name,
        targetUserId: report.listing.owner.id,
        targetUserName: report.listing.owner.name,
        listingId: report.listing.id,
        listingTitle: report.listing.title,
        reportReason: report.reason,
      }),
    );
  }
}

function toActionResponse(action: ModerationAction): ModerationActionResponse {
  return {
    id: action.id,
    action: action.action,
    adminName: action.adminName,
    targetUserName: action.targetUserName,
    listingTitle: action.listingTitle,
    reportReason: action.reportReason,
    createdAt: action.createdAt,
  };
}
