import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Request, Response } from 'express';
import { SessionAuthGuard } from '../auth/session-auth.guard';
import { CreateListingDto } from './dto/create-listing.dto';
import { ListListingsQueryDto } from './dto/list-listings-query.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { MAX_PHOTO_BYTES } from './listing.constants';
import {
  ListingDetailResponse,
  ListingPage,
  ListingResponse,
  ListingsService,
  UPLOAD_DIR,
  UploadedPhoto,
} from './listings.service';

const PHOTO_NAME = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

@Controller('listings')
export class ListingsController {
  constructor(private readonly listingsService: ListingsService) {}

  @Post()
  @UseGuards(SessionAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } }),
  )
  async create(
    @Body() input: CreateListingDto,
    @Req() request: Request,
    @UploadedFile() photo?: UploadedPhoto,
  ): Promise<{ listing: ListingResponse }> {
    const listing = await this.listingsService.create(
      request.session.userId!,
      input,
      photo,
    );
    return { listing };
  }

  @Get()
  list(@Query() query: ListListingsQueryDto): Promise<ListingPage> {
    return this.listingsService.findPage(query);
  }

  @Get('mine')
  @UseGuards(SessionAuthGuard)
  async listMine(
    @Req() request: Request,
  ): Promise<{ items: ListingResponse[] }> {
    return {
      items: await this.listingsService.findByOwner(request.session.userId!),
    };
  }

  @Get('photos/:name')
  getPhoto(@Param('name') name: string, @Res() response: Response): void {
    if (!PHOTO_NAME.test(name)) {
      throw new NotFoundException();
    }

    response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    response.sendFile(name, { root: UPLOAD_DIR }, (error) => {
      if (error && !response.headersSent) {
        response.status(404).json({ message: 'Photo not found.' });
      }
    });
  }

  @Get(':id')
  async findOne(
    @Param('id') id: string,
  ): Promise<{ listing: ListingDetailResponse }> {
    return { listing: await this.listingsService.findOne(id) };
  }

  @Put(':id')
  @UseGuards(SessionAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', { limits: { fileSize: MAX_PHOTO_BYTES, files: 1 } }),
  )
  async update(
    @Param('id') id: string,
    @Body() input: UpdateListingDto,
    @Req() request: Request,
    @UploadedFile() photo?: UploadedPhoto,
  ): Promise<{ listing: ListingResponse }> {
    const listing = await this.listingsService.update(
      id,
      request.session.userId!,
      input,
      photo,
    );
    return { listing };
  }

  @Post(':id/exchange')
  @UseGuards(SessionAuthGuard)
  @HttpCode(HttpStatus.OK)
  async markExchanged(
    @Param('id') id: string,
    @Req() request: Request,
  ): Promise<{ listing: ListingResponse }> {
    const listing = await this.listingsService.markExchanged(
      id,
      request.session.userId!,
    );
    return { listing };
  }

  @Delete(':id')
  @UseGuards(SessionAuthGuard)
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id') id: string, @Req() request: Request): Promise<void> {
    return this.listingsService.remove(id, request.session.userId!);
  }
}
