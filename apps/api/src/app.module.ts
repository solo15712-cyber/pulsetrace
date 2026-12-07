import { Module } from '@nestjs/common';
import { PrismaService } from './prisma/prisma.service';
import { TelemetryService } from './telemetry/telemetry.service';
import { TelemetryController } from './telemetry/telemetry.controller';

@Module({
  controllers: [TelemetryController],
  providers: [PrismaService, TelemetryService],
})
export class AppModule {}
