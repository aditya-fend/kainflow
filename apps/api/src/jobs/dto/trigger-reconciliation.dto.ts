import { IsBoolean, IsOptional } from 'class-validator';

export class TriggerReconciliationDto {
  @IsOptional()
  @IsBoolean()
  simulateFailure?: boolean;
}
