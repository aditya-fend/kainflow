import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { JobsController } from './jobs.controller';
import { JobsProcessorService } from './jobs-processor.service';
import { JobsService } from './jobs.service';
import { JobsWorkerService } from './jobs-worker.service';

@Module({
  imports: [AuditModule],
  controllers: [JobsController],
  providers: [JobsService, JobsProcessorService, JobsWorkerService],
  exports: [JobsService, JobsWorkerService],
})
export class JobsModule {}
