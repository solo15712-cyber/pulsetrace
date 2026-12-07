import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  computeErrorFingerprint,
  computeP95Latency,
  computeUptimePercent,
} from './telemetry.utils';

export interface IngestPayload {
  appName: string;
  errorType: string;
  message: string;
  stack?: string;
  route?: string;
  severity?: string;
  breadcrumbs?: Array<{ ts: string; category: string; message: string }>;
  vitals?: Record<string, unknown>;
}

@Injectable()
export class TelemetryService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelemetryService.name);
  private pollTimer: NodeJS.Timeout | null = null;

  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    await this.ensureSeedTargetsAndIssues();
    void this.probeAllTargets();
    this.pollTimer = setInterval(() => {
      void this.probeAllTargets();
    }, 30_000);
  }

  onModuleDestroy() {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  private async ensureSeedTargetsAndIssues() {
    const targets = [
      {
        slug: 'nabzbazar',
        name: 'NabzBazar V3 (Flagship)',
        url: process.env.NABZBAZAR_HEALTH_URL || 'http://host.docker.internal:8095/',
        publicUrl: process.env.PUBLIC_URL_NABZBAZAR || 'https://measuring-texture-continue-vendors.trycloudflare.com',
      },
      {
        slug: 'ledgercore',
        name: 'LedgerCore FinTech API',
        url: 'http://ledgercore-api:4020/api/health',
        publicUrl: process.env.PUBLIC_URL_LEDGERCORE || 'https://federation-corpus-arrangements-component.trycloudflare.com',
      },
      {
        slug: 'syncboard',
        name: 'SyncBoard CRDT API',
        url: 'http://syncboard-api:4021/api/health',
        publicUrl: process.env.PUBLIC_URL_SYNCBOARD || 'https://exercise-properly-herbal-columnists.trycloudflare.com',
      },
      {
        slug: 'flowengine',
        name: 'FlowEngine DAG API',
        url: 'http://flowengine-api:4022/api/health',
        publicUrl: process.env.PUBLIC_URL_FLOWENGINE || 'https://described-midnight-random-kruger.trycloudflare.com',
      },
      {
        slug: 'pulsetrace',
        name: 'PulseTrace Observability',
        url: 'http://127.0.0.1:4023/api/health',
        publicUrl: process.env.PUBLIC_URL_PULSETRACE || 'https://installed-buy-specially-computation.trycloudflare.com',
      },
    ];

    for (const t of targets) {
      await this.prisma.serviceTarget.upsert({
        where: { slug: t.slug },
        update: { name: t.name, url: t.url, publicUrl: t.publicUrl },
        create: t,
      });
    }

    const issueCount = await this.prisma.telemetryIssue.count();
    if (issueCount === 0) {
      await this.ingestEvent({
        appName: 'ledgercore-web',
        errorType: 'IdempotencyConflictError',
        message: '409 Conflict: Idempotency-Key reused with mutated amountCents payload',
        route: '/transfers',
        severity: 'warning',
        stack: `IdempotencyConflictError: 409 Conflict\n  at submitTransfer (src/app/page.tsx:168:17)\n  at onClick (src/app/page.tsx:312:11)`,
        breadcrumbs: [
          { ts: new Date(Date.now() - 8000).toISOString(), category: 'navigation', message: 'Loaded / (LedgerCore Sandbox)' },
          { ts: new Date(Date.now() - 5000).toISOString(), category: 'ui.click', message: 'button: Send New Transfer ($25.00)' },
          { ts: new Date(Date.now() - 3200).toISOString(), category: 'http', message: 'POST /api/v1/transfers -> 201 Created (18ms)' },
          { ts: new Date(Date.now() - 1200).toISOString(), category: 'ui.input', message: 'Modified amountUsd -> 99.00 keeping same Idempotency-Key' },
          { ts: new Date(Date.now() - 200).toISOString(), category: 'http', message: 'POST /api/v1/transfers -> 409 Conflict (6ms)' },
        ],
        vitals: { ttfbMs: 24, domInteractiveMs: 185 },
      });
    }
  }

  async probeAllTargets() {
    const targets = await this.prisma.serviceTarget.findMany({ orderBy: { slug: 'asc' } });
    for (const target of targets) {
      const start = Date.now();
      let status = 'DOWN';
      let httpCode: number | null = null;
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 3500);
        const res = await fetch(target.url, { signal: controller.signal });
        clearTimeout(timeout);
        httpCode = res.status;
        if (res.status < 500) {
          status = 'UP';
        }
      } catch {
        status = 'DOWN';
      }
      const latencyMs = Math.max(1, Date.now() - start);

      await this.prisma.uptimeCheck.create({
        data: {
          targetId: target.id,
          status,
          httpCode,
          latencyMs,
        },
      });

      await this.prisma.serviceTarget.update({
        where: { id: target.id },
        data: {
          lastStatus: status,
          lastHttpCode: httpCode,
          lastLatencyMs: latencyMs,
          lastCheckedAt: new Date(),
        },
      });
    }

    // Disk-safe TTL pruning (keep last 48 hours of checks)
    const cutoff = new Date(Date.now() - 48 * 60 * 60 * 1000);
    await this.prisma.uptimeCheck.deleteMany({ where: { checkedAt: { lt: cutoff } } });
    this.logger.debug(`Probed ${targets.length} portfolio targets.`);
    return this.getDashboard();
  }

  async ingestEvent(payload: IngestPayload) {
    const appName = (payload.appName || 'unknown-app').slice(0, 80);
    const errorType = (payload.errorType || 'RuntimeError').slice(0, 80);
    const message = (payload.message || 'Unhandled exception').slice(0, 300);
    const fingerprint = computeErrorFingerprint(appName, errorType, message);

    const issue = await this.prisma.telemetryIssue.upsert({
      where: { fingerprint },
      update: {
        occurrences: { increment: 1 },
        lastSeenAt: new Date(),
        breadcrumbs: (payload.breadcrumbs || []) as any,
        vitals: (payload.vitals || {}) as any,
        stack: payload.stack || '',
      },
      create: {
        fingerprint,
        appName,
        errorType,
        message,
        stack: payload.stack || '',
        route: payload.route || '/',
        severity: payload.severity || 'error',
        breadcrumbs: (payload.breadcrumbs || []) as any,
        vitals: (payload.vitals || {}) as any,
      },
    });

    // Cap stored issues to 200 rows for zero disk bloat
    const total = await this.prisma.telemetryIssue.count();
    if (total > 200) {
      const oldest = await this.prisma.telemetryIssue.findMany({
        orderBy: { lastSeenAt: 'asc' },
        take: total - 200,
        select: { id: true },
      });
      await this.prisma.telemetryIssue.deleteMany({
        where: { id: { in: oldest.map((o) => o.id) } },
      });
    }

    return issue;
  }

  async simulateLiveIncident() {
    const apps = ['syncboard-web', 'flowengine-web', 'nabzbazar-v3', 'ledgercore-web'];
    const picked = apps[Math.floor(Math.random() * apps.length)];
    const now = Date.now();
    return this.ingestEvent({
      appName: picked,
      errorType: 'WebSocketReconnectTimeout',
      message: `Simulated production spike on ${picked}: upstream stream paused > 3000ms`,
      route: picked === 'nabzbazar-v3' ? '/chart' : '/',
      severity: 'error',
      stack: `WebSocketReconnectTimeout: Stream heartbeat missed\n  at StreamClient.onTimeout (src/lib/stream.ts:94:15)\n  at HeartbeatTimer.tick (src/lib/stream.ts:42:9)`,
      breadcrumbs: [
        { ts: new Date(now - 9000).toISOString(), category: 'navigation', message: `Visited ${picked} live workspace` },
        { ts: new Date(now - 6400).toISOString(), category: 'ui.click', message: 'button: Launch Real-Time Action' },
        { ts: new Date(now - 4100).toISOString(), category: 'http', message: 'GET /api/health -> 200 OK (12ms)' },
        { ts: new Date(now - 2100).toISOString(), category: 'network', message: 'Simulated transient packet drop detected' },
        { ts: new Date(now - 100).toISOString(), category: 'exception', message: 'WebSocketReconnectTimeout captured by PulseTrace SDK' },
      ],
      vitals: { ttfbMs: 19 + Math.floor(Math.random() * 25), domInteractiveMs: 140 + Math.floor(Math.random() * 90) },
    });
  }

  async getDashboard() {
    const targets = await this.prisma.serviceTarget.findMany({
      orderBy: { slug: 'asc' },
      include: {
        checks: {
          orderBy: { checkedAt: 'desc' },
          take: 24,
        },
      },
    });

    const services = targets.map((t) => {
      const checksAsc = [...t.checks].reverse();
      return {
        slug: t.slug,
        name: t.name,
        publicUrl: t.publicUrl,
        lastStatus: t.lastStatus,
        lastHttpCode: t.lastHttpCode,
        lastLatencyMs: t.lastLatencyMs,
        lastCheckedAt: t.lastCheckedAt,
        uptimePercent: computeUptimePercent(checksAsc.map((c) => c.status)),
        p95LatencyMs: computeP95Latency(checksAsc.map((c) => c.latencyMs)),
        history: checksAsc.map((c) => ({
          status: c.status,
          latencyMs: c.latencyMs,
          checkedAt: c.checkedAt,
        })),
      };
    });

    const issues = await this.prisma.telemetryIssue.findMany({
      orderBy: { lastSeenAt: 'desc' },
      take: 30,
    });

    const upCount = services.filter((s) => s.lastStatus === 'UP').length;
    return {
      summary: {
        totalServices: services.length,
        upServices: upCount,
        totalIssues: issues.length,
        totalOccurrences: issues.reduce((acc, i) => acc + i.occurrences, 0),
      },
      services,
      issues,
    };
  }
}
