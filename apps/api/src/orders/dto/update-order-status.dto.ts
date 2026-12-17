import { IsIn } from 'class-validator';
import { TRANSITION_TARGETS } from '../order-transitions';
import type { TransitionTarget } from '../order-transitions';

export class UpdateOrderStatusDto {
  @IsIn(TRANSITION_TARGETS, {
    message: 'Target status harus CONFIRMED, READY, atau COMPLETED',
  })
  status!: TransitionTarget;
}
