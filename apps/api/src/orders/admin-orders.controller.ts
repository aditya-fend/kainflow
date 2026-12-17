import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/auth.types';
import { OrderChannel, Role } from '../generated/prisma/enums';
import { CreateOrderDto } from './dto/create-order.dto';
import { ListOrdersQueryDto } from './dto/list-orders-query.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { UpdatePaymentDto } from './dto/update-payment.dto';
import type { OrderResponse } from './order.mapper';
import {
  OrdersService,
  type OrderDetailResponse,
  type OrderListResponse,
} from './orders.service';

@Controller('admin/orders')
@Roles(Role.ADMIN, Role.STAFF)
export class AdminOrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Get()
  listOrders(@Query() query: ListOrdersQueryDto): Promise<OrderListResponse> {
    return this.ordersService.listOrders(query);
  }

  @Get(':id')
  getOrderDetail(
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<OrderDetailResponse> {
    return this.ordersService.getOrderDetail(id);
  }

  @Post()
  createPosOrder(
    @Body() dto: CreateOrderDto,
    @CurrentUser() actor: AuthUser,
    @Headers('idempotency-key') idempotencyKey?: string,
  ): Promise<OrderResponse> {
    return this.ordersService.createOrder(dto, {
      channel: OrderChannel.POS,
      actor,
      idempotencyKey,
    });
  }

  @Patch(':id/status')
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrderStatusDto,
    @CurrentUser() actor: AuthUser,
  ): Promise<OrderResponse> {
    return this.ordersService.transitionStatus(id, dto.status, actor);
  }

  @Patch(':id/payment')
  updatePayment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentDto,
    @CurrentUser() actor: AuthUser,
  ): Promise<OrderResponse> {
    return this.ordersService.updatePaymentStatus(
      id,
      dto.paymentStatus,
      actor,
    );
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancelOrder(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<OrderResponse> {
    return this.ordersService.cancelOrder(id, actor);
  }
}
