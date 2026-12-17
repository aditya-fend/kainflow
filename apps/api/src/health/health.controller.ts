import { Controller, Get } from '@nestjs/common';
import { Public } from '../auth/auth.decorators';

export interface HealthResponse {
  status: 'ok';
  service: string;
  timestamp: string;
}

@Public()
@Controller('health')
export class HealthController {
  @Get()
  getHealth(): HealthResponse {
    return {
      status: 'ok',
      service: 'kainflow-api',
      timestamp: new Date().toISOString(),
    };
  }
}
