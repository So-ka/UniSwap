import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class AddNotifications1731600000007 implements MigrationInterface {
  name = 'AddNotifications1731600000007';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'notifications',
        columns: [
          {
            name: 'id',
            type: 'varchar',
            length: '36',
            isPrimary: true,
          },
          { name: 'user_id', type: 'varchar', length: '36' },
          { name: 'type', type: 'varchar', length: '40' },
          { name: 'title', type: 'varchar', length: '120' },
          { name: 'message', type: 'text' },
          {
            name: 'listing_id',
            type: 'varchar',
            length: '36',
            isNullable: true,
          },
          {
            name: 'request_id',
            type: 'varchar',
            length: '36',
            isNullable: true,
          },
          {
            name: 'read_at',
            type: 'datetime',
            isNullable: true,
          },
          {
            name: 'created_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
          {
            name: 'updated_at',
            type: 'datetime',
            default: 'CURRENT_TIMESTAMP',
          },
        ],
        foreignKeys: [
          {
            name: 'FK_notifications_user',
            columnNames: ['user_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
          {
            name: 'FK_notifications_listing',
            columnNames: ['listing_id'],
            referencedTableName: 'listings',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
          {
            name: 'FK_notifications_request',
            columnNames: ['request_id'],
            referencedTableName: 'listing_requests',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
        ],
        checks: [
          {
            name: 'CHK_notifications_type',
            expression: `"type" IN ('NEW_REQUEST', 'REQUEST_ACCEPTED', 'REQUEST_DECLINED', 'RESERVATION_CANCELLED')`,
          },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'notifications',
      new TableIndex({
        name: 'IDX_notifications_user_read',
        columnNames: ['user_id', 'read_at'],
      }),
    );

    await queryRunner.createIndex(
      'notifications',
      new TableIndex({
        name: 'IDX_notifications_user_created',
        columnNames: ['user_id', 'created_at'],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('notifications');
  }
}
