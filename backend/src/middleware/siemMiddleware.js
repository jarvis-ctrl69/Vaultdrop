/**
 * Extract normalized client IP respecting reverse-proxy headers (Nginx / K8s Ingress).
 */
export function resolveClientIp(req) {
  const forwarded = req.headers['x-forwarded-for'];
  const rawIp =
    (typeof forwarded === 'string' && forwarded.split(',')[0].trim()) ||
    req.headers['x-real-ip'] ||
    req.ip ||
    req.socket?.remoteAddress ||
    'unknown';

  return String(rawIp).replace(/^::ffff:/, '');
}

/**
 * Attaches client IP, Kubernetes pod identity headers, and records Prometheus HTTP metrics.
 */
export function createSiemMiddleware({ config, metrics }) {
  return function siemMiddleware(req, res, next) {
    req.clientIp = resolveClientIp(req);
    res.setHeader('X-Served-By-Pod', config.podName);
    res.setHeader('X-Node-Name', config.nodeName);

    const startNs = process.hrtime.bigint();

    res.on('finish', () => {
      const routeLabel = req.route?.path
        ? `${req.baseUrl || ''}${req.route.path}`
        : req.path;

      // Avoid scraping /metrics noise in request counters
      if (routeLabel === '/metrics') return;

      const durationSec = Number(process.hrtime.bigint() - startNs) / 1e9;
      const labels = {
        method: req.method,
        route: routeLabel,
        status: String(res.statusCode),
      };

      metrics.httpRequestsTotal.inc(labels);
      metrics.httpRequestDurationSeconds.observe(labels, durationSec);
    });

    next();
  };
}
