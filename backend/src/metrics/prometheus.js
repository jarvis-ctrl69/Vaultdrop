import client from 'prom-client';

/**
 * Create an isolated Prometheus Registry and VaultDrop metric collectors.
 * Using a dedicated Registry avoids duplicate metric errors across tests.
 */
export function createMetrics(podName) {
  const registry = new client.Registry();
  registry.setDefaultLabels({ app: 'vaultdrop-api', pod: podName });

  client.collectDefaultMetrics({ register: registry });

  const httpRequestsTotal = new client.Counter({
    name: 'vaultdrop_http_requests_total',
    help: 'Total HTTP requests processed by VaultDrop API',
    labelNames: ['method', 'route', 'status'],
    registers: [registry],
  });

  const httpRequestDurationSeconds = new client.Histogram({
    name: 'vaultdrop_http_request_duration_seconds',
    help: 'HTTP request latency in seconds',
    labelNames: ['method', 'route', 'status'],
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1],
    registers: [registry],
  });

  const securityEventsTotal = new client.Counter({
    name: 'vaultdrop_security_events_total',
    help: 'Total structured SIEM security events emitted',
    labelNames: ['event', 'severity', 'pod'],
    registers: [registry],
  });

  const pinFailuresTotal = new client.Counter({
    name: 'vaultdrop_pin_failures_total',
    help: 'Total failed PIN unlock attempts',
    labelNames: ['pod'],
    registers: [registry],
  });

  const secretsBurnedTotal = new client.Counter({
    name: 'vaultdrop_secrets_burned_total',
    help: 'Total secrets destroyed (viewed, brute-forced, or revoked)',
    labelNames: ['reason', 'pod'],
    registers: [registry],
  });

  const activeSecretsGauge = new client.Gauge({
    name: 'vaultdrop_active_secrets',
    help: 'Number of currently active encrypted drops in Redis',
    registers: [registry],
  });

  return {
    registry,
    httpRequestsTotal,
    httpRequestDurationSeconds,
    securityEventsTotal,
    pinFailuresTotal,
    secretsBurnedTotal,
    activeSecretsGauge,
  };
}
