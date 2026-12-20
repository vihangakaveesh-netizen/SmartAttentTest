import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { PrismaService } from '../prisma/prisma.service';
import { MetricsService } from './metrics.service';

@ApiTags('ops')
@SkipThrottle()
@Controller()
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
  ) {}

  /** Always HTTP 200 while the process is up so Render and portfolio-hub can detect it. */
  @Get('health')
  async health() {
    let database: 'up' | 'down' = 'up';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'down';
    }
    return { status: database === 'up' ? 'ok' : 'degraded', database };
  }

  @Get('version')
  version() {
    return {
      name: 'smartattend-backend',
      version: process.env.APP_VERSION ?? process.env.npm_package_version ?? '2.0.0',
      commit: process.env.RENDER_GIT_COMMIT ?? 'unknown',
    };
  }

  @Get('metrics')
  getMetrics() {
    return this.metrics.snapshot();
  }
}
