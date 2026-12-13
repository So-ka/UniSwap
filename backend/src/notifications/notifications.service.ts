import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, IsNull, Repository } from 'typeorm';
import {
  Notification,
  NotificationType,
} from '../database/entities/notification.entity';

export interface NotificationResponse {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  listingId: string | null;
  requestId: string | null;
  readAt: Date | null;
  createdAt: Date;
}

export interface NotificationListResponse {
  items: NotificationResponse[];
  unreadCount: number;
}

export interface MarkNotificationReadResponse {
  notification: NotificationResponse;
  unreadCount: number;
}

export interface MarkAllNotificationsReadResponse {
  markedCount: number;
  unreadCount: number;
}

export interface CreateNotificationInput {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  listingId?: string | null;
  requestId?: string | null;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification)
    private readonly notifications: Repository<Notification>,
  ) {}

  async create(
    input: CreateNotificationInput,
    manager?: EntityManager,
  ): Promise<Notification> {
    const repository = manager
      ? manager.getRepository(Notification)
      : this.notifications;
    const notification = repository.create({
      userId: input.userId,
      type: input.type,
      title: input.title,
      message: input.message,
      listingId: input.listingId ?? null,
      requestId: input.requestId ?? null,
      readAt: null,
    });

    return repository.save(notification);
  }

  async findForUser(userId: string): Promise<NotificationListResponse> {
    const [items, unreadCount] = await Promise.all([
      // `createdAt` only has millisecond precision, so notifications created
      // in the same millisecond need a stable tie-breaker. SQLite's implicit
      // `rowid` follows insertion order, which keeps the newest item first.
      this.notifications
        .createQueryBuilder('notification')
        .where('notification.userId = :userId', { userId })
        .orderBy('notification.createdAt', 'DESC')
        .addOrderBy('notification.rowid', 'DESC')
        .getMany(),
      this.notifications.count({
        where: { userId, readAt: IsNull() },
      }),
    ]);

    return {
      items: items.map(toNotificationResponse),
      unreadCount,
    };
  }

  async markRead(
    id: string,
    userId: string,
  ): Promise<MarkNotificationReadResponse> {
    const notification = await this.notifications.findOne({
      where: { id, userId },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found.');
    }

    if (!notification.readAt) {
      notification.readAt = new Date();
      await this.notifications.save(notification);
    }

    const unreadCount = await this.notifications.count({
      where: { userId, readAt: IsNull() },
    });

    return {
      notification: toNotificationResponse(notification),
      unreadCount,
    };
  }

  async markAllRead(
    userId: string,
  ): Promise<MarkAllNotificationsReadResponse> {
    const result = await this.notifications.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );

    return {
      markedCount: result.affected ?? 0,
      unreadCount: 0,
    };
  }
}

export function toNotificationResponse(
  notification: Notification,
): NotificationResponse {
  return {
    id: notification.id,
    type: notification.type,
    title: notification.title,
    message: notification.message,
    listingId: notification.listingId,
    requestId: notification.requestId,
    readAt: notification.readAt,
    createdAt: notification.createdAt,
  };
}
