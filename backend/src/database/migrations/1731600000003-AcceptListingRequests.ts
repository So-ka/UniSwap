import {
  MigrationInterface,
  QueryRunner,
  Table,
  TableColumnOptions,
  TableForeignKeyOptions,
  TableIndex,
} from 'typeorm';

const REQUEST_COLUMNS: TableColumnOptions[] = [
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
];

const REQUEST_FOREIGN_KEYS: TableForeignKeyOptions[] = [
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
];

export class AcceptListingRequests1731600000003 implements MigrationInterface {
  name = 'AcceptListingRequests1731600000003';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'listing_requests_new',
        columns: REQUEST_COLUMNS,
        foreignKeys: REQUEST_FOREIGN_KEYS,
        checks: [
          {
            name: 'CHK_listing_requests_status',
            expression: `"status" IN ('PENDING', 'ACCEPTED', 'DECLINED')`,
          },
        ],
      }),
      true,
    );

    await queryRunner.query(
      `INSERT INTO "listing_requests_new" ("id", "listing_id", "requester_id", "message", "status", "created_at", "updated_at")
       SELECT "id", "listing_id", "requester_id", "message", "status", "created_at", "updated_at"
       FROM "listing_requests"`,
    );

    await queryRunner.dropTable('listing_requests');
    await queryRunner.renameTable('listing_requests_new', 'listing_requests');

    await queryRunner.createIndex(
      'listing_requests',
      new TableIndex({
        name: 'UQ_listing_requests_active',
        columnNames: ['listing_id', 'requester_id'],
        isUnique: true,
        where: `"status" = 'PENDING'`,
      }),
    );

    await queryRunner.createIndex(
      'listing_requests',
      new TableIndex({
        name: 'UQ_listing_requests_accepted',
        columnNames: ['listing_id'],
        isUnique: true,
        where: `"status" = 'ACCEPTED'`,
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'listing_requests_new',
        columns: REQUEST_COLUMNS,
        foreignKeys: REQUEST_FOREIGN_KEYS,
        checks: [
          {
            name: 'CHK_listing_requests_status',
            expression: `"status" IN ('PENDING')`,
          },
        ],
      }),
      true,
    );

    await queryRunner.query(
      `INSERT INTO "listing_requests_new" ("id", "listing_id", "requester_id", "message", "status", "created_at", "updated_at")
       SELECT "id", "listing_id", "requester_id", "message", "status", "created_at", "updated_at"
       FROM "listing_requests"
       WHERE "status" = 'PENDING'`,
    );

    await queryRunner.dropTable('listing_requests');
    await queryRunner.renameTable('listing_requests_new', 'listing_requests');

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
}
