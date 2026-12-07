import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ReviewsService } from './reviews.service.js';
import { CreateReviewDto } from './dto/create-review.dto.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';

@Controller('reviews')
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get('product/:productId')
  findAllForProduct(@Param('productId') productId: string) {
    return this.reviewsService.findAllForProduct(productId);
  }

  @Get()
  @UseGuards(AdminGuard)
  findAllAdmin() {
    return this.reviewsService.findAllAdmin();
  }

  @Post()
  @UseGuards(AuthGuard)
  create(@Req() request: { userId: string }, @Body() dto: CreateReviewDto) {
    return this.reviewsService.create(request.userId, dto);
  }

  @Patch(':id/approve')
  @UseGuards(AdminGuard)
  approve(@Param('id') id: string) {
    return this.reviewsService.approveReview(id);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@Param('id') id: string) {
    return this.reviewsService.removeReview(id);
  }
}
