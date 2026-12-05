import { Injectable, NotImplementedException } from '@nestjs/common';
import { CreateCouponDto } from './dto/create-coupon.dto.js';
import { UpdateCouponDto } from './dto/update-coupon.dto.js';

@Injectable()
export class CouponsService {
  create(createCouponDto: CreateCouponDto) {
    throw new NotImplementedException('Coupon management is not implemented');
  }

  findAll() {
    throw new NotImplementedException('Coupon listing is not implemented');
  }

  findOne(id: number) {
    throw new NotImplementedException('Coupon lookup is not implemented');
  }

  update(id: number, updateCouponDto: UpdateCouponDto) {
    throw new NotImplementedException('Coupon updates are not implemented');
  }

  remove(id: number) {
    throw new NotImplementedException('Coupon removal is not implemented');
  }
}
