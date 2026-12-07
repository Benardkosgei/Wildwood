import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ShippingZoneDto, UpdateShippingConfigDto } from './dto/shipping-zone.dto.js';

const SETTING_KEY = 'shippingZones';

@Injectable()
export class ShippingService {
  constructor(private readonly prisma: PrismaService) {}

  async getShippingConfig(): Promise<ShippingZoneDto[]> {
    const setting = await this.prisma.storeSetting.findUnique({
      where: { key: SETTING_KEY },
      select: { value: true },
    });
    if (!setting?.value) return [];
    try {
      const parsed = JSON.parse(setting.value) as unknown;
      return Array.isArray(parsed) ? (parsed as ShippingZoneDto[]) : [];
    } catch {
      return [];
    }
  }

  async updateShippingConfig(dto: UpdateShippingConfigDto): Promise<ShippingZoneDto[]> {
    await this.prisma.storeSetting.upsert({
      where: { key: SETTING_KEY },
      create: { key: SETTING_KEY, value: JSON.stringify(dto.zones) },
      update: { value: JSON.stringify(dto.zones) },
    });
    return dto.zones;
  }

  async calculateFee(county: string, subtotal: number): Promise<{ fee: number }> {
    const zones = await this.getShippingConfig();
    const normalizedCounty = county.trim().toLowerCase();

    const matchedZone = zones.find((zone) =>
      zone.counties.some((c) => c.trim().toLowerCase() === normalizedCounty),
    );

    if (matchedZone) {
      if (
        matchedZone.freeThreshold !== undefined &&
        matchedZone.freeThreshold > 0 &&
        subtotal >= matchedZone.freeThreshold
      ) {
        return { fee: 0 };
      }
      return { fee: matchedZone.fee };
    }

    // Fall back to DEFAULT_SHIPPING_FEE env var
    const defaultFee = Number(process.env.DEFAULT_SHIPPING_FEE?.trim() ?? '0');
    const fee = Number.isFinite(defaultFee) && defaultFee >= 0 ? defaultFee : 0;
    return { fee };
  }
}
