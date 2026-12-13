import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ListingRequest } from './listing-request.entity';
import { Listing } from './listing.entity';
import { User } from './user.entity';

export enum NotificationType {
  NEW_REQUEST = 'NEW_REQUEST',
  REQUEST_ACCEPTED = 'REQUEST_ACCEPTED',
  REQUEST_DECLINED = 'REQUEST_DECLINED',
  RESERVATION_CANCELLED = 'RESERVATION_CANCELLED',
}

@Entity({ name: 'notifications' })
@Index('IDX_notifications_user_read', ['userId', 'readAt'])
@Index('IDX_notifications_user_created', ['userId', 'createdAt'])
@Check(
  'CHK_notifications_type',
  `"type" IN ('NEW_REQUEST', 'REQUEST_ACCEPTED', 'REQUEST_DECLINED', 'RESERVATION_CANCELLED')`,
)
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'user_id', type: 'varchar', length: 36 })
  userId: string;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: User;

  @Column({ type: 'varchar', length: 40 })
  type: NotificationType;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'text' })
  message: string;

  @Column({ name: 'listing_id', type: 'varchar', length: 36, nullable: true })
  listingId: string | null;

  @ManyToOne(() => Listing, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'listing_id' })
  listing: Listing | null;

  @Column({ name: 'request_id', type: 'varchar', length: 36, nullable: true })
  requestId: string | null;

  @ManyToOne(() => ListingRequest, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'request_id' })
  request: ListingRequest | null;

  @Column({ name: 'read_at', type: 'datetime', nullable: true })
  readAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
