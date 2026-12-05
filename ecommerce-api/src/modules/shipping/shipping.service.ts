import { Injectable, NotImplementedException } from '@nestjs/common';
import { CreateShippingDto } from './dto/create-shipping.dto.js';
import { UpdateShippingDto } from './dto/update-shipping.dto.js';

@Injectable()
export class ShippingService {
  create(createShippingDto: CreateShippingDto) {
    throw new NotImplementedException('Shipping management is not implemented');
  }

  findAll() {
    throw new NotImplementedException('Shipping listing is not implemented');
  }

  findOne(id: number) {
    throw new NotImplementedException('Shipping lookup is not implemented');
  }

  update(id: number, updateShippingDto: UpdateShippingDto) {
    throw new NotImplementedException('Shipping updates are not implemented');
  }

  remove(id: number) {
    throw new NotImplementedException('Shipping removal is not implemented');
  }
}
