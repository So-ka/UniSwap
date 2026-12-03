import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

export enum ModerationActionType {
  REMOVE_LISTING = 'REMOVE_LISTING',
  SUSPEND_ACCOUNT = 'SUSPEND_ACCOUNT',
  DISMISS_REPORT = 'DISMISS_REPORT',
}

// The audit log keeps copies of names and titles and has no foreign keys, so
// an entry stays readable after the listing or report it refers to is gone.
@Entity({ name: 'moderation_actions' })
@Check(
  'CHK_moderation_actions_action',
  `"action" IN ('REMOVE_LISTING', 'SUSPEND_ACCOUNT', 'DISMISS_REPORT')`,
)
export class ModerationAction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 30 })
  action: ModerationActionType;

  @Column({ name: 'admin_id', type: 'varchar', length: 36 })
  adminId: string;

  @Column({ name: 'admin_name', type: 'varchar', length: 100 })
  adminName: string;

  @Column({ name: 'target_user_id', type: 'varchar', length: 36 })
  targetUserId: string;

  @Column({ name: 'target_user_name', type: 'varchar', length: 100 })
  targetUserName: string;

  @Column({ name: 'listing_id', type: 'varchar', length: 36, nullable: true })
  listingId: string | null;

  @Column({ name: 'listing_title', type: 'varchar', length: 120, nullable: true })
  listingTitle: string | null;

  @Column({ name: 'report_reason', type: 'text' })
  reportReason: string;

  @CreateDateColumn({ name: 'created_at', type: 'datetime' })
  createdAt: Date;
}
