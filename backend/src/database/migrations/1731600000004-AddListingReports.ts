import { MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

export class AddListingReports1731600000004 implements MigrationInterface {
  name = 'AddListingReports1731600000004';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'listing_reports',
        columns: [
          {
            name: 'id',
            type: 'varchar',
            length: '36',
            isPrimary: true,
          },
          { name: 'listing_id', type: 'varchar', length: '36' },
          { name: 'reporter_id', type: 'varchar', length: '36' },
          { name: 'reason', type: 'text' },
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
            name: 'FK_listing_reports_listing',
            columnNames: ['listing_id'],
            referencedTableName: 'listings',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
          {
            name: 'FK_listing_reports_reporter',
            columnNames: ['reporter_id'],
            referencedTableName: 'users',
            referencedColumnNames: ['id'],
            onDelete: 'CASCADE',
          },
        ],
        checks: [
          {
            name: 'CHK_listing_reports_status',
            expression: `"status" IN ('PENDING', 'RESOLVED', 'DISMISSED')`,
          },
        ],
      }),
      true,
    );

    await queryRunner.createIndex(
      'listing_reports',
      new TableIndex({
        name: 'UQ_listing_reports_listing_reporter',
        columnNames: ['listing_id', 'reporter_id'],
        isUnique: true,
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('listing_reports');
  }
}
