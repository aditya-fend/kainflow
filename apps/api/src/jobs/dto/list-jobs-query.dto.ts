import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { JobRunStatus } from '../../generated/prisma/enums';
import { JOB_NAMES, type JobName } from '../jobs.constants';

export class ListJobsQueryDto {
  @IsOptional()
  @IsEnum(JobRunStatus)
  status?: JobRunStatus;

  @IsOptional()
  @IsIn(JOB_NAMES)
  name?: JobName;
}
