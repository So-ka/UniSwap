import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import {
  LISTING_CATEGORIES,
  LISTING_CONDITIONS,
} from '../listing.constants';

const trim = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
};

const trimLowercase = ({ value }: { value: unknown }) => {
  if (typeof value !== 'string') return value;

  const trimmed = value.trim().toLowerCase();
  return trimmed === '' ? undefined : trimmed;
};

const parseBoolean = ({ value }: { value: unknown }) => {
  if (value === undefined || value === '') return undefined;
  if (value === true || value === 'true') return true;
  if (value === false || value === 'false') return false;

  return value;
};

export class ListListingsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page must be a whole number.' })
  @Min(1, { message: 'Page must be 1 or higher.' })
  page: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Page size must be a whole number.' })
  @Min(1, { message: 'Page size must be at least 1.' })
  @Max(50, { message: 'Page size must be 50 or fewer.' })
  pageSize: number = 12;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Search must be text.' })
  @MaxLength(200, { message: 'Search must be 200 characters or fewer.' })
  q?: string;

  @IsOptional()
  @Transform(trim)
  @IsString({ message: 'Search must be text.' })
  @MaxLength(200, { message: 'Search must be 200 characters or fewer.' })
  search?: string;

  @IsOptional()
  @Transform(trimLowercase)
  @IsIn([...LISTING_CATEGORIES], {
    message: `Category must be one of: ${LISTING_CATEGORIES.join(', ')}.`,
  })
  category?: string;

  @IsOptional()
  @Transform(trimLowercase)
  @IsIn([...LISTING_CONDITIONS], {
    message: `Condition must be one of: ${LISTING_CONDITIONS.join(', ')}.`,
  })
  condition?: string;

  @IsOptional()
  @Transform(parseBoolean)
  @IsBoolean({ message: 'Free must be true or false.' })
  free?: boolean;

  @IsOptional()
  @Transform(parseBoolean)
  @IsBoolean({ message: 'Free must be true or false.' })
  isFree?: boolean;
}
