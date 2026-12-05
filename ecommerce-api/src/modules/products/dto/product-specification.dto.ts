import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class ProductSpecificationDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(100)
  name: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/\S/)
  @MaxLength(500)
  value: string;
}
