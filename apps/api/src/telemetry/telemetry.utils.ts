import * as crypto from 'crypto';

export function computeErrorFingerprint(
  appName: string,
  errorType: string,
  message: string,
): string {
  const normalized = `${appName.trim().toLowerCase()}|${errorType.trim()}|${message.trim().slice(0, 140)}`;
  return crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 24);
}

export function computeUptimePercent(statuses: string[]): number {
  if (statuses.length === 0) return 100;
  const up = statuses.filter((s) => s === 'UP').length;
  return Number(((up / statuses.length) * 100).toFixed(2));
}

export function computeP95Latency(latencies: number[]): number {
  if (latencies.length === 0) return 0;
  const sorted = [...latencies].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return sorted[idx];
}

export function buildBrowserSdkScript(): string {
  return `(function(){
  if (window.__PULSETRACE_INIT__) return;
  window.__PULSETRACE_INIT__ = true;
  var scriptEl = document.currentScript;
  var appName = (scriptEl && scriptEl.getAttribute('data-app')) || window.location.hostname || 'web-app';
  var endpoint = (scriptEl && scriptEl.getAttribute('data-endpoint')) || '/api/v1/ingest';
  var breadcrumbs = [];
  function pushCrumb(category, message, meta) {
    breadcrumbs.push({ ts: new Date().toISOString(), category: category, message: message, meta: meta || {} });
    if (breadcrumbs.length > 20) breadcrumbs.shift();
  }
  function getVitals() {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    return {
      ttfbMs: nav ? Math.round(nav.responseStart - nav.requestStart) : 0,
      domInteractiveMs: nav ? Math.round(nav.domInteractive) : 0
    };
  }
  function sendEvent(errorType, message, stack) {
    var payload = JSON.stringify({
      appName: appName,
      errorType: errorType,
      message: String(message || 'Unknown error'),
      stack: String(stack || ''),
      route: window.location.pathname,
      breadcrumbs: breadcrumbs.slice(),
      vitals: getVitals()
    });
    if (navigator.sendBeacon) {
      navigator.sendBeacon(endpoint, new Blob([payload], { type: 'application/json' }));
    } else {
      fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload }).catch(function(){});
    }
  }
  window.addEventListener('click', function(e) {
    var el = e.target;
    if (el && el.tagName) {
      pushCrumb('ui.click', el.tagName.toLowerCase() + (el.innerText ? ': ' + el.innerText.slice(0, 32) : ''));
    }
  }, true);
  window.addEventListener('error', function(e) {
    pushCrumb('exception', e.message || 'Runtime Error');
    sendEvent('UncaughtError', e.message, e.error && e.error.stack ? e.error.stack : (e.filename + ':' + e.lineno));
  });
  window.addEventListener('unhandledrejection', function(e) {
    var reason = e.reason ? (e.reason.message || String(e.reason)) : 'Unhandled Promise Rejection';
    pushCrumb('promise', reason);
    sendEvent('UnhandledRejection', reason, e.reason && e.reason.stack ? e.reason.stack : '');
  });
  window.PulseTrace = {
    captureError: function(err, context) {
      pushCrumb('manual', context || 'Captured exception');
      sendEvent(err && err.name ? err.name : 'CapturedError', err && err.message ? err.message : String(err), err && err.stack ? err.stack : '');
    },
    addBreadcrumb: pushCrumb
  };
  pushCrumb('lifecycle', 'PulseTrace SDK initialized for ' + appName);
})();`;
}
