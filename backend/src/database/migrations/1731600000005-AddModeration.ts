import { MigrationInterface, QueryRunner, Table, TableColumn } from 'typeorm';

export class AddModeration1731600000005 implements MigrationInterface {
  name = 'AddModeration1731600000005';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'role',
        type: 'varchar',
        length: '20',
        default: "'student'",
        isNullable: false,
      }),
    );
    await queryRunner.addColumn(
      'users',
      new TableColumn({
        name: 'suspended_at',
        type: 'datetime',
        isNullable: true,
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'moderation_actions',
        columns: [
          {
            name: 'id',
            type: 'varchar',
            length: '36',
            isPrimary: true,
          },
          { name: 'action', type: 'varchar', length: '30' },
          { name: 'admin_id', type: 'varchar', length: '36' },
          { name: 'admin_name', type: 'varchar', length: '100' },
          { name: 'target_user_id', type: 'varchar', length: '36' },
          { name: 'target_user_name', type: 'varchar', length: '100' },
          {
            name: 'listing_id',
            type: 'varchar',
            length: '36',
            isNullable: true,
          },
          {
            name: 'listing_title',
            type: 'varchar',
            length: '120',
            isNullable: true,
          },
          { name: 'report_reason', type: 'text' },
          {
            name: 'created_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
        checks: [
          {
            name: 'CHK_moderation_actions_action',
            expression: `"action" IN ('REMOVE_LISTING', 'SUSPEND_ACCOUNT', 'DISMISS_REPORT')`,
          },
        ],
      }),
      true,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('moderation_actions');
    await queryRunner.dropColumn('users', 'suspended_at');
    await queryRunner.dropColumn('users', 'role');
  }
}
