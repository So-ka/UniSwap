import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateListingRequestDto {
  @Transform(trim)
  @IsString({ message: 'Message is required.' })
  @IsNotEmpty({ message: 'Message is required.' })
  @MaxLength(1000, { message: 'Message must be 1000 characters or fewer.' })
  message: string;
}
