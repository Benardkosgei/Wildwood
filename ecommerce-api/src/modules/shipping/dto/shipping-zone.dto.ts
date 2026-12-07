import { Type } from 'class-transformer';
import {
  IsArray,
  IsNumber,
  IsOptional,
  IsString,
  ValidateNested,
} from 'class-validator';

export class ShippingZoneDto {
  @IsString()
  name: string;

  @IsArray()
  @IsString({ each: true })
  counties: string[];

  @IsNumber()
  fee: number;

  @IsOptional()
  @IsNumber()
  freeThreshold?: number;
}

export class UpdateShippingConfigDto {
  @ValidateNested({ each: true })
  @Type(() => ShippingZoneDto)
  @IsArray()
  zones: ShippingZoneDto[];
}
