import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Listing, ListingStatus } from '../database/entities/listing.entity';
import { ReservationsService } from '../reservations/reservations.service';
import { CreateListingDto } from './dto/create-listing.dto';
import { ListListingsQueryDto } from './dto/list-listings-query.dto';
import { UpdateListingDto } from './dto/update-listing.dto';
import { ALLOWED_PHOTO_TYPES, MAX_PHOTO_BYTES } from './listing.constants';

export interface UploadedPhoto {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

export interface ListingResponse {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  category: string;
  condition: string;
  photoUrl: string | null;
  isFree: boolean;
  exchangeFor: string | null;
  status: ListingStatus;
  createdAt: Date;
}

export interface ListingDetailResponse extends ListingResponse {
  ownerName: string;
  reservationExpiresAt: Date | null;
}

export interface ListingPage {
  items: ListingResponse[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export const UPLOAD_DIR = join(process.cwd(), 'data', 'uploads');

function hasImageSignature(buffer: Buffer, mimetype: string): boolean {
  switch (mimetype) {
    case 'image/jpeg':
      return buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    case 'image/png':
      return (
        buffer.length > 8 &&
        buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
      );
    case 'image/webp':
      return (
        buffer.length > 12 &&
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    default:
      return false;
  }
}

function toPhotoUrl(photoName: string): string {
  return `/api/listings/photos/${photoName}`;
}

async function savePhoto(photo: UploadedPhoto): Promise<string> {
  const extension = ALLOWED_PHOTO_TYPES[photo.mimetype];

  if (!extension || !hasImageSignature(photo.buffer, photo.mimetype)) {
    throw new BadRequestException('Photo must be a JPG, PNG or WebP image.');
  }
  if (photo.size > MAX_PHOTO_BYTES) {
    throw new BadRequestException('Photo must be 2 MB or smaller.');
  }

  const photoName = `${randomUUID()}.${extension}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(join(UPLOAD_DIR, photoName), photo.buffer);
  return photoName;
}

// A missing file must not fail the request that already changed the database.
export async function deletePhoto(photoUrl: string): Promise<void> {
  await unlink(join(UPLOAD_DIR, basename(photoUrl))).catch(() => undefined);
}

@Injectable()
export class ListingsService {
  constructor(
    @InjectRepository(Listing)
    private readonly listings: Repository<Listing>,
    private readonly reservations: ReservationsService,
  ) {}

  async create(
    ownerId: string,
    input: CreateListingDto,
    photo?: UploadedPhoto,
  ): Promise<ListingResponse> {
    const photoName = photo ? await savePhoto(photo) : null;

    const listing = this.listings.create({
      ownerId,
      title: input.title,
      description: input.description,
      category: input.category,
      condition: input.condition ?? 'good',
      isFree: input.isFree,
      exchangeFor: input.isFree ? null : (input.exchangeFor ?? null),
      photoUrl: photoName ? toPhotoUrl(photoName) : null,
      status: ListingStatus.AVAILABLE,
    });

    try {
      return toListingResponse(await this.listings.save(listing));
    } catch (error: unknown) {
      if (photoName) {
        await deletePhoto(toPhotoUrl(photoName));
      }
      throw error;
    }
  }

  async update(
    id: string,
    userId: string,
    input: UpdateListingDto,
    photo?: UploadedPhoto,
  ): Promise<ListingResponse> {
    const listing = await this.findOwned(id, userId);
    const previousPhotoUrl = listing.photoUrl;
    const newPhotoUrl = photo ? toPhotoUrl(await savePhoto(photo)) : null;

    Object.assign(listing, {
      title: input.title,
      description: input.description,
      category: input.category,
      condition: input.condition,
      isFree: input.isFree,
      exchangeFor: input.isFree ? null : (input.exchangeFor ?? null),
      photoUrl: newPhotoUrl ?? (input.removePhoto ? null : previousPhotoUrl),
    });

    let saved: Listing;
    try {
      saved = await this.listings.save(listing);
    } catch (error: unknown) {
      if (newPhotoUrl) {
        await deletePhoto(newPhotoUrl);
      }
      throw error;
    }

    if (previousPhotoUrl && previousPhotoUrl !== saved.photoUrl) {
      await deletePhoto(previousPhotoUrl);
    }

    return toListingResponse(saved);
  }

  async markExchanged(id: string, userId: string): Promise<ListingResponse> {
    await this.reservations.expireOverdue();
    const listing = await this.findOwned(id, userId);
    listing.status = ListingStatus.EXCHANGED;
    return toListingResponse(await this.listings.save(listing));
  }

  async findByOwner(ownerId: string): Promise<ListingResponse[]> {
    await this.reservations.expireOverdue();
    const items = await this.listings.find({
      where: { ownerId },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
    return items.map(toListingResponse);
  }

  async remove(id: string, userId: string): Promise<void> {
    const listing = await this.findOwned(id, userId);

    await this.listings.delete({ id: listing.id });

    if (listing.photoUrl) {
      await deletePhoto(listing.photoUrl);
    }
  }

  private async findOwned(id: string, userId: string): Promise<Listing> {
    const listing = await this.listings.findOne({ where: { id } });

    if (!listing) {
      throw new NotFoundException('Listing not found.');
    }
    if (listing.ownerId !== userId) {
      throw new ForbiddenException('Only the owner can change this listing.');
    }

    return listing;
  }

  async findOne(id: string): Promise<ListingDetailResponse> {
    await this.reservations.expireOverdue();
    const listing = await this.listings.findOne({
      where: { id },
      relations: { owner: true },
    });

    if (!listing) {
      throw new NotFoundException('Listing not found.');
    }

    const reservationExpiresAt =
      listing.status === ListingStatus.RESERVED
        ? await this.reservations.findActiveExpiresAt(listing.id)
        : null;

    return toListingDetailResponse(listing, reservationExpiresAt);
  }

  async findPage(filters: ListListingsQueryDto): Promise<ListingPage> {
    await this.reservations.expireOverdue();
    const {
      page,
      pageSize,
      q,
      search,
      category,
      condition,
      free,
      isFree,
    } = filters;
    const searchTerm = q ?? search;
    const freeOnly = free ?? isFree;

    const query = this.listings
      .createQueryBuilder('listing')
      .where('listing.status != :exchanged', {
        exchanged: ListingStatus.EXCHANGED,
      });

    if (searchTerm) {
      query.andWhere(
        '(LOWER(listing.title) LIKE :search OR LOWER(listing.description) LIKE :search)',
        { search: `%${searchTerm.toLowerCase()}%` },
      );
    }

    if (category) {
      query.andWhere('listing.category = :category', { category });
    }

    if (condition) {
      query.andWhere('listing.condition = :condition', { condition });
    }

    if (freeOnly !== undefined) {
      query.andWhere('listing.isFree = :isFree', { isFree: freeOnly });
    }

    const [items, total] = await query
      .orderBy('listing.createdAt', 'DESC')
      .addOrderBy('listing.id', 'DESC')
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    return {
      items: items.map(toListingResponse),
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }
}

function toListingDetailResponse(
  listing: Listing,
  reservationExpiresAt: Date | null,
): ListingDetailResponse {
  return {
    ...toListingResponse(listing),
    ownerName: listing.owner.name,
    reservationExpiresAt,
  };
}

export function toListingResponse(listing: Listing): ListingResponse {
  return {
    id: listing.id,
    ownerId: listing.ownerId,
    title: listing.title,
    description: listing.description,
    category: listing.category,
    condition: listing.condition,
    photoUrl: listing.photoUrl,
    isFree: listing.isFree,
    exchangeFor: listing.exchangeFor,
    status: listing.status,
    createdAt: listing.createdAt,
  };
}
