import {
  Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Post, Req, UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/gaurds/jwt-auth.guard.js';
import { CreateOrderDto } from './dto/create-order.dto.js';
import { OrdersService } from './orders.service.js';

@Controller('orders')
@UseGuards(JwtAuthGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  create(@Req() req: any, @Body() dto: CreateOrderDto) {
    return this.ordersService.create(req.user.sub, dto);
  }

  @Get()
  findMine(@Req() req: any) {
    return this.ordersService.findAllForUser(req.user.sub);
  }

  @Get(':id')
  async findOne(@Req() req: any, @Param('id', ParseIntPipe) id: number) {
  const order = await this.ordersService.findOne(id);
  if (order.userId !== req.user.sub) throw new ForbiddenException();
  return order;
}
}