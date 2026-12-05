import { Injectable, NotImplementedException } from '@nestjs/common';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { UpdateReviewDto } from './dto/update-review.dto.js';

@Injectable()
export class ReviewsService {
  create(createReviewDto: CreateReviewDto) {
    throw new NotImplementedException('Review management is not implemented');
  }

  findAll() {
    throw new NotImplementedException('Review listing is not implemented');
  }

  findOne(id: number) {
    throw new NotImplementedException('Review lookup is not implemented');
  }

  update(id: number, updateReviewDto: UpdateReviewDto) {
    throw new NotImplementedException('Review updates are not implemented');
  }

  remove(id: number) {
    throw new NotImplementedException('Review removal is not implemented');
  }
}
