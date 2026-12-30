import { Router } from 'express';

/**
 * Kubernetes liveness, readiness, and Prometheus metrics endpoints.
 */
export function createHealthRouter({ store, config, metrics }) {
  const router = Router();

  router.get('/healthz', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'vaultdrop-api',
      pod: config.podName,
      node: config.nodeName,
      uptimeSeconds: Math.round(process.uptime()),
    });
  });

  router.get('/readyz', async (_req, res) => {
    try {
      const pong = await store.ping();
      if (pong !== 'PONG') {
        return res.status(503).json({
          status: 'not_ready',
          store: store.kind,
          pod: config.podName,
        });
      }
      return res.json({
        status: 'ready',
        store: store.kind,
        pod: config.podName,
      });
    } catch (err) {
      return res.status(503).json({
        status: 'not_ready',
        store: store.kind,
        error: err.message,
        pod: config.podName,
      });
    }
  });

  router.get('/metrics', async (_req, res) => {
    res.setHeader('Content-Type', metrics.registry.contentType);
    res.end(await metrics.registry.metrics());
  });

  return router;
}
