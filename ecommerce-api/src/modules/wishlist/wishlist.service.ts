import { Injectable, NotImplementedException } from '@nestjs/common';
import { CreateWishlistDto } from './dto/create-wishlist.dto.js';
import { UpdateWishlistDto } from './dto/update-wishlist.dto.js';

@Injectable()
export class WishlistService {
  create(createWishlistDto: CreateWishlistDto) {
    throw new NotImplementedException('Wishlist management is not implemented');
  }

  findAll() {
    throw new NotImplementedException('Wishlist listing is not implemented');
  }

  findOne(id: number) {
    throw new NotImplementedException('Wishlist lookup is not implemented');
  }

  update(id: number, updateWishlistDto: UpdateWishlistDto) {
    throw new NotImplementedException('Wishlist updates are not implemented');
  }

  remove(id: number) {
    throw new NotImplementedException('Wishlist removal is not implemented');
  }
}
