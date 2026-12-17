import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { JobsWorkerService } from './jobs/jobs-worker.service';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule);
  const worker = app.get(JobsWorkerService);
  worker.start();

  const shutdown = async (signal: string): Promise<void> => {
    Logger.log(`Menerima ${signal}, menghentikan worker…`, 'WorkerBootstrap');
    try {
      await worker.stop();
      await app.close();
      process.exit(0);
    } catch (error) {
      Logger.error(
        `Gagal menghentikan worker: ${error instanceof Error ? error.message : String(error)}`,
        'WorkerBootstrap',
      );
      process.exit(1);
    }
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
}

bootstrap().catch((error: unknown) => {
  Logger.error(
    `Worker gagal start: ${error instanceof Error ? error.message : String(error)}`,
    'WorkerBootstrap',
  );
  process.exit(1);
});
