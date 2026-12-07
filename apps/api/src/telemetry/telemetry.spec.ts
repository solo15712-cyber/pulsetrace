import { computeErrorFingerprint, computeP95Latency, computeUptimePercent } from './telemetry.utils';

describe('PulseTrace Telemetry & Uptime Math', () => {
  it('generates stable SHA-256 fingerprints for matching errors', () => {
    const f1 = computeErrorFingerprint('LedgerCore', 'TypeError', 'Cannot read properties of undefined');
    const f2 = computeErrorFingerprint('ledgercore', 'TypeError', 'Cannot read properties of undefined');
    expect(f1).toBe(f2);
    expect(f1).toHaveLength(24);
  });

  it('computes accurate uptime percentage', () => {
    expect(computeUptimePercent(['UP', 'UP', 'UP', 'DOWN'])).toBe(75);
    expect(computeUptimePercent([])).toBe(100);
  });

  it('computes p95 latency accurately', () => {
    expect(computeP95Latency([10, 20, 30, 40, 50, 60, 70, 80, 90, 250])).toBe(250);
  });
});
