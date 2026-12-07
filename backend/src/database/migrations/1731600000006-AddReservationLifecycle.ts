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
    name: 'expires_at',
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

export class AddReservationLifecycle1731600000006
  implements MigrationInterface
{
  name = 'AddReservationLifecycle1731600000006';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.createTable(
      new Table({
        name: 'listing_requests_new',
        columns: REQUEST_COLUMNS,
        foreignKeys: REQUEST_FOREIGN_KEYS,
        checks: [
          {
            name: 'CHK_listing_requests_status',
            expression: `"status" IN ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED', 'EXPIRED')`,
          },
        ],
      }),
      true,
    );

    await queryRunner.query(
      `INSERT INTO "listing_requests_new" ("id", "listing_id", "requester_id", "message", "status", "expires_at", "created_at", "updated_at")
       SELECT "id", "listing_id", "requester_id", "message", "status",
              CASE
                WHEN "status" = 'ACCEPTED' THEN datetime("updated_at", '+7 days')
                ELSE NULL
              END,
              "created_at", "updated_at"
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

    await queryRunner.createIndex(
      'listing_requests',
      new TableIndex({
        name: 'IDX_listing_requests_expires_at',
        columnNames: ['expires_at'],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    const previousColumns = REQUEST_COLUMNS.filter(
      (column) => column.name !== 'expires_at',
    );

    await queryRunner.createTable(
      new Table({
        name: 'listing_requests_new',
        columns: previousColumns,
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
       SELECT "id", "listing_id", "requester_id", "message",
              CASE
                WHEN "status" IN ('CANCELLED', 'EXPIRED') THEN 'DECLINED'
                ELSE "status"
              END,
              "created_at", "updated_at"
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
}
