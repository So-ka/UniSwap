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
import { Listing } from './listing.entity';
import { User } from './user.entity';

export enum ListingRequestStatus {
  PENDING = 'PENDING',
  ACCEPTED = 'ACCEPTED',
  DECLINED = 'DECLINED',
  CANCELLED = 'CANCELLED',
  EXPIRED = 'EXPIRED',
}

@Entity({ name: 'listing_requests' })
@Index('UQ_listing_requests_active', ['listingId', 'requesterId'], {
  unique: true,
  where: `"status" = 'PENDING'`,
})
@Index('UQ_listing_requests_accepted', ['listingId'], {
  unique: true,
  where: `"status" = 'ACCEPTED'`,
})
@Index('IDX_listing_requests_expires_at', ['expiresAt'])
@Check(
  'CHK_listing_requests_status',
  `"status" IN ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED')`,
)
export class ListingRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'listing_id', type: 'varchar', length: 36 })
  listingId: string;

  @ManyToOne(() => Listing, (listing) => listing.requests, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'listing_id' })
  listing: Listing;

  @Column({ name: 'requester_id', type: 'varchar', length: 36 })
  requesterId: string;

  @ManyToOne(() => User, (user) => user.requests, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requester_id' })
  requester: User;

  @Column({ type: 'text' })
  message: string;

  @Column({
    type: 'varchar',
    length: 20,
    default: ListingRequestStatus.PENDING,
  })
  status: ListingRequestStatus;

  @Column({ name: 'expires_at', type: 'datetime', nullable: true })
  expiresAt: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'datetime' })
  updatedAt: Date;
}
