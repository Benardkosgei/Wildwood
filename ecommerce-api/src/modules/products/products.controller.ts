import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { UpdateProductGalleryDto } from './dto/update-product-gallery.dto.js';
import { AdminGuard } from '../store-settings/admin/admin.guard.js';
import {
  createImageStorage,
  imageFileFilter,
  MAX_IMAGE_SIZE,
  MAX_PRODUCT_IMAGES,
} from '../../common/image-storage.js';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @UseGuards(AdminGuard)
  create(@Body() createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
  }

  @Get()
  findAll(@Query('category') category?: string, @Query('q') query?: string) {
    return this.productsService.findAll(category, query);
  }

  @Get('slug/:slug')
  findBySlug(@Param('slug') slug: string) {
    return this.productsService.findBySlug(slug);
  }

  @Get('admin/all')
  @UseGuards(AdminGuard)
  findAllAdmin(@Query('q') query?: string, @Query('status') status?: string) {
    return this.productsService.findAllAdmin(query, status);
  }

  @Get('admin/product/:id')
  @UseGuards(AdminGuard)
  async findOneAdmin(@Param('id') id: string) {
    const product = await this.productsService.findOneAdmin(id);
    if (!product) throw new NotFoundException('Product not found');
    return product;
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Patch(':id')
  @UseGuards(AdminGuard)
  update(@Param('id') id: string, @Body() updateProductDto: UpdateProductDto) {
    return this.productsService.update(id, updateProductDto);
  }

  @Post(':id/images')
  @UseGuards(AdminGuard)
  @UseInterceptors(
    FilesInterceptor('files', MAX_PRODUCT_IMAGES, {
      storage: createImageStorage(),
      limits: { fileSize: MAX_IMAGE_SIZE, files: MAX_PRODUCT_IMAGES },
      fileFilter: imageFileFilter,
    }),
  )
  uploadImages(
    @Param('id') id: string,
    @UploadedFiles() files: Express.Multer.File[] | undefined,
  ) {
    if (!files?.length) throw new BadRequestException('Select at least one product image');
    if (files.length > MAX_PRODUCT_IMAGES) {
      throw new BadRequestException(`A product can have at most ${MAX_PRODUCT_IMAGES} images per upload`);
    }
    return this.productsService.uploadImages(id, files);
  }

  @Patch(':id/images')
  @UseGuards(AdminGuard)
  updateGallery(@Param('id') id: string, @Body() dto: UpdateProductGalleryDto) {
    return this.productsService.updateGallery(id, dto.images);
  }

  @Delete(':id/images/:imageId')
  @UseGuards(AdminGuard)
  removeImage(@Param('id') id: string, @Param('imageId') imageId: string) {
    return this.productsService.removeImage(id, imageId);
  }

  @Delete(':id/permanent')
  @UseGuards(AdminGuard)
  permanentDelete(@Param('id') id: string) {
    return this.productsService.permanentDelete(id);
  }

  @Delete(':id')
  @UseGuards(AdminGuard)
  remove(@Param('id') id: string) {
    return this.productsService.remove(id);
  }
}
