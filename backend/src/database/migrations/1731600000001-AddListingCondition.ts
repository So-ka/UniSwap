import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

export class AddListingCondition1731600000001 implements MigrationInterface {
  name = 'AddListingCondition1731600000001';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.addColumn(
      'listings',
      new TableColumn({
        name: 'condition',
        type: 'varchar',
        length: '20',
        default: "'good'",
        isNullable: false,
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropColumn('listings', 'condition');
  }
}
