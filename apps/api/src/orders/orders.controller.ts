import { Body, Controller, Headers, Post } from '@nestjs/common';
import { Public } from '../auth/auth.decorators';
import { OrderChannel } from '../generated/prisma/enums';
import { CreateOrderDto } from './dto/create-order.dto';
import type { OrderResponse } from './order.mapper';
import { OrdersService } from './orders.service';

@Controller('orders')
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Public()
  @Post()
  createOrder(
    @Body() dto: CreateOrderDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<OrderResponse> {
    return this.ordersService.createOrder(dto, {
      channel: OrderChannel.STOREFRONT,
      idempotencyKey,
    });
  }
}
