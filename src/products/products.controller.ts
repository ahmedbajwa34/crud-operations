import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { ProductsService } from './products.service.js';
import { CreateProductDto } from './dto/create-product.dto.js';
import { BulkCreateProductsDto } from './dto/bulk-create-products.dto.js';
import { UpdateProductDto } from './dto/update-product.dto.js';
import { ReplaceProductDto } from './dto/replace-product.dto.js';
import { JwtAuthGuard } from '../auth/gaurds/jwt-auth.guard.js';
import { LazyModuleLoader } from '@nestjs/core';
import { RolesGuard } from '../common/guards/roles/roles.guard.js';
import { Roles } from '../common/decorators/roles.decorator.js';





@Controller('products')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ProductsController {
  constructor(private readonly productService: ProductsService,
    private readonly lazyModuleLoader: LazyModuleLoader,
  ) {}

  @Get()
  findAll() {
    return this.productService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.productService.findOne(id);
  }

 @Get('report')
  @Roles('admin')
  async report() {
  const { ReportsModule } = await import('../reports/reports.module.js');
  const { ReportsService } = await import('../reports/reports.service.js');

  const moduleRef = await this.lazyModuleLoader.load(() => ReportsModule);
  return moduleRef.get(ReportsService).salesSummary();
}

  @Post('bulk')
  @Roles('admin')
  createBulk(@Body() dto: BulkCreateProductsDto) {
    return this.productService.createBulk(dto.products);
  }

  @Post()
  @Roles('admin')
  create(@Body() dto: CreateProductDto) {
    return this.productService.create(dto);
  }



  @Put(':id')
  @Roles('admin')
  update(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ReplaceProductDto,
  ) {
    return this.productService.update(id, dto);
  }

  @Patch(':id')
  @Roles('admin')
  updatePartial(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateProductDto,
  ) {
    return this.productService.updatePartial(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  remove(@Param('id', ParseIntPipe) id: number) {
    return this.productService.remove(id);
  }
}