import { Injectable } from '@nestjs/common';

const MAX_SAMPLES = 500;

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[Math.max(0, index)] * 100) / 100;
}

@Injectable()
export class MetricsService {
  private readonly startedAt = Date.now();
  private requestsTotal = 0;
  private errors5xx = 0;
  private readonly durationsMs: number[] = [];

  record(statusCode: number, durationMs: number): void {
    this.requestsTotal += 1;
    if (statusCode >= 500) this.errors5xx += 1;
    this.durationsMs.push(durationMs);
    if (this.durationsMs.length > MAX_SAMPLES) this.durationsMs.shift();
  }

  snapshot() {
    const sorted = [...this.durationsMs].sort((a, b) => a - b);
    return {
      uptime_seconds: Math.round((Date.now() - this.startedAt) / 1000),
      requests_total: this.requestsTotal,
      errors_5xx_total: this.errors5xx,
      p50_ms: percentile(sorted, 50),
      p95_ms: percentile(sorted, 95),
    };
  }
}
