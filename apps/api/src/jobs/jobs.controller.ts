import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/auth.decorators';
import type { AuthUser } from '../auth/auth.types';
import { Role } from '../generated/prisma/enums';
import { TriggerReconciliationDto } from './dto/trigger-reconciliation.dto';
import { ListJobsQueryDto } from './dto/list-jobs-query.dto';
import { JobsService } from './jobs.service';
import type { JobListResponse, JobRunResponse } from './jobs.types';

@Controller('admin/jobs')
@Roles(Role.ADMIN, Role.STAFF)
export class JobsController {
  constructor(private readonly jobsService: JobsService) {}

  @Get()
  listJobs(@Query() query: ListJobsQueryDto): Promise<JobListResponse> {
    return this.jobsService.listJobs(query);
  }

  @Post('reconciliation')
  triggerReconciliation(
    @Body() dto: TriggerReconciliationDto,
    @CurrentUser() actor: AuthUser,
  ): Promise<JobRunResponse> {
    return this.jobsService.triggerReconciliation(actor, {
      simulateFailure: dto.simulateFailure,
    });
  }

  @Post(':id/retry')
  @HttpCode(HttpStatus.OK)
  retryJob(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() actor: AuthUser,
  ): Promise<JobRunResponse> {
    return this.jobsService.retryJob(id, actor);
  }
}
