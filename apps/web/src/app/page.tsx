'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Bug,
  RefreshCw,
  Code2,
  ExternalLink,
  Clock,
  Terminal,
  Copy,
  Radio,
} from 'lucide-react';

interface CheckPoint {
  status: string;
  latencyMs: number;
  checkedAt: string;
}

interface ServiceItem {
  slug: string;
  name: string;
  publicUrl: string;
  lastStatus: string;
  lastHttpCode: number | null;
  lastLatencyMs: number;
  uptimePercent: number;
  p95LatencyMs: number;
  history: CheckPoint[];
}

interface Breadcrumb {
  ts: string;
  category: string;
  message: string;
}

interface IssueItem {
  id: string;
  fingerprint: string;
  appName: string;
  errorType: string;
  message: string;
  stack: string;
  route: string;
  severity: string;
  occurrences: number;
  breadcrumbs: Breadcrumb[];
  vitals?: { ttfbMs?: number; domInteractiveMs?: number };
  lastSeenAt: string;
}

interface DashboardResponse {
  summary: {
    totalServices: number;
    upServices: number;
    totalIssues: number;
    totalOccurrences: number;
  };
  services: ServiceItem[];
  issues: IssueItem[];
}

export default function PulseTracePage() {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [selectedIssueId, setSelectedIssueId] = useState<string | null>(null);
  const [probing, setProbing] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [copiedSdk, setCopiedSdk] = useState(false);
  const [loading, setLoading] = useState(true);
  const [origin, setOrigin] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await fetch('/api/v1/dashboard', { cache: 'no-store' });
      if (!res.ok) return;
      const json: DashboardResponse = await res.json();
      setData(json);
      if (!selectedIssueId && json.issues.length > 0) {
        setSelectedIssueId(json.issues[0].id);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [selectedIssueId]);

  useEffect(() => {
    if (typeof window !== 'undefined') setOrigin(window.location.origin);
    void loadDashboard();
    const timer = setInterval(() => void loadDashboard(), 15000);
    return () => clearInterval(timer);
  }, [loadDashboard]);

  async function probeAll() {
    setProbing(true);
    try {
      const res = await fetch('/api/v1/monitors/probe', { method: 'POST' });
      if (res.ok) setData(await res.json());
    } finally {
      setProbing(false);
    }
  }

  async function simulateIncident() {
    setSimulating(true);
    try {
      const res = await fetch('/api/v1/demo/simulate-incident', { method: 'POST' });
      if (res.ok) {
        const created: IssueItem = await res.json();
        setSelectedIssueId(created.id);
        await loadDashboard();
      }
    } finally {
      setSimulating(false);
    }
  }

  const sdkUrl = `${origin || ''}/api/sdk/pulsetrace.js`;
  const sdkSnippet = `<script\n  src="${sdkUrl}"\n  data-app="my-web-app"\n  defer\n></script>`;

  function copySdk() {
    void navigator.clipboard.writeText(sdkSnippet);
    setCopiedSdk(true);
    setTimeout(() => setCopiedSdk(false), 1800);
  }

  const selectedIssue =
    data?.issues.find((i) => i.id === selectedIssueId) || data?.issues[0] || null;

  return (
    <div className="min-h-screen bg-[#09090b] text-zinc-100">
      {/* NOC Monochrome Top Bar */}
      <header className="border-b border-zinc-800/90 bg-[#0c0c0e]">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-md border border-zinc-800 bg-zinc-900 text-emerald-400">
                <Activity className="h-4 w-4" />
              </span>
              <h1 className="text-lg font-bold tracking-normal text-white">PulseTrace</h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                {data ? `${data.summary.upServices}/${data.summary.totalServices} Services Operational` : 'Probing VPS...'}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-xs text-zinc-500">
              NOC Status Monitor · Zero-Dep Browser Telemetry SDK · Breadcrumb Replay
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={probeAll}
              disabled={probing}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-xs font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-800 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${probing ? 'animate-spin' : ''}`} />
              {probing ? 'Probing...' : 'Probe All Services'}
            </button>
            <button
              onClick={simulateIncident}
              disabled={simulating}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 font-mono text-xs font-semibold text-rose-300 transition hover:bg-rose-500/25 disabled:opacity-50"
            >
              <Bug className="h-3.5 w-3.5" />
              {simulating ? 'Capturing...' : 'Simulate SDK Error + Replay'}
            </button>
            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-800 bg-zinc-900 px-3 py-2 font-mono text-xs text-zinc-400 hover:border-zinc-600 hover:text-white"
            >
              OpenAPI <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
        {/* Live Ecosystem Status Grid */}
        <section className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-widest text-zinc-400">
              <Radio className="h-3.5 w-3.5 text-emerald-400" /> Live VPS Portfolio Services (30s Health Probes)
            </h2>
            <div className="flex flex-wrap items-center gap-3 font-mono text-[10px] text-zinc-400">
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-500" /> &lt;20ms Normal</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-amber-400" /> &ge;20ms Elevated</span>
              <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-rose-500" /> Down</span>
              <span className="text-zinc-500">Scale: 0–50ms</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-5">
            {(data?.services || []).map((svc) => {
              const isUp = svc.lastStatus === 'UP';
              return (
                <div
                  key={svc.slug}
                  className="rounded-lg border border-zinc-800/90 bg-[#111113] p-4 transition hover:border-zinc-700"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase tracking-wider ${
                        isUp ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${isUp ? 'bg-emerald-400' : 'bg-rose-500'}`} />
                      {svc.lastStatus}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-zinc-300">
                      {svc.lastLatencyMs} ms
                    </span>
                  </div>

                  <a
                    href={svc.publicUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2.5 block truncate text-sm font-semibold text-white transition hover:text-emerald-400"
                  >
                    {svc.name}
                  </a>

                  <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-zinc-500">
                    <span>{svc.uptimePercent}% up</span>
                    <span>p95 {svc.p95LatencyMs}ms</span>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    <span>Last 18 probes</span>
                    <span>bar = latency</span>
                  </div>
                  <div className="mt-1 flex h-5 items-end gap-[3px]">
                    {svc.history.slice(-18).map((pt, i) => (
                      <div
                        key={i}
                        title={`${pt.status} (${pt.latencyMs}ms)`}
                        className={`flex-1 rounded-[2px] ${
                          pt.status !== 'UP' ? 'bg-rose-500' : pt.latencyMs >= 20 ? 'bg-amber-400/90' : 'bg-emerald-500/80'
                        }`}
                        style={{ height: `${Math.min(100, Math.max(30, pt.latencyMs * 2))}%` }}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Error Fingerprinting & Breadcrumb Replay Terminal */}
        <section className="mb-8 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="rounded-lg border border-zinc-800/90 bg-[#111113] p-4 lg:col-span-5">
            <div className="mb-3 flex items-center justify-between border-b border-zinc-800 pb-2.5">
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-zinc-200">
                {loading ? 'Loading Issues...' : `Fingerprinted Issues (${data?.issues.length ?? 0})`}
              </h2>
              <span className="font-mono text-[11px] text-zinc-500">
                {loading ? '—' : `${data?.summary.totalOccurrences ?? 0} total events`}
              </span>
            </div>

            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {(data?.issues || []).map((issue) => (
                <button
                  key={issue.id}
                  onClick={() => setSelectedIssueId(issue.id)}
                  className={`w-full rounded-md border p-3 text-left transition ${
                    selectedIssue?.id === issue.id
                      ? 'border-emerald-500/50 bg-zinc-900'
                      : 'border-zinc-800/80 bg-[#0c0c0e] hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-semibold text-rose-400">
                      {issue.errorType}
                    </span>
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-zinc-300">
                      ×{issue.occurrences}
                    </span>
                  </div>
                  <p className="mt-1 line-clamp-2 text-xs text-zinc-300">{issue.message}</p>
                  <div className="mt-2 flex items-center justify-between font-mono text-[10px] text-zinc-500">
                    <span>{issue.appName}</span>
                    <span>{issue.route}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border border-zinc-800/90 bg-[#111113] p-5 lg:col-span-7">
            {selectedIssue ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
                  <div>
                    <h3 className="font-mono text-sm font-bold text-white">{selectedIssue.errorType}</h3>
                    <p className="mt-0.5 text-xs text-zinc-400">{selectedIssue.message}</p>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span className="rounded border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-zinc-300">
                      {selectedIssue.appName}
                    </span>
                    {selectedIssue.vitals?.ttfbMs !== undefined && (
                      <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-400">
                        TTFB {selectedIssue.vitals.ttfbMs}ms
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-4">
                  <div className="mb-1.5 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <Terminal className="h-3.5 w-3.5" /> Stack Trace
                  </div>
                  <pre className="overflow-x-auto whitespace-pre-wrap break-words rounded-md border border-zinc-800 bg-[#09090b] p-3 font-mono text-[11px] leading-relaxed text-rose-300">
                    {selectedIssue.stack || 'No stack trace attached.'}
                  </pre>
                </div>

                <div className="mt-4">
                  <div className="mb-2 flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                    <Clock className="h-3.5 w-3.5" /> User Breadcrumb Replay Timeline
                  </div>
                  <div className="space-y-1.5">
                    {(selectedIssue.breadcrumbs || []).map((b, idx) => (
                      <div
                        key={idx}
                        className="flex items-start gap-3 rounded-md border border-zinc-800/80 bg-[#0c0c0e] px-3 py-2 text-xs"
                      >
                        <span className="shrink-0 rounded border border-zinc-700 bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] text-emerald-400">
                          {b.category}
                        </span>
                        <span className="min-w-0 flex-1 break-words text-zinc-200">{b.message}</span>
                        <span className="shrink-0 whitespace-nowrap font-mono text-[10px] text-zinc-500">
                          {new Date(b.ts).toLocaleTimeString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <p className="py-12 text-center font-mono text-xs text-zinc-500">
                {loading ? 'Loading telemetry & service probes...' : 'No telemetry issues recorded yet.'}
              </p>
            )}
          </div>
        </section>

        {/* Zero-Dep SDK Embed Snippet (Clean Horizontal Scroll — ZERO mid-word break) */}
        <section className="rounded-lg border border-zinc-800 bg-[#111113] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-emerald-400" />
              <h2 className="font-mono text-xs font-bold uppercase tracking-wider text-white">
                Zero-Dependency Browser SDK (&lt; 4 KB)
              </h2>
            </div>
            <button
              onClick={copySdk}
              className="inline-flex items-center gap-1.5 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1 font-mono text-xs font-medium text-zinc-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
            >
              <Copy className="h-3.5 w-3.5" /> {copiedSdk ? 'Copied!' : 'Copy Embed Tag'}
            </button>
          </div>
          <div className="mt-3 rounded-md border border-zinc-800 bg-[#09090b] p-3.5 font-mono text-xs leading-relaxed text-emerald-400">
            <div>&lt;script</div>
            <div className="pl-4 break-words">
              src=&quot;{origin || ''}<wbr />/api/sdk/pulsetrace.js&quot;
            </div>
            <div className="pl-4">data-app=&quot;my-web-app&quot;</div>
            <div className="pl-4">defer</div>
            <div>&gt;&lt;/script&gt;</div>
          </div>
        </section>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800/80 pt-4 font-mono text-[11px] text-zinc-400">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-emerald-400" />
            <span>PulseTrace v1.6 · Status: {data ? `${data.summary.upServices}/${data.summary.totalServices} Operational` : 'Live'}</span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a href="/api/health" target="_blank" rel="noreferrer" className="hover:text-emerald-400">Health JSON</a>
            <a href="/api/sdk/pulsetrace.js" target="_blank" rel="noreferrer" className="hover:text-emerald-400">Browser SDK</a>
            <a href="/api/docs" target="_blank" rel="noreferrer" className="hover:text-emerald-400">API Docs</a>
          </div>
        </footer>
      </main>
    </div>
  );
}
