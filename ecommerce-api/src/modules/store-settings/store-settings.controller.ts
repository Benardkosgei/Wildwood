import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  MaxFileSizeValidator,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  ParseFilePipe,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsOptional, IsString, IsUrl, Matches, MaxLength, ValidateIf } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service.js';
import { AdminGuard } from './admin/admin.guard.js';
import {
  createImageStorage,
  imageFileFilter,
  MAX_IMAGE_SIZE,
  removeStoredImage,
  removeUploadedFile,
  validateImageFile,
} from '../../common/image-storage.js';

class UpdateWhatsappDto {
  @IsString()
  @Matches(/^[1-9]\d{7,14}$/, {
    message: 'WhatsApp number must include country code and digits only',
  })
  whatsappNumber: string;
}

class UpdateStoreSettingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  storeName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  storeTagline?: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^[^\s@]+@[^\s@]+\.[^\s@]+$/, { message: 'Contact email must be valid' })
  contactEmail?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  contactPhone?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Z]{3}$/)
  currency?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  timezone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine1?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  addressLine2?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  town?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  county?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  postalCode?: string;

  @IsOptional()
  @IsString()
  @Matches(/^$|^[1-9]\d{7,14}$/)
  whatsappNumber?: string;

  @ValidateIf((_object, value) => value !== '')
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  facebookUrl?: string;

  @ValidateIf((_object, value) => value !== '')
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  tiktokUrl?: string;

  @ValidateIf((_object, value) => value !== '')
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  instagramUrl?: string;

  @ValidateIf((_object, value) => value !== '')
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  whatsappUrl?: string;

  @ValidateIf((_object, value) => value !== '')
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  @IsUrl({ protocols: ['https'], require_protocol: true })
  youtubeUrl?: string;
}

const publicSettingKeys = [
  'storeName',
  'storeTagline',
  'logoUrl',
  'faviconUrl',
  'contactEmail',
  'contactPhone',
  'currency',
  'timezone',
  'addressLine1',
  'addressLine2',
  'town',
  'county',
  'country',
  'postalCode',
  'whatsappNumber',
  'facebookUrl',
  'tiktokUrl',
  'instagramUrl',
  'whatsappUrl',
  'youtubeUrl',
] as const;

@Controller('store-settings')
export class StoreSettingsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('public')
  async getPublicSettings() {
    const settings = await this.prisma.storeSetting.findMany({
      where: { key: { in: [...publicSettingKeys] } },
      select: { key: true, value: true },
    });
    const values = Object.fromEntries(settings.map(({ key, value }) => [key, value]));
    return {
      storeName: values.storeName ?? 'Wildwood',
      storeTagline: values.storeTagline ?? '',
      logoUrl: values.logoUrl ?? null,
      faviconUrl: values.faviconUrl ?? null,
      contactEmail: values.contactEmail ?? null,
      contactPhone: values.contactPhone ?? null,
      currency: values.currency ?? 'KES',
      timezone: values.timezone ?? 'Africa/Nairobi',
      addressLine1: values.addressLine1 ?? '',
      addressLine2: values.addressLine2 ?? '',
      town: values.town ?? '',
      county: values.county ?? '',
      country: values.country ?? 'Kenya',
      postalCode: values.postalCode ?? '',
      whatsappNumber: values.whatsappNumber ?? null,
      facebookUrl: values.facebookUrl ?? null,
      tiktokUrl: values.tiktokUrl ?? null,
      instagramUrl: values.instagramUrl ?? null,
      whatsappUrl: values.whatsappUrl ?? null,
      youtubeUrl: values.youtubeUrl ?? null,
    };
  }

  @Get('admin/settings')
  @UseGuards(AdminGuard)
  async getAdminSettings() {
    const settings = await this.prisma.storeSetting.findMany({
      where: { key: { in: [...publicSettingKeys] } },
      select: { key: true, value: true },
    });
    const values = Object.fromEntries(settings.map(({ key, value }) => [key, value]));
    return {
      storeName: values.storeName ?? 'Wildwood',
      storeTagline: values.storeTagline ?? '',
      logoUrl: values.logoUrl ?? '',
      faviconUrl: values.faviconUrl ?? '',
      contactEmail: values.contactEmail ?? '',
      contactPhone: values.contactPhone ?? '',
      currency: values.currency ?? 'KES',
      timezone: values.timezone ?? 'Africa/Nairobi',
      addressLine1: values.addressLine1 ?? '',
      addressLine2: values.addressLine2 ?? '',
      town: values.town ?? '',
      county: values.county ?? '',
      country: values.country ?? 'Kenya',
      postalCode: values.postalCode ?? '',
      whatsappNumber: values.whatsappNumber ?? '',
      facebookUrl: values.facebookUrl ?? '',
      tiktokUrl: values.tiktokUrl ?? '',
      instagramUrl: values.instagramUrl ?? '',
      whatsappUrl: values.whatsappUrl ?? '',
      youtubeUrl: values.youtubeUrl ?? '',
    };
  }

  @Patch('admin/settings')
  @UseGuards(AdminGuard)
  async updateAdminSettings(@Body() dto: UpdateStoreSettingsDto) {
    const entries = Object.entries(dto).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    );
    await this.prisma.$transaction(
      entries.map(([key, value]) =>
        this.prisma.storeSetting.upsert({
          where: { key },
          update: { value },
          create: { key, value },
        }),
      ),
    );
    return this.getAdminSettings();
  }

  @Get('admin/email-status')
  @UseGuards(AdminGuard)
  getEmailStatus() {
    const requiredVariables = ['SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM', 'SMTP_SECURE'];
    const configured = Object.fromEntries(requiredVariables.map((key) => [key, Boolean(process.env[key])]));
    return { configured, complete: Object.values(configured).every(Boolean) };
  }

  @Post('admin/logo')
  @UseGuards(AdminGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: createImageStorage(),
      limits: { fileSize: MAX_IMAGE_SIZE },
      fileFilter: imageFileFilter,
    }),
  )
  async uploadLogo(
    @UploadedFile(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: MAX_IMAGE_SIZE })],
      }),
    )
    file: Express.Multer.File,
  ) {
    validateImageFile(file);

    const logoUrl = `/uploads/${file.filename}`;
    try {
      await this.prisma.storeSetting.upsert({
        where: { key: 'logoUrl' },
        update: { value: logoUrl },
        create: { key: 'logoUrl', value: logoUrl },
      });
    } catch (error) {
      removeUploadedFile(file.path);
      throw error;
    }
    return { logoUrl };
  }

  @Delete('admin/logo')
  @UseGuards(AdminGuard)
  async removeLogo() {
    const setting = await this.prisma.storeSetting.findUnique({ where: { key: 'logoUrl' } });
    if (setting) removeStoredImage(setting.value);
    await this.prisma.storeSetting.deleteMany({ where: { key: 'logoUrl' } });
    return { logoUrl: null };
  }

  @Post('admin/favicon')
  @UseGuards(AdminGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: createImageStorage(),
      limits: { fileSize: MAX_IMAGE_SIZE },
      fileFilter: imageFileFilter,
    }),
  )
  async uploadFavicon(
    @UploadedFile(
      new ParseFilePipe({
        validators: [new MaxFileSizeValidator({ maxSize: MAX_IMAGE_SIZE })],
      }),
    )
    file: Express.Multer.File,
  ) {
    validateImageFile(file);
    const faviconUrl = `/uploads/${file.filename}`;
    const existing = await this.prisma.storeSetting.findUnique({ where: { key: 'faviconUrl' } });
    try {
      await this.prisma.storeSetting.upsert({
        where: { key: 'faviconUrl' },
        update: { value: faviconUrl },
        create: { key: 'faviconUrl', value: faviconUrl },
      });
    } catch (error) {
      removeUploadedFile(file.path);
      throw error;
    }
    if (existing) removeStoredImage(existing.value);
    return { faviconUrl };
  }

  @Delete('admin/favicon')
  @UseGuards(AdminGuard)
  async removeFavicon() {
    const setting = await this.prisma.storeSetting.findUnique({ where: { key: 'faviconUrl' } });
    if (setting) removeStoredImage(setting.value);
    await this.prisma.storeSetting.deleteMany({ where: { key: 'faviconUrl' } });
    return { faviconUrl: null };
  }

  @Get('whatsapp')
  async getWhatsapp() {
    const setting = await this.prisma.storeSetting.findUnique({
      where: { key: 'whatsappNumber' },
    });
    return { whatsappNumber: setting?.value ?? null };
  }

  @Patch('whatsapp')
  @UseGuards(AdminGuard)
  async updateWhatsapp(@Body() dto: UpdateWhatsappDto) {
    const setting = await this.prisma.storeSetting.upsert({
      where: { key: 'whatsappNumber' },
      update: { value: dto.whatsappNumber },
      create: { key: 'whatsappNumber', value: dto.whatsappNumber },
    });
    return { whatsappNumber: setting.value };
  }
}
