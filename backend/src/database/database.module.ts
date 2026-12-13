import { mkdirSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ListingReport } from './entities/listing-report.entity';
import { ListingRequest } from './entities/listing-request.entity';
import { Listing } from './entities/listing.entity';
import { ModerationAction } from './entities/moderation-action.entity';
import { Notification } from './entities/notification.entity';
import { User } from './entities/user.entity';
import { InitialSchema1731600000000 } from './migrations/1731600000000-InitialSchema';
import { AddListingCondition1731600000001 } from './migrations/1731600000001-AddListingCondition';
import { AddListingRequests1731600000002 } from './migrations/1731600000002-AddListingRequests';
import { AcceptListingRequests1731600000003 } from './migrations/1731600000003-AcceptListingRequests';
import { AddListingReports1731600000004 } from './migrations/1731600000004-AddListingReports';
import { AddModeration1731600000005 } from './migrations/1731600000005-AddModeration';
import { AddReservationLifecycle1731600000006 } from './migrations/1731600000006-AddReservationLifecycle';
import { AddNotifications1731600000007 } from './migrations/1731600000007-AddNotifications';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const isTest = config.get<string>('NODE_ENV') === 'test';

        if (isTest) {
          return {
            type: 'sqljs' as const,
            autoSave: false,
            dropSchema: true,
            synchronize: true,
            entities: [
              User,
              Listing,
              ListingRequest,
              ListingReport,
              ModerationAction,
              Notification,
            ],
          };
        }

        const configuredPath =
          config.get<string>('DATABASE_PATH') ?? join('data', 'uniswap.sqlite');
        const databasePath = isAbsolute(configuredPath)
          ? configuredPath
          : join(process.cwd(), configuredPath);

        mkdirSync(dirname(databasePath), { recursive: true });

        return {
          type: 'sqljs' as const,
          location: databasePath,
          autoSave: true,
          synchronize: false,
          migrationsRun: true,
          entities: [
            User,
            Listing,
            ListingRequest,
            ListingReport,
            ModerationAction,
            Notification,
          ],
          migrations: [
            InitialSchema1731600000000,
            AddListingCondition1731600000001,
            AddListingRequests1731600000002,
            AcceptListingRequests1731600000003,
            AddListingReports1731600000004,
            AddModeration1731600000005,
            AddReservationLifecycle1731600000006,
            AddNotifications1731600000007,
          ],
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
