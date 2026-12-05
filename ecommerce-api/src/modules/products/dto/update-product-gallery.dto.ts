import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsOptional, IsString, IsUUID, MaxLength, ValidateNested } from 'class-validator';

export class ProductGalleryImageDto {
  @IsUUID()
  id: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  altText?: string;
}

export class UpdateProductGalleryDto {
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ProductGalleryImageDto)
  images: ProductGalleryImageDto[];
}
