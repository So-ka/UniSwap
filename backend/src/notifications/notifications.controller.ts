import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import {
  MarkAllNotificationsReadResponse,
  MarkNotificationReadResponse,
  NotificationListResponse,
  NotificationsService,
} from './notifications.service';

@Controller('notifications')
@UseGuards(SessionAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  list(@Req() request: Request): Promise<NotificationListResponse> {
    return this.notificationsService.findForUser(request.session.userId!);
  }

  @Post('read-all')
  @HttpCode(HttpStatus.OK)
  markAllRead(
    @Req() request: Request,
  ): Promise<MarkAllNotificationsReadResponse> {
    return this.notificationsService.markAllRead(request.session.userId!);
  }

  @Post(':id/read')
  @HttpCode(HttpStatus.OK)
  markRead(
    @Param('id') id: string,
    @Req() request: Request,
  ): Promise<MarkNotificationReadResponse> {
    return this.notificationsService.markRead(id, request.session.userId!);
  }
}
