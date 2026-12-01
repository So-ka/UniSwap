import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class AddListingRequests1731600000002 implements MigrationInterface {
  name = 'AddListingRequests1731600000002';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'listing_requests',
        columns: [
          {
            name: 'id',
            type: 'varchar',
            length: '36',
            isPrimary: true,
          },
          { name: 'listing_id', type: 'varchar', length: '36' },
          { name: 'requester_id', type: 'varchar', length: '36' },
          { name: 'message', type: 'text' },
          {
            name: 'status',
            type: 'varchar',
            length: '20',
            default: "'PENDING'",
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
            name: 'FK_listing_requests_listing',
            columnNames: ['listing_id'],
            referencedTableName: 'listings',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
          {
            name: 'FK_listing_requests_requester',
            columnNames: ['requester_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
        ],
        checks: [
          {
            name: 'CHK_listing_requests_status',
            expression: `"status" IN ('PENDING')`,
          },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'listing_requests',
      new TableIndex({
        name: 'UQ_listing_requests_active',
        columnNames: ['listing_id', 'requester_id'],
        isUnique: true,
        where: `"status" = 'PENDING'`,
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('listing_requests');
  }
}
