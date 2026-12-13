import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { ListingRequest } from '../database/entities/listing-request.entity';
import { Listing } from '../database/entities/listing.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { ListingContactController } from './listing-contact.controller';
import { RequestsController } from './requests.controller';
import { RequestsService } from './requests.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ListingRequest, Listing]),
    AuthModule,
    ReservationsModule,
    NotificationsModule,
  ],
  controllers: [RequestsController, ListingContactController],
  providers: [RequestsService],
})
export class RequestsModule {}
