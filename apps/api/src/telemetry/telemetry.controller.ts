import { Body, Controller, Get, Header, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { PrismaService } from '../prisma/prisma.service';
import { IngestPayload, TelemetryService } from './telemetry.service';
import { buildBrowserSdkScript } from './telemetry.utils';

@ApiTags('PulseTrace')
@Controller('api')
export class TelemetryController {
  constructor(
    private readonly telemetry: TelemetryService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('health')
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { status: 'ok', service: 'pulsetrace-api', timestamp: new Date().toISOString() };
  }

  @Get('sdk/pulsetrace.js')
  @Header('Content-Type', 'application/javascript; charset=utf-8')
  @Header('Cache-Control', 'public, max-age=300')
  @ApiOperation({ summary: 'Serve the zero-dependency PulseTrace browser telemetry SDK' })
  getSdk(): string {
    return buildBrowserSdkScript();
  }

  @Get('v1/dashboard')
  @ApiOperation({ summary: 'Fetch live VPS service status, latency history, and grouped telemetry issues' })
  getDashboard() {
    return this.telemetry.getDashboard();
  }

  @Post('v1/ingest')
  @ApiOperation({ summary: 'Ingest browser error, breadcrumbs, and Web Vitals from PulseTrace SDK' })
  ingest(@Body() body: IngestPayload) {
    return this.telemetry.ingestEvent(body);
  }

  @Post('v1/monitors/probe')
  @ApiOperation({ summary: 'Immediately probe all 5 portfolio services on the VPS' })
  probeNow() {
    return this.telemetry.probeAllTargets();
  }

  @Post('v1/demo/simulate-incident')
  @ApiOperation({ summary: 'Simulate a real-time SDK error event with breadcrumb timeline' })
  simulateIncident() {
    return this.telemetry.simulateLiveIncident();
  }
}
