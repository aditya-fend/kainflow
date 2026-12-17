import { IsEnum } from 'class-validator';
import { PaymentStatus } from '../../generated/prisma/enums';

export class UpdatePaymentDto {
  @IsEnum(PaymentStatus, {
    message: 'Status pembayaran harus UNPAID atau PAID',
  })
  paymentStatus!: PaymentStatus;
}
